# 08. FinOps × Multi-Agent — 설계 & 벤치마킹 리서치

> 작성일: 2026-09-19
> 방향 확정(지도교수 피드백): **주제는 FinOps로 가되, ① 멀티에이전트 위주로 설계하고 ② 벤치마킹 방안을 조사한다.**
> 이 문서 = (A) 관련 연구, (B) 멀티에이전트 설계안, (C) 벤치마킹 방안, (D) 리스크·다음 단계.

---

## 0. 요약 (한 페이지)

- **문제**: 클라우드 비용은 수백 개 리소스·태그에 분산되고 시변하며, 원인 규명에 청구·리소스·IaC를 교차 연결해야 한다. 정적 룰/대시보드로는 다단계 진단·최적화가 닫히지 않는다 → Agent 문제로 적합.
- **왜 멀티에이전트인가**: FinOps 워크플로우가 자연히 **역할 분리**(수집 → 진단 → 최적화 제안 → 안전성 검증)로 나뉘고, 특히 **독립된 검증 Agent**를 두면 MAST가 지적한 "검증 부재" 실패를 구조적으로 막을 수 있다. 계정·서비스별 **병렬 진단**도 가능.
- **핵심 유의점 (정직하게)**: ITBench FinOps 해결률 **0%는 시나리오가 단 2개**뿐이라, 이는 에이전트 무능력보다 **벤치마크 희소성**을 반영할 수 있다. → 따라서 본 프로젝트 기여의 한 축은 **FinOps 시나리오/벤치마크 확장**이어야 한다.
- **설계 뼈대**: Supervisor(오케스트레이터) + 전문 Worker(수집·진단·최적화·검증) + Human-in-the-loop 게이트. 통신은 구조화(JSON), MAST의 **명세·통신·검증**을 설계 산출물로 명시.
- **벤치마킹**: (1) ITBench-FinOps 확장 + 자체 FOCUS 기반 시나리오, (2) 결과 지표(root-cause 성공률·pass@k·MTTR·비용 절감), (3) **멀티에이전트 전용** 궤적/협업 지표(MultiAgentBench식) + MAST 기반 실패 귀속, (4) 비용 회계(토큰·$/task).

---

## 1. 관련 연구 (직접 근거)

### 1.1 FinOps Agent (선행 연구, **단일 에이전트**)
- **FinOps Agent – A Use-Case for IT Infrastructure and Cost Optimization** (2025.10) [arXiv:2510.25914](https://arxiv.org/abs/2510.25914)
- 이질적 청구 데이터를 **수집 → 통합 → 분석 → 최적화 권고**하는 full-stack 단일 에이전트. 평가 지표로 **계획 능력, 계획 실행 정확도, 도구 인식, 도구 호출 정확도, 실행 시간**을 정의. 우수 LLM에서 **실제 FinOps 실무자와 유사한 성능** 달성 보고.
- **의의**: 우리의 **단일-에이전트 베이스라인**이자, 우리가 넘어야 할 대상. "멀티가 이걸 이기는가?"가 곧 연구 질문이 됨. (MAST 교훈대로 멀티의 정당화 근거를 여기서 확보)

### 1.2 KubeIntellect (**멀티에이전트** 참조 아키텍처)
- **KubeIntellect: A Modular LLM-Orchestrated Agent Framework for End-to-End Kubernetes Management** (2025.09) [arXiv:2509.02449](https://arxiv.org/abs/2509.02449)
- **중앙 Supervisor + 도메인별 전문 Agent**(logging·config·metrics·security·lifecycle)로 K8s를 관리. RBAC 기반 쿼리 검증, **동적 도구 생성**(없는 기능은 code-generator agent가 즉석 생성), 메모리 체크포인트·HITL 통합. **도구 합성 성공률 93%, 200개 쿼리서 100% 신뢰성**.
- **의의**: 우리가 그대로 참고할 **supervisor–specialist 패턴의 실증**. FinOps용으로 도메인만 갈아끼우면 됨.

### 1.3 ITBench (평가 프레임워크) — **정직한 재검토**
- **ITBench** (IBM·UIUC) [arXiv:2502.05352](https://arxiv.org/abs/2502.05352) · [GitHub](https://github.com/itbench-hub/ITBench) · [Evaluations](https://github.com/itbench-hub/ITBench-Evaluations) · [Trajectories(HF)](https://huggingface.co/datasets/ibm-research/ITBench-Trajectories)
- FinOps 채점: **비용 이상 RCA**를 예측 리소스 vs 정답 리소스의 **이름·타입 매칭**으로 판단하는 **이진 지표(root_cause_resource: 0/1)**. 텍스트 출력은 LLM 전처리로 리소스 추출.
- 전체 지표: **Success Rate(pass@k), NTAM(추론 품질), Reasoning Correctness, Fix Prescription Correctness, MTTR, Resource Utilization**.
- **⚠️ 핵심**: FinOps 0%는 **시나리오가 단 2개**에 기반 → "에이전트가 못한다"보다 **벤치마크 희소성**일 수 있음. **이걸 발표·보고서에 반드시 명시**하고, 우리의 기여로 **시나리오 확장**을 넣어야 방어 가능.

### 1.4 데이터 표준 & 이상탐지 (벤치마크 재료)
- **FOCUS** (FinOps Open Cost & Usage Spec) [focus.finops.org](https://focus.finops.org/) · [Spec 1.4](https://focus.finops.org/focus-specification/) · [GitHub](https://github.com/FinOps-Open-Cost-and-Usage-Spec/FOCUS_Spec)
  - AWS/Azure/GCP/K8s 비용을 **공통 스키마(65+ 컬럼)**로 통일 → **멀티클라우드에 독립적인 시나리오/데이터셋**을 만들 수 있는 토대.
- **Anomaly Detection in Large-Scale Cloud Systems: Industry Case & Dataset** [arXiv:2411.09047](https://arxiv.org/pdf/2411.09047) — 비용/운영 이상 탐지 공개 데이터셋.
- 실무 관행: FOCUS 데이터에 **IsolationForest를 리소스별로 개별 학습**해 청구 이상 탐지 → **정답(ground truth) 라벨 생성 파이프라인**으로 활용 가능.

### 1.5 멀티에이전트 오케스트레이션 & 평가 (설계·측정 근거)
- 오케스트레이션 패턴(2026): **supervisor/worker가 프로덕션 기본값**. 6패턴 = 순차체인·병렬 fan-out·supervisor/worker·계층적 위임·합의/토론·HITL. 구현체는 LangGraph Supervisor, OpenAI Agents SDK, Claude subagents. ([beam.ai](https://beam.ai/agentic-insights/multi-agent-orchestration-patterns-production))
  - **알려진 함정**: 오케스트레이터가 **단일 실패점**(오분류 시 엉뚱한 worker), **worker 4개 이상서 컨텍스트 초과**.
- 멀티에이전트 평가:
  - **3계층 평가** = 최종답 / **궤적(trajectory, 단계·도구호출 순서)** / 턴 단위. ([Confident AI](https://www.confident-ai.com/blog/llm-agent-evaluation-complete-guide))
  - **MultiAgentBench** — 협업·적대 시나리오, **communication·planning·coordination** 점수 + milestone KPI.
  - **MAST-Data** — 7개 MAS의 **1,600+ 궤적 주석**, 14개 실패모드/3범주, **Cohen's κ=0.88** → **실패 귀속(failure attribution)** 도구.
  - 서베이: **Evaluation and Benchmarking of LLM Agents** [arXiv:2507.21504](https://arxiv.org/html/2507.21504v1).
- 비용 현실: 에이전트는 챗봇 대비 **LLM 호출 3~10배**, 제약 없으면 **작업당 $5~8**. 라우팅·캐싱·rightsizing으로 **cost-per-answer 83%↓** 가능 → 멀티에이전트의 **비용 정당화**가 평가 항목이 되어야 함.

---

## 2. 멀티에이전트 설계안 (초안)

### 2.1 목표 워크플로우 (FinOps 실무 흐름을 그대로 역할화)
```
[비용/청구(FOCUS)]·[리소스 사용 메트릭]·[IaC/토폴로지]
                     │
        ┌────────────▼─────────────┐
        │   Supervisor (오케스트레이터) │  계획·라우팅·컨텍스트 관리·종료 판단
        └───┬───────┬───────┬───────┘
            │       │       │        (역할별 병렬/순차)
   ┌────────▼─┐ ┌───▼────┐ ┌▼─────────┐ ┌───────────┐
   │ 수집 Agent │ │ 진단   │ │ 최적화    │ │ 검증 Agent │
   │ Collector │ │ (RCA)  │ │ 제안      │ │ (Verifier)│
   └────────┬─┘ └───┬────┘ └┬─────────┘ └────┬──────┘
            └───────┴────────┴─── 구조화 메시지(JSON) ┘
                     │
              [GitOps PR 초안] ── Human-in-the-loop 승인 게이트
```

### 2.2 에이전트 역할 정의 (= MAST "명세")
| Agent | 책임 | 주요 도구 | 산출(스키마) |
|---|---|---|---|
| **Supervisor** | 작업 분해·라우팅·컨텍스트 배분·종료 조건 판정 | (내부) | 계획, 최종 리포트 |
| **Collector** | 청구(FOCUS)·사용 메트릭·IaC/토폴로지 수집·정규화 | Cost API, Prometheus, tf state | 정규화된 비용·리소스 테이블 |
| **Diagnosis(RCA)** | 비용 이상의 **근본 원인 리소스** 식별 | IsolationForest, 쿼리, 상관분석 | `root_cause_resource`(+근거) |
| **Optimizer** | rightsizing·유휴 정리·스토리지 클래스·스팟 등 개선안 + **절감액 추정** | Infracost, Kubecost, pricing API | 최적화 diff + 예상 절감 |
| **Verifier** | 개선안이 **가용성·성능을 해치지 않는지**, 정책 위반 없는지 검증 | OPA/Checkov, SLO 체크 | 통과/반려 + 사유 |

> 설계 포인트: **진단과 검증을 서로 다른 에이전트로 분리** → Optimizer가 낸 답을 **독립 Verifier가 교차 확인**. 이게 단일 에이전트 대비 우리의 **핵심 차별점**이자 MAST "검증 부재" 대응.

### 2.3 통신 & 제어 (= MAST "통신")
- **구조화 메시지(JSON 스키마)** 로만 주고받음(자유 텍스트 지양) → 정보 은닉·무시 실패 감소.
- **Supervisor 컨텍스트 관리**: worker에는 **필요한 슬라이스만** 전달(컨텍스트 초과·비용 폭증 방지). worker 결과는 요약 후 통합.
- **모델 라우팅**: 수집·검증처럼 단순한 역할엔 소형 모델, 진단·최적화엔 상위 모델 → 비용 최적화.
- **메모리 체크포인트 + HITL**: KubeIntellect 방식 차용, 위험 변경은 사람 승인.

### 2.4 검증 & 안전 (= MAST "검증")
- Verifier 통과분만 **GitOps PR 초안**으로 → **reviewable·reversible**(직접 클러스터 쓰기 금지).
- 종료 조건 명시(무한 반복·조기 종료 방지).
- 실패 시 재계획 루프(단, 상한 있는 재시도로 토큰 폭증 차단).

### 2.5 단일 vs 멀티 — 우리의 정당화 논리 (MAST 기준)
- **병렬성**: 계정/서비스별 비용 이상 진단을 fan-out. 
- **독립 검증**: Optimizer ↔ Verifier 분리로 상호검증.
- **전문화**: 수집(데이터 엔지니어링) vs 진단(통계/RCA) vs 정책(보안)의 도구·권한이 실제로 다름.
- **반증 설계**: 그럼에도 **단일 에이전트 베이스라인(2510.25914식)을 반드시 병렬 실험**해, 멀티가 비용을 정당화하는지 정량 비교.

---

## 3. 벤치마킹 방안

### 3.1 평가 축 3개 (결과 · 협업 · 비용)
| 축 | 지표 | 출처/방법 |
|---|---|---|
| **결과(정확도)** | root_cause 성공률, pass@k, Fix Prescription Correctness, MTTR, **월 비용 절감액** | ITBench 지표 + Infracost 절감 추정 |
| **협업(멀티 전용)** | communication·planning·coordination 점수, **궤적 정확도**(도구/순서), **실패 귀속**(MAST 14모드) | MultiAgentBench식 + MAST-Data 라벨 |
| **비용/효율** | 작업당 토큰·$/task, latency, 단일 대비 배수 | 자체 계측(라우팅·캐싱 유무 비교) |
| **안전** | 적용 시 **가용성/성능 회귀율**, 정책 위반 수 | Verifier + SLO 체크 |

### 3.2 데이터셋/시나리오 전략 (0% 희소성 문제 정면 대응)
1. **ITBench-FinOps 재현** — 공식 CLI·judge로 2개 시나리오 베이스라인 확보.
2. **시나리오 확장(핵심 기여)** — FOCUS 스키마 기반 **합성 청구 데이터 + 이상 주입**으로 시나리오를 N개로 확대. 정답 라벨은 주입한 이상(리소스·타입)으로 자동 생성. IsolationForest로 난이도 조절.
3. **하위 과제로 스코프 축소** — rightsizing / 유휴 리소스 / 스토리지 클래스 등 **검증 가능한 좁은 과제**부터. (2026 규칙성: 좁고 검증 가능한 일에서 성공)

### 3.3 베이스라인 & 비교표(설계)
| 시스템 | 형태 | 기대 역할 |
|---|---|---|
| Rule/Tool only | Infracost·Kubecost 단독 | 하한선 |
| Single-Agent | FinOps Agent(2510.25914)식 | 주 비교 대상 |
| **Multi-Agent (ours)** | Supervisor+전문가+Verifier | 제안 |
| Multi-Agent − Verifier | 검증 에이전트 제거 | **ablation**(검증의 효과 입증) |

→ **비용-정확도 파레토 곡선**으로 "멀티가 비용을 정당화하는 구간"을 제시. Verifier ablation으로 **핵심 기여(독립 검증)의 효과**를 분리 측정.

### 3.4 도구 스택
- 오케스트레이션: **LangGraph(Supervisor)** 또는 OpenAI/Claude Agents SDK
- 비용 도구: Infracost, Kubecost, 클라우드 pricing/Cost API, FOCUS 데이터
- 정책/안전: OPA, Checkov/tfsec
- 평가/추적: ITBench CLI, MAST-Data(실패 귀속), LangSmith/Langfuse(궤적 로깅)

---

## 4. 리스크 & 미해결 질문
- **벤치마크 희소성**: FinOps 정답 라벨·시나리오가 적음 → 합성+주입으로 보완하되 **현실성 검증**이 숙제.
- **오케스트레이터 단일 실패점 / 컨텍스트 초과**: worker 수 제한, 컨텍스트 슬라이싱, 라우팅 정확도 측정 필요.
- **비용 폭증**: 멀티는 토큰 다수 → 모델 라우팅·캐싱·재시도 상한 필수, 그리고 그걸 **지표로** 보고.
- **안전성 정의**: "가용성을 해치지 않음"을 어떻게 자동 검증할지(SLO 프록시) 설계 필요.
- **평가 공정성**: 단일 vs 멀티를 **같은 토큰 예산**에서 비교해야 MAST식 함정을 피함.

## 5. 다음 단계
1. ITBench 로컬 구동 → FinOps 2개 시나리오 **베이스라인 재현**(환경 구축 난이도 확인).
2. FOCUS 기반 **합성 시나리오 5~10개** 프로토타입 + 자동 라벨.
3. **Supervisor + Collector + Diagnosis + Optimizer + Verifier** 최소 구현(LangGraph).
4. 단일-에이전트 베이스라인과 **비용-정확도 비교표 1개** 확보 → 중간보고서 핵심 그림.

## 부록 A. 읽을 논문 우선순위
1. FinOps Agent [2510.25914](https://arxiv.org/abs/2510.25914) — 베이스라인·지표
2. KubeIntellect [2509.02449](https://arxiv.org/abs/2509.02449) — supervisor–specialist 설계
3. ITBench [2502.05352](https://arxiv.org/abs/2502.05352) — 평가·FinOps 채점
4. MAST [2503.13657](https://arxiv.org/abs/2503.13657) — 실패 원칙·귀속
5. LLM Agent 평가 서베이 [2507.21504](https://arxiv.org/html/2507.21504v1) — 지표 체계
6. FOCUS Spec 1.4 — 데이터 스키마
