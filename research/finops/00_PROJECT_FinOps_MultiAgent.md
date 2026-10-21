# 졸업 프로젝트 확정 문서 — FinOps Multi-Agent System

> 확정일: 2026-09-29 · 발표자/개발: 손수민
> 이 문서가 **정본(canonical)**. 상세 근거는 [08 설계·벤치마킹](08_finops_multiagent_design_benchmarking.md), [09 아키텍처 딥리서치](../common/09_multiagent_architecture_deepdive.md) 참조.

---

## 0. 한 줄 정의

> **여러 전문 에이전트가 협업하여 클라우드 비용 이상을 진단하고, 검증된 최적화안을 안전하게 제안하는 FinOps 멀티에이전트 시스템.**

- **가제**: *FinOpsMAS — 비용 진단·최적화를 위한 계층형 멀티에이전트*
- **한 문장 차별점**: 기존 FinOps 에이전트는 **단일 에이전트**([arXiv:2510.25914](https://arxiv.org/abs/2510.25914))인데, 우리는 **제안(Optimizer)과 독립 검증(Verifier)을 분리한 멀티에이전트**로 "비용은 줄이되 서비스는 죽지 않게"를 구조적으로 보장한다.

---

## 1. 배경 & 동기

### 1.1 문제
- 클라우드 비용은 **수백 개 리소스·태그에 분산**되고 시변한다. 원인 규명에 **청구 데이터 ↔ 리소스 ↔ IaC 코드**를 교차 연결해야 하고, **비용 절감 ↔ 가용성**의 트레이드오프 판단이 필요하다.
- 정적 대시보드/룰로는 다단계 진단·최적화가 닫히지 않는다 → **다단계 추론+도구사용 = 에이전트 문제**.

### 1.2 왜 지금 (Open Problem)
- **IBM ITBench**([arXiv:2502.05352](https://arxiv.org/abs/2502.05352)): 최신 모델이 SRE 13.8%, 보안 25.2%를 푸는데 **FinOps는 0%**.
- **⚠️ 정직한 단서**: 이 0%는 **시나리오가 단 2개**에 기반 → 에이전트 무능력보다 **벤치마크 희소성**을 반영할 수 있음. → 따라서 **벤치마크/시나리오 확장 자체가 기여의 한 축**이 된다.

### 1.3 왜 멀티에이전트
- FinOps 워크플로우가 자연히 **수집 → 진단 → 최적화 → 검증**으로 **역할 분리**됨.
- **MAST**([arXiv:2503.13657](https://arxiv.org/abs/2503.13657))가 지적한 최대 실패 원인이 "검증 부재" → **독립 Verifier**를 두면 구조적으로 방어.
- 계정/서비스별 **병렬 진단(fan-out)** 가능.
- 단, "멀티가 항상 낫지 않다"는 MAST 교훈에 따라 **단일 에이전트 베이스라인과 반드시 정량 비교**한다.

---

## 2. 연구 질문 & 기여

**RQ1.** 멀티에이전트(제안+독립검증)가 단일 에이전트 대비 **비용을 정당화할 만큼** 진단·최적화 성능을 높이는가?
**RQ2.** **독립 Verifier**가 잘못된(가용성을 해치는) 최적화안을 얼마나 걸러내는가?
**RQ3.** **이질 모델 배치**가 전부-프런티어 대비 비용-정확도 파레토를 개선하는가?

**기여**
1. FinOps용 **계층형 멀티에이전트 설계**(제안/검증 분리) 및 오픈 구현.
2. **FinOps 벤치마크 확장** — FOCUS 기반 합성 시나리오 + 자동 정답 라벨(ITBench 2개 → N개).
3. **정량 분석** — 단일 vs 멀티, 이질 라우팅, Verifier ablation의 비용-정확도 비교.

---

## 3. 시스템 설계 (확정)

### 3.1 아키텍처 한 장 요약
```
토폴로지 : 계층형(Hierarchical) — Supervisor + Worker
역할 수  : 4 (Supervisor + Diagnosis + Optimizer + Verifier)  ※ Collector는 도구
확장     : Diagnosis를 계정/서비스별 fan-out(복제·병렬)
통신     : 구조화 JSON 메시지, Supervisor가 컨텍스트 슬라이싱
안전     : 독립 Verifier → GitOps PR 초안 → Human-in-the-loop 승인
모델     : 이질 라우팅(어려운 역할=상위, 단순=소형, Verifier=다른 계열)
```

```
[청구(FOCUS)]·[사용 메트릭]·[IaC/토폴로지]
                 │  (Collector = 도구 호출로 수집·정규화)
        ┌────────▼─────────┐
        │  Supervisor       │ 계획·라우팅·컨텍스트 배분·종료 판정
        └──┬────────┬───────┘
     (fan-out)│      │
   ┌─────────▼─┐ ┌──▼───────┐ ┌──────────┐
   │ Diagnosis │ │ Optimizer │ │ Verifier │  (제안 ↔ 독립 검증 분리)
   │  (RCA)    │ │ (제안)    │ │ (검증)    │
   └─────────┬─┘ └──┬───────┘ └────┬─────┘
             └──── 구조화 JSON ─────┘
                 │  Verifier 통과분만
          [GitOps PR 초안] ── 사람 승인 게이트
```

### 3.2 에이전트 역할 (= MAST "명세")
| 에이전트 | 책임 | 산출(스키마) | 배정 모델(초안) |
|---|---|---|---|
| **Supervisor** | 분해·라우팅·컨텍스트·종료 판정 | 계획, 최종 리포트 | Sonnet 5.5 (복잡 시 Opus 5.5) |
| **Diagnosis(RCA)** | 비용 이상의 **근본 원인 리소스** 식별 | `root_cause_resource`+근거 | **Opus 5.5** |
| **Optimizer** | rightsizing·유휴정리 등 개선안+절감액 | 최적화 diff+예상 절감 | Opus 5.5 / Sonnet 5.5 |
| **Verifier** | 개선안의 가용성·정책 위반 **독립 검증** | 통과/반려+사유 | **다른 계열**(다양성) |
| *(Collector)* | 청구·메트릭·IaC 수집·정규화 | 정규화 테이블 | Haiku 4.5 / 순수 도구 |

### 3.3 설계 근거 (딥리서치 요약, 상세는 [09](../common/09_multiagent_architecture_deepdive.md))
- **역할 3~5개로 고정**: 순차 워크플로우에서 에이전트 남발은 한계수익/성능 하락, worker 4개↑ 컨텍스트 초과. 규모는 **fan-out**으로.
- **다양성**: 동일 모델 복제보다 **다른 모델**이 효율적(다른 2개 ≈ 동일 16개). → Verifier는 Optimizer와 다른 계열.
- **아키텍처가 모델보다 성능을 좌우**([arXiv:2602.03128](https://arxiv.org/pdf/2602.03128)).

---

## 4. 벤치마킹 & 평가 (확정)

### 4.1 3축 지표
| 축 | 지표 |
|---|---|
| **결과(정확도)** | root_cause 성공률, pass@k, Fix Prescription Correctness, MTTR, **월 비용 절감액** |
| **협업(멀티 전용)** | communication·planning·coordination(MultiAgentBench식), 궤적 정확도, **MAST 기반 실패 귀속** |
| **비용/효율** | 작업당 토큰·$/task, latency, 단일 대비 배수 |
| **안전** | 적용 시 **가용성/성능 회귀율**, 정책 위반 수 |

### 4.2 데이터셋 전략 (0% 희소성 대응)
1. **ITBench-FinOps 재현**(공식 CLI·judge, 2개 시나리오 베이스라인).
2. **FOCUS 기반 합성 시나리오 확장** — 이상 주입으로 정답 자동 라벨(리소스·타입). IsolationForest로 난이도 조절.
3. **하위 과제로 스코프 축소** — rightsizing / 유휴 리소스 / 스토리지 클래스부터(검증 가능한 좁은 과제).

### 4.3 비교 설계 (ablation)
| 시스템 | 형태 | 목적 |
|---|---|---|
| Rule/Tool only | Infracost·Kubecost 단독 | 하한선 |
| Single-Agent | FinOps Agent(2510.25914)식 | 주 비교 대상 |
| **Multi-Agent (ours, 4)** | Supervisor+3 worker | 제안 |
| MA − Verifier (3) | 검증 제거 | 검증의 효과 |
| MA + fan-out | 진단 복제 | 규모 효과 |
| 전부-Opus vs 이질 라우팅 | 모델 배치 | 비용-정확도 파레토 |

→ 결과물: **비용-정확도 파레토 곡선 1장** + Verifier ablation 표.

---

## 5. 범위 (Scope)

**In**: 비용 이상 진단(RCA) + 최적화 제안 + 독립 검증, GitOps PR 초안까지, FOCUS 데이터 기반.
**Out (이번 학기 제외)**: 실제 프로덕션 클러스터에 자동 적용(제안·PR까지만), 멀티클라우드 전체 커버(우선 1개 환경), Agentic RL 훈련(여력 시 검토).

**우선 하위 과제**: ① rightsizing ② 유휴 리소스 정리 (검증 가능·범위 명확).

---

## 6. 도구 스택
- 오케스트레이션: **LangGraph(Supervisor 패턴)**
- 비용/데이터: Infracost, Kubecost, 클라우드 Cost API, **FOCUS** 스키마
- 안전/정책: OPA, Checkov/tfsec
- 평가/추적: ITBench CLI, MAST-Data, LangSmith/Langfuse
- 모델: Claude(Opus 5.5 / Sonnet 5.5 / Haiku 4.5) + 오픈모델(자가호스팅 검토)

---

## 7. 일정 (보고서 연계)
| 단계 | 산출 | 연계 |
|---|---|---|
| ~10월 초 | ITBench-FinOps 재현, 단일 베이스라인 | **기초조사서** |
| ~11월 | 4-에이전트 최소 구현 + FOCUS 합성 시나리오 5~10개 | **중간보고서** |
| ~11월 말 | 이질 라우팅/Verifier ablation, 파레토 1장 | 실험 |
| 12월 | KCC 양식(2단 6p) 작성 | **최종보고서** + 부심 평가 |

---

## 8. 리스크
- **벤치마크 희소성**: 합성+주입으로 보완하되 현실성 검증 필요.
- **순차성 함정**: FinOps는 순차 의존이 커 fan-out 이득은 병렬 가능한 부분(계정별 진단)에 한정.
- **오케스트레이터 단일 실패점/오분류**: 라우팅 정확도 별도 측정.
- **비용 폭증**: 모델 라우팅·캐싱·재시도 상한 필수, 지표로 보고.
- **평가 공정성**: 단일 vs 멀티를 **같은 토큰 예산**에서 비교.

---

## 9. 핵심 참고문헌
- FinOps Agent(단일, 베이스라인): [2510.25914](https://arxiv.org/abs/2510.25914)
- KubeIntellect(supervisor–specialist 실증): [2509.02449](https://arxiv.org/abs/2509.02449)
- ITBench(평가·FinOps 채점): [2502.05352](https://arxiv.org/abs/2502.05352)
- MAST(실패 원칙·귀속): [2503.13657](https://arxiv.org/abs/2503.13657)
- 아키텍처가 성능을 좌우: [2602.03128](https://arxiv.org/pdf/2602.03128)
- More Agents / 다양성: [2402.05120](https://arxiv.org/pdf/2402.05120) · [2602.03794](https://arxiv.org/html/2602.03794v1)
- AgentRouter(이질 라우팅): [2609.22951](https://arxiv.org/abs/2609.22951)
- FOCUS 스펙: [focus.finops.org](https://focus.finops.org/)
