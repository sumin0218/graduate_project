# 에이전트 구조와 인터페이스: RCA-MAS (확정판)

> 확정: 2026-11-09 · 이전 판(2026-10-16)을 Phase 1 파일럿 결과로 다시 설계함
> 근거 수치: [research/aiops/15_implementation_plan.md](../research/aiops/15_implementation_plan.md) Phase 1
> 원칙: (1) 에이전트 사이에는 **구조화 JSON**만 주고받는다. (2) 텔레메트리 원본은 컨텍스트에 넣지 않고 **도구로 질의**한다. (3) **L3에서 멈춘다**: 리포트와 사람 승인까지.

---

## 0. 전체 구조

```
[상시 감시] Detector (통계 점수 → Haiku 선별)
                │ 경보: 장애 시각 + 의심 서비스
                ▼
Supervisor (LLM) ── 진단 모델 승급 · 검증 생략 · 재진단 · 사람 이관 판단
    │
    ├─▶ Diagnosis           원인 서비스 · 장애 시각 (Haiku, 필요 시 Opus로 승급)
    ├─▶ Classifier          결함 종류 + 확신도 (과거 사례로 학습한 판별 모델 + Haiku)
    └─▶ Verifier            서비스 · 종류 · 시각 독립 검증 (GPT-6.1 Sol)
    ▼
리포트 ──▶ GUI (MVP) ──▶ 사람 승인 / 반려 (L3)
```

Supervisor가 고를 수 있는 행동과 상한(재진단 횟수, 예산)은 **코드가 강제**한다. LLM은 정해진 선택지 안에서만 판단한다.

---

## 1. 역할

| 역할 | 하는 일 | 구현 · 모델 | 근거 (Phase 1 파일럿) |
|---|---|---|---|
| **Detector** | 서비스를 계속 감시해 장애 여부와 시작 시각, 의심 서비스를 판단 | 통계 이상 점수로 상시 확인, 점수가 튈 때만 Haiku가 진짜 장애인지 선별 | 시각 비공개 실험의 오답 5건 중 4건이 무관한 이상 신호에 속은 경우. 통계 경보만으로는 이런 신호가 오경보가 됨 |
| **Supervisor** | 다음 단계 선택, 진단 모델 승급, 검증 생략, 재진단, 사람 이관 | Sonnet 5.5 | 저렴한 진단과 비싼 진단의 정확도 · 비용 차이(서비스 AC@1 Haiku 0.83 vs Opus 0.93, 비용 약 1/18)를 사례마다 판단할 여지 |
| **Diagnosis** | 장애 시각과 원인 서비스 찾기, 근거 제시 | Haiku 5.5, Supervisor가 승급하면 Opus 5.5 | 시각 비공개에서 서비스 AC@1 0.93~0.97, 시각 오차 중앙값 8~11초 |
| **Classifier** (신규) | 지목된 서비스와 시각에서 결함 종류(cpu · mem · disk · delay · loss) 분류 | 판별 모델(scikit-learn 랜덤 포레스트, 과거 장애 사례로 학습한 도구) + Haiku 래퍼 | 에이전트 단독 0.53~0.60(disk · loss 0/6) → 판별 모델 0.87~0.97 |
| **Verifier** | 서비스 · 종류 · 시각을 데이터로 재확인, 지지 또는 기각과 재순위 | GPT-6.1 Sol (진단과 **다른 회사** 모델) | 약한 진단(Haiku)의 오류 3건 정정, 훼손 0건. 강한 진단에는 효과 없음 |
| 리포트 | 구조화 결과를 사람이 읽는 글로 정리 | Haiku 5.5 | 정리된 결과를 옮기는 일이라 작은 모델로 충분 |

- 데이터 접근(Collector)은 에이전트가 아니라 **도구**다.
- Classifier의 Haiku 래퍼는 의문만 표시하고, 최종 종류는 판별 모델을 따른다. 래퍼 전후 정확도를 비교해 확인한다.
- 용어: 에이전트는 **Classifier**, 그 안의 학습된 분류 모델은 **판별 모델**로 부른다.
- 판별 모델은 4개 후보 비교로 **랜덤 포레스트**를 골랐다(처음 보는 서비스 0.85). 리포트 설명에는 가장 비슷한 과거 장애 3건을 참고로 덧붙이며, 판단에는 쓰지 않는다.

---

## 2. Supervisor 판단 규칙

| 판단 | 입력 | 선택지 | 코드가 강제하는 상한 |
|---|---|---|---|
| 진단 모델 승급 | Diagnosis 확신도, Verifier 판정 | Haiku 결과 유지 / Opus로 재진단 | 사례당 승급 1회 |
| 검증 생략 | 판별 모델 확신도, 진단 근거 | Verifier 호출 / 생략 | 없음 (생략 비율은 기록) |
| 재진단 | Verifier 기각 사유 | 같은 모델로 재진단 / 승급 / 종료 | 사례당 재진단 2회 |
| 사람 이관 | 판정 불일치, 낮은 확신도 | 리포트에 "검토 필요" 표시 | 항상 사람 승인 전까지 미적용 (L3) |

- 비교를 위해 같은 파이프라인을 **규칙 고정 방식**(항상 Haiku, 항상 Opus)으로도 돌린다. Supervisor의 기여는 이 비교로 측정한다.

---

## 3. 도구

에이전트는 RCAEval `CaseToolkit`을 주입 시각을 숨긴 조건(`src/rca_mas/blind.py`)으로 감싼 도구만 쓴다.

| 도구 | 하는 일 | 비고 |
|---|---|---|
| `describe_case` | 시스템, 관측 구간, 후보 서비스 | 주입 시각은 주지 않음 |
| `list_metrics` | 서비스별 메트릭 이름 | |
| `get_metric` | 시계열 요약, `split_time` 전후 평균 · 최대 | |
| `rank_anomalies` | `split_time` 전후로 많이 변한 메트릭 순위 (BARO식) | |
| `search_logs` / `trace_summary` / `call_graph` | 로그 · 트레이스 | RE1에는 없음. RE3의 OB · TT는 트레이스 있음 |
| `classify_fault_type` (신규) | 서비스와 시각을 받아 결함 종류 확률 반환 | 시험 사례는 학습에서 제외 |
| `submit` | 최종 답 제출 | 역할마다 필드가 다름 (아래 스키마) |

---

## 4. 메시지 스키마

값은 설명용 예시다.

### 4.1 Detector → Supervisor: `DetectorAlert`
```jsonc
{
  "case_id": "re1-ob-0001",
  "alert": true,                          // 장애 여부
  "fault_time": 1692624027,               // 추정 시작 시각 (Unix 초)
  "suspects": ["productcatalogservice", "checkoutservice"],
  "signals": [{"metric": "productcatalogservice_latency", "change": "x70", "onset": 1692624027}],
  "triage": "statistical spike confirmed: sustained latency step, not a periodic burst"
}
```

### 4.2 Diagnosis → Supervisor: `DiagnosisOutput`
```jsonc
{
  "ranks": ["productcatalogservice_latency", "productcatalogservice", "checkoutservice_latency"],
  "fault_time": 1692624027,
  "confidence": 0.8,
  "reasoning": "productcatalogservice latency steps first and most (x70); callers rise after it",
  "model": "claude-haiku-5-5"
}
```

### 4.3 Classifier → Supervisor: `ClassifierOutput`
```jsonc
{
  "service": "productcatalogservice",
  "fault_type": "delay",
  "probabilities": {"cpu": 0.02, "mem": 0.01, "disk": 0.03, "delay": 0.86, "loss": 0.08},
  "similar_cases": ["re1-ob-0027", "re1-ob-0057", "re1-ob-0122"],  // 가장 비슷한 과거 장애 (참고용)
  "flag": null,                           // Haiku 래퍼가 의문을 표시할 때만 사유를 넣음
  "explanation": "latency x70 with flat CPU and memory matches past delay incidents"
}
```

### 4.4 Verifier → Supervisor: `VerifierOutput`
```jsonc
{
  "verdict": "support",                   // support | reject
  "ranks": ["productcatalogservice_latency", "productcatalogservice"],
  "fault_type": "delay",
  "fault_time": 1692624027,
  "reasoning": "latency step at 1692624027 confirmed; callers change 5-10 s later"
}
```

### 4.5 Supervisor 결정: `SupervisorDecision`
```jsonc
{
  "action": "finalize",                   // escalate | rediagnose | skip_verifier | verify | finalize
  "needs_human_review": false,
  "reason": "Verifier supports the diagnosis and the fault type is high-confidence"
}
```

### 4.6 최종 리포트: `FinalReport` (L3)
```jsonc
{
  "case_id": "re1-ob-0001",
  "root_cause": {"service": "productcatalogservice", "fault_type": "delay", "fault_time": 1692624027},
  "ranks": ["productcatalogservice_latency", "productcatalogservice", "checkoutservice_latency"],
  "evidence": ["latency x70 at the root service", "callers changed after it"],
  "verdict": "support",
  "needs_human_review": true,             // 사람 승인 전까지 항상 true
  "trace": ["detector", "diagnosis:haiku", "fault_type", "verifier", "supervisor:finalize"],
  "cost": {"usd": 0.07, "latency_s": 60}
}
```

---

## 5. 평가

| 대상 | 비교 | 지표 |
|---|---|---|
| Detector | 통계 점수만 vs 통계 + Haiku 선별 | 탐지율, **오경보율**, 탐지 지연. 장애 전 정상 구간을 섞어 평가 |
| 파이프라인 구성 (ablation) | 진단 단독 / + Classifier / + Verifier / 전체 | 서비스 AC@1 · AC@3, 결함 종류 정확도, 둘 다 맞힌 비율 |
| Supervisor | 전체를 항상 Haiku / 항상 Opus / Supervisor 판단 | 같은 정확도에서의 비용, 비용 대비 정확도 |
| Verifier | 정정 / 훼손 건수, 오답을 기각한 비율 | GPT 단독 대조군으로 검증 효과와 모델 차이를 분리 |

- 데이터: RE1(결함 종류 라벨 있음)이 주 평가, RE3는 서비스 단위 보조 평가.
- 모든 예측은 RCAEval `preds.jsonl` 형식을 유지해 공식 채점기로 서비스 점수를 낸다.
- 결함 종류 정확도와 Detector 지표는 직접 정의한 지표임을 보고서에 밝힌다.

---

## 6. 이전 판에서 바뀐 점

| 항목 | 이전 판 (10/16) | 확정판 | 이유 |
|---|---|---|---|
| Detector | 사례 안에서 이상 구간 · 후보 탐지 | 상시 감시 + 오경보 선별 | 사례 안의 시각 탐지는 Diagnosis가 이미 수행. 정상 구간이 섞인 상시 감시에서 역할이 생김 |
| Supervisor | 라우팅 · 종료 | 모델 승급 · 검증 생략 · 재진단 · 사람 이관 | 일직선 흐름의 라우팅만으로는 근거가 약함. 비용 대비 정확도 판단을 맡김 |
| Classifier | 없음 | 신규 | 모든 LLM이 disk · loss를 놓침. 판별 모델이 메꿈 |
| Verifier | 다른 계열 모델 | GPT-6.1 Sol | 다른 회사 모델로 독립성 확보 |
| 도구 | 설계용 가상 도구 | RCAEval `CaseToolkit` + 시각 비공개 래퍼 + 판별 모델 | 표준 도구 재사용 |
| 오케스트레이션 | Supervisor가 전부 | Supervisor 판단 + 코드가 상한 강제 | 비용 폭주와 무한 재시도 방지 |
| 사용자 화면 | 없음 | GUI MVP (Streamlit) | 리포트 확인과 L3 승인 · 반려 |

- [prompts/](prompts/)의 초안은 이전 판 기준이다. 구현 프롬프트는 `src/rca_mas/`의 코드를 기준으로 한다.
