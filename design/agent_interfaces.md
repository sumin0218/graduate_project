# 에이전트 구조와 인터페이스: RCA-MAS (확정판)

> 확정: 2026-11-09 · 이전 판(2026-10-16)을 Phase 1 파일럿 결과로 다시 설계함
> 근거 수치: [research/aiops/15_implementation_plan.md](../research/aiops/15_implementation_plan.md) Phase 1
> 원칙: (1) 에이전트 사이에는 **구조화 JSON**만 주고받는다. (2) 텔레메트리 원본은 컨텍스트에 넣지 않고 **도구로 질의**한다. (3) **L3에서 멈춘다**: 리포트와 사람 승인까지.

---

## 0. 전체 구조

```
[상시 감시] Detector (통계 점수 → 학습한 선별 모델 → Haiku 설명)
                │ 경보: 장애 시각 + 의심 서비스
                ▼
규칙 관문 ── 첫 진단이 확실하면(Classifier 최고 확률 ≥ 0.9, 의문 표시 없음) 바로 리포트
    │ 나머지 사례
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
| **Detector** | 서비스를 계속 감시해 장애 여부와 시작 시각, 의심 서비스를 판단 | 통계 이상 점수로 상시 확인 → 점수가 튀면 30초 더 지켜본 뒤 **학습한 선별 모델**(랜덤 포레스트)이 경보 여부 결정 → 경보일 때만 Haiku가 시작 시각 · 의심 서비스 · 근거 작성 | 시각 비공개 실험의 오답 5건 중 4건이 무관한 이상 신호에 속은 경우. Detector 실험에서 Haiku는 정상 구간 의심의 95%를 장애로 판정해 선별에 실패했고, 학습한 선별 모델은 같은 탐지율에서 오경보를 통계 기준 상향의 절반으로 줄였다 |
| **Supervisor** | 다음 단계 선택, 진단 모델 승급, 검증 생략, 재진단, 사람 이관 (확실한 사례는 앞의 규칙 관문이 끝냄) | Sonnet 5.5 | 저렴한 진단과 비싼 진단의 정확도 · 비용 차이(서비스 AC@1 Haiku 0.83 vs Opus 0.93, 비용 약 1/18)를 사례마다 판단할 여지 |
| **Diagnosis** | 장애 시각과 원인 서비스 찾기, 근거 제시 | Haiku 5.5, Supervisor가 승급하면 Opus 5.5 | 시각 비공개에서 서비스 AC@1 0.93~0.97, 시각 오차 중앙값 8~11초 |
| **Classifier** (신규) | 지목된 서비스와 시각에서 결함 종류(cpu · mem · disk · delay · loss) 분류 | 판별 모델(scikit-learn 랜덤 포레스트, 과거 장애 사례로 학습한 도구) + Haiku 래퍼 | 에이전트 단독 0.53~0.60(disk · loss 0/6) → 판별 모델 0.87~0.97 |
| **Verifier** | 서비스 · 종류 · 시각을 데이터로 재확인, 지지 또는 기각과 재순위 | GPT-6.1 Sol (진단과 **다른 회사** 모델) | 약한 진단(Haiku)의 오류 3건 정정, 훼손 0건. 강한 진단에는 효과 없음 |
| 리포트 | 구조화 결과를 사람이 읽는 글로 정리 | Haiku 5.5 | 정리된 결과를 옮기는 일이라 작은 모델로 충분 |

- 데이터 접근(Collector)은 에이전트가 아니라 **도구**다.
- Classifier의 Haiku 래퍼는 의문만 표시하고, 최종 종류는 판별 모델을 따른다. 정식 평가(2026-11-16, `scripts/run_classifier.py`)에서 이 규칙이 맞음을 확인했다.
  - 래퍼가 든 대안 종류를 따르면 정확도가 같거나 떨어졌다(Haiku 진단 입력 0.867 → 0.867, Opus 0.967 → 0.933). 대안은 거의 cpu로, LLM의 disk → cpu 편향이 그대로 나타났다.
  - 의문 표시는 판별 오답 5건 중 3건에 붙었고 정답 85건 중 6건에 잘못 붙었다. 최고 확률 0.7 미만 고정 규칙(3/5, 8/85)과 비슷하다.
  - 래퍼만 잡은 경우는 "지목된 서비스가 장애 시각에 거의 변하지 않았다"는 입력 오류였다. 판별 오답 4건은 모두 진단이 서비스를 잘못 짚은 사례였으므로, 의문 표시는 Supervisor의 재진단 판단 입력으로 쓴다.
  - 래퍼 비용은 사례당 약 $0.0005.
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

- 비교를 위해 같은 파이프라인을 **규칙 고정 방식**(항상 검증, 확률 기준 검증, Opus 단독)으로도 돌린다. Supervisor의 기여는 이 비교로 측정한다.

구현 (2026-11-16, `src/rca_mas/pipeline.py`, `supervisor.py`):
- Supervisor는 매 결정마다 지금까지의 기록 전체(진단 · 검증 결과, Classifier 확률과 의문 표시, 이전 결정)를 받아 새로 판단한다. 진단 LLM이 낸 결함 종류는 편향이 커서 보여 주지 않는다.
- 행동은 `verify` · `rediagnose` · `escalate` · `finalize` 네 가지다. 코드가 상한과 남은 예산으로 허용 목록을 계산해 도구 정의의 enum으로 좁힌다. 검증 생략은 "검증 없이 finalize"로 기록한다.
  - 추가 진단(재진단 + 승급)은 사례당 2회, 그중 승급은 1회다.
  - 검증은 아직 검증하지 않은 최신 진단에만 한다.
  - 사례당 비용 상한은 기본 $0.6이고, 결정 횟수는 8회까지다.
- `finalize`에서 채택할 답(최신 진단 또는 최신 Verifier 답)과 사람 검토 필요 여부를 정한다. 결함 종류는 채택된 답의 서비스와 시각으로 Classifier가 정한다.
- 재진단 · 승급 때는 이전 답, Verifier 기각 사유나 Classifier 의문, Supervisor의 확인 사항을 메모로 진단에 전한다.
- 규칙 고정 방식(`--policy fixed`)은 같은 코드에서 "항상 한 번 검증, 기각되면 Verifier 답 채택"만 한다.
- 현재 판은 `supervisor-3`이다. 개발용 30건(`results/dev30.json`)에서 1~3판을 비교해 정했고, 판별 규칙은 다음과 같다.
  - 진단 글과 Classifier의 종류가 달라도 그것만으로는 행동하지 않는다(LLM의 종류 편향).
  - 함께 변한 서비스는 정상 전파이므로 승급 사유가 아니다.
  - 서비스나 시각에 구체적인 의심이 있을 때만 검증한다.
  - Verifier가 기각하면 그 답을 채택하거나, 두 답을 모두 보여 주고 Opus에게 판정을 맡긴다. 기각이 없을 때의 승급에는 이전 답을 알려 주지 않는다.
  - 판마다 결과와 근거는 [15_implementation_plan.md](../research/aiops/15_implementation_plan.md) Phase 2에 있다.
- **규칙 관문 (최종 구조, `--policy gated`, 2026-11-21)**: 첫 진단이 제출됐고 Classifier 최고 확률이 0.9 이상이며 래퍼 의문 표시가 없으면 Sonnet을 부르지 않고 첫 진단으로 끝낸다. 나머지 사례와 그 뒤의 모든 결정은 Supervisor가 한다.
  - 근거: Supervisor는 확신이 높은 사례에서 거의 행동하지 않았고(eval90 확률 0.8 이상 153건 중 9건 검증, 정정 0건), Sonnet 호출이 사례당 비용의 28%였다.
  - 관문 값 0.9는 eval90을 보기 전에 정한 기준(정정 · 오답 검토 표시를 하나도 잃지 않는 가장 낮은 후보)으로 dev30 · test30 기록에서 골랐다. 0.8 이하에서는 supervisor-1이 확률 0.83 · 0.9 사례를 고친 2건을 잃는다. 그중 1건은 진단 스스로 "확신이 낮다"고 쓴 글을 Supervisor가 읽고 검증한 경우로, 확률 규칙으로는 잡을 수 없는 신호다.
  - eval90 기록 재현: 정확도 · 사람 검토 표시는 Supervisor와 같고, 비용은 $0.036 → $0.033, Sonnet 호출은 사례의 66%다 (`scripts/simulate_rules.py`).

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
  "alert_time": 1692624066,               // 경보를 낸 시각 (의심 + 확인 대기 30초)
  "suspicion_time": 1692624036,           // 통계 점수가 처음 기준을 넘은 시각
  "fault_time": 1692624025,               // 추정 시작 시각 (Haiku)
  "suspects": ["productcatalogservice", "recommendationservice"],
  "signals": ["recommendationservice_latency", "frontend_latency", "checkoutservice_latency"],
  "probability": 0.91,                    // 선별 모델이 본 장애 확률 (0.3 이상이면 경보)
  "triage": "filter p=0.91; latency of productcatalogservice callers stepped up and stayed"
}
```
구현: `src/rca_mas/detector.py`, 평가 `scripts/run_detector.py`, 결과 `results/detector/`.
- 통계 점수: 지표마다 최근 10초 중앙값이 직전 120초 기준선에서 벗어난 정도(강건 z)를 재고, 서비스별 최댓값이 20을 넘으면 "의심"으로 본다. 처리량(workload)은 평소에도 크게 출렁여 경보 점수에서 빼고 근거로만 쓴다.
- 선별 모델 특징: 상위 3개 지표의 점수 크기, 30초 뒤에도 벗어나 있는 정도, 변화 배율, 기준 초과 시간 비율, 그 지표가 전에도 튀었던 횟수, 지표 종류, 함께 튄 서비스 · 지표 수.
- 선별 모델은 시험 · 개발용 집합을 뺀 313개 스트림의 의심 순간 792건(장애 309, 정상 483)으로 학습한다. 기준 0.3은 이 데이터의 5겹 교차검증으로 정했다.

### 4.2 Diagnosis → Supervisor: `DiagnosisOutput`
```jsonc
{
  "case_id": "re1-ob-0001",
  "ranks": ["productcatalogservice_latency", "productcatalogservice", "checkoutservice_latency"],
  "fault_time": 1692624027,
  "fault_type_guess": "delay",            // 진단 LLM의 추측. 기록만 하고 최종 종류는 Classifier
  "reasoning": "productcatalogservice latency steps first and most (x70); callers rise after it",
  "model": "claude-haiku-5-5",
  "stop_reason": "submit"
}
```
- 진단 프롬프트는 단일 에이전트 조건 (c)와 같게 두어 "진단 단독" 결과와 바로 비교되게 했다. 그래서 LLM이 스스로 매기는 확신도(confidence)는 받지 않는다. Supervisor는 Classifier 확률과 의문 표시, Verifier 판정으로 확신을 판단한다.

### 4.3 Classifier → Supervisor: `ClassifierOutput`
```jsonc
{
  "case_id": "re1-ob-0001",
  "service": "productcatalogservice",
  "fault_time": 1692624027,
  "fault_type": "delay",                  // 항상 판별 모델의 답
  "probabilities": {"cpu": 0.02, "mem": 0.01, "disk": 0.03, "delay": 0.86, "loss": 0.08},
  "similar_cases": [                      // 판별 모델이 가장 비슷하게 보는 과거 장애 (랜덤 포레스트 근접도)
    {"case_id": "re1-ob-0027", "fault_type": "delay", "proximity": 0.81}
  ],
  "flag": null,                           // Haiku 래퍼가 의문을 표시할 때만 사유를 넣음
  "suggested_type": null,                 // 래퍼가 든 대안 (기록만, 판단에 쓰지 않음)
  "explanation": "latency x70 with flat CPU and memory matches past delay incidents",
  "model": "random_forest",
  "wrapper_model": "claude-haiku-5-5"
}
```
구현: `src/rca_mas/classifier.py`, 스키마 검증은 `src/rca_mas/schemas.py` (Pydantic).

### 4.4 Verifier → Supervisor: `VerifierOutput`
```jsonc
{
  "verdict": "support",                   // support | reject (제출 못 하면 null)
  "ranks": ["productcatalogservice_latency", "productcatalogservice"],
  "fault_type": "delay",
  "fault_time": 1692624027,
  "reasoning": "latency step at 1692624027 confirmed; callers change 5-10 s later",
  "model": "gpt-6.1-sol"
}
```
- 파이프라인에서는 Classifier의 종류와 확률을 함께 받는다(`verifier-2`). 종류는 판별 모델이 더 정확하다고 알려 주고 서비스와 시각 확인에 집중하게 한다.

### 4.5 Supervisor 결정: `SupervisorDecision`
```jsonc
{
  "action": "finalize",                   // verify | rediagnose | escalate | finalize
  "adopt": "diagnosis",                   // finalize일 때: diagnosis | verifier
  "needs_human_review": false,
  "guidance": null,                       // rediagnose · escalate일 때 진단에 전할 확인 사항
  "reason": "Verifier supports the diagnosis and the fault type is high-confidence",
  "forced": false                         // LLM이 결정을 못 내 코드가 정했으면 true
}
```

### 4.6 최종 리포트: `FinalReport` (L3)
```jsonc
{
  "case_id": "re1-ob-0001",
  "root_cause": {"service": "productcatalogservice", "fault_type": "delay", "fault_time": 1692624027},
  "ranks": ["productcatalogservice_latency", "productcatalogservice", "checkoutservice_latency"],
  "probabilities": {"delay": 0.86, "loss": 0.08, "...": 0},
  "similar_cases": [{"case_id": "re1-ob-0027", "fault_type": "delay", "proximity": 0.81}],
  "verdict": "support",                   // 마지막 Verifier 판정, 검증 생략이면 null
  "adopted": "diagnosis",
  "needs_human_review": false,            // Supervisor의 "자세히 검토" 표시
  "review_reason": "...",
  "approval": "pending",                  // 사람이 승인 · 반려하기 전까지 pending (L3)
  "headline": "...", "summary": "...",    // Reporter(Haiku)가 한국어로 작성
  "evidence": ["..."], "checks": ["승인 전에 확인할 것"],
  "trace": ["diagnosis:haiku", "classifier", "supervisor:verify", "verifier:support", "classifier", "supervisor:finalize", "reporter"],
  "cost": {"usd": 0.07, "by_role": {"diagnosis": 0.006, "verifier": 0.05, "...": 0}, "latency_s": 60}
}
```

---

## 5. 평가

| 대상 | 비교 | 지표 |
|---|---|---|
| Detector | 통계만 / 통계 기준 상향 / 고정 확인 규칙 / Haiku 선별 / 학습한 선별 모델 (+ Haiku 설명) | 탐지율, **오경보율**, 탐지 지연, 시작 시각 오차. 사례의 장애 전 정상 구간(6~8분)을 감시 스트림으로 써서 평가 |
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
