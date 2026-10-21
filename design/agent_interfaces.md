# 에이전트 인터페이스 & 메시지 스키마 — RCA-MAS

> 작성일: 2026-10-16 · 대상: RCAEval(RE1 메트릭 우선) 기반 탐지·진단·검증 멀티에이전트
> 원칙: (1) 에이전트 간 **구조화 JSON**만 주고받는다(자유 텍스트 금지). (2) 텔레메트리 원본을 컨텍스트에 넣지 않고 **도구(tool)로 질의**한다.

---

## 0. 전체 흐름
```
Collector(도구) → Supervisor → Detector → Diagnosis → Verifier → Final Report → (사람 승인, L3)
```
각 에이전트는 **입력 JSON**을 받아 **출력 JSON**을 반환한다. Supervisor가 라우팅·컨텍스트 슬라이싱·종료를 담당한다.

---

## 1. 공통 봉투(Envelope)
모든 메시지에 포함:
```jsonc
{
  "case_id": "re1_ob_cpu_012",   // 사례 식별자
  "system": "online-boutique",   // online-boutique | sock-shop | train-ticket
  "step": "diagnosis",            // 현재 단계
  "from": "diagnosis", "to": "verifier",
  "payload": { /* 아래 단계별 스키마 */ }
}
```

---

## 2. 데이터 접근 도구 (Tool API)
에이전트는 아래 함수만으로 텔레메트리에 접근(원본 미노출). RE1=메트릭.

| 도구 | 시그니처 | 반환 |
|---|---|---|
| `list_services()` | () | `["frontend","cartservice",...]` |
| `list_metrics(service)` | (service) | `["cpu","mem","latency","error_rate",...]` |
| `metric_summary(service, metric, t0, t1)` | 시간창 | `{mean,std,min,max,delta_vs_baseline}` |
| `top_changed(t0, t1, k=10)` | 시간창 | `[{service,metric,zscore,delta}]` (평소 대비 급변) |
| `correlate(a, b, t0, t1)` | 두 (service,metric) | `{pearson, lag}` |
| `service_graph()` | () | `[[caller, callee], ...]` (호출 의존, 있으면) |

> 도구 반환은 **요약/통계**(원본 시계열 아님) → 토큰 절감.
> 구현 시 pandas로 작성. 에이전트는 함수 호출 결과(JSON)만 추론.

---

## 3. 단계별 메시지 스키마

### 3.1 Collector → Supervisor : `CaseInput`
```jsonc
{
  "case_id": "re1_ob_cpu_012",
  "system": "online-boutique",
  "services": ["frontend","cartservice","redis-cart","..."],
  "available_metrics": ["cpu","mem","disk","latency","error_rate"],
  "incident_window": ["2026-01-01T10:00:00Z", "2026-01-01T10:30:00Z"],  // 있으면
  "baseline_window": ["2026-01-01T09:00:00Z", "2026-01-01T09:30:00Z"],
  "tools": ["list_services","list_metrics","metric_summary","top_changed","correlate","service_graph"]
}
```

### 3.2 Detector → Supervisor/Diagnosis : `DetectorOutput`
```jsonc
{
  "anomalous_services": ["cartservice","redis-cart"],   // 의심 후보(과다 포함 OK)
  "window": ["2026-01-01T10:05:00Z","2026-01-01T10:20:00Z"],
  "signals": [
    {"service":"cartservice","metric":"latency","observation":"평소 대비 +2400%","zscore":8.1},
    {"service":"cartservice","metric":"cpu","observation":"90%+ 지속","zscore":6.4}
  ],
  "confidence": 0.82
}
```

### 3.3 Diagnosis → Verifier : `DiagnosisOutput` (순위 리스트)
```jsonc
{
  "ranked": [
    {"rank":1,"service":"cartservice","metric":"cpu","score":0.80,
     "evidence":"cpu가 10:06에 급등, latency 급등 시점과 일치(상관 0.91)"},
    {"rank":2,"service":"redis-cart","metric":"mem","score":0.45,
     "evidence":"mem 상승 있으나 지연 시점보다 늦음"}
  ],
  "reasoning_summary": "지연의 근원은 결제 흐름 상류의 cartservice CPU 포화로 추정"
}
```

### 3.4 Verifier → Supervisor : `VerifierOutput` (검증·재순위)
```jsonc
{
  "verified": [
    {"service":"cartservice","metric":"cpu","verdict":"support",
     "reason":"CPU 급등(10:06)이 latency 급등(10:06)과 시점 일치, 다른 서비스는 정상"}
  ],
  "rejected": [
    {"service":"redis-cart","metric":"mem","verdict":"reject",
     "reason":"mem 상승이 증상보다 3분 늦음 → 결과이지 원인 아님"}
  ],
  "final_ranked": ["cartservice","redis-cart"],
  "notes": "근거 시점 일치를 기준으로 1순위 유지, 2순위 강등"
}
```

### 3.5 최종 리포트 : `FinalReport` (L3 출력)
```jsonc
{
  "case_id": "re1_ob_cpu_012",
  "top_root_cause": {"service":"cartservice","metric":"cpu"},
  "final_ranked": ["cartservice","redis-cart","frontend"],
  "evidence": ["CPU 급등-지연 시점 일치(상관 0.91)","타 서비스 정상"],
  "needs_human_review": true,            // L3: 사람 승인 전까지 true
  "cost": {"tokens": 48213, "usd": 0.11, "latency_s": 22.4}
}
```

---

## 4. 평가 연결 (RCAEval)
- RCAEval 채점은 **`final_ranked`의 서비스**를 정답과 비교해 **AC@1/AC@3/Avg@5** 계산.
- 추가 지표: `rejected`의 정확도(오탐 제거율), `cost`(토큰·$).
- 따라서 **모든 에이전트 출력은 service 단위를 필수 포함**(metric은 보조).

## 5. 구현 메모
- 스키마 검증: Pydantic 모델로 각 출력 파싱(파싱 실패 시 재시도 1회).
- 프롬프트는 [prompts/](prompts/) 참조. 각 에이전트는 "도구 호출 → 결과 추론 → JSON 출력".
- Supervisor는 Detector 후보가 비면 재탐지, Verifier가 전부 reject하면 Diagnosis 재시도(상한 1~2회).
