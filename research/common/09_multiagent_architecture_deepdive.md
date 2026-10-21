# 09. 멀티에이전트 아키텍처 설계 — 딥리서치

> 작성일: 2026-09-29
> 질문 4개에 답한다: **① 어떻게 단계별로 설계하나 ② 에이전트별 역할은 ③ 최적 에이전트 수는 ④ 어떤 모델을 쓰나(모델 조사).**
> [08 FinOps×멀티에이전트](../finops/08_finops_multiagent_design_benchmarking.md)의 4-에이전트 설계를 이 문서의 방법론으로 뒷받침한다.

---

## 0. 핵심 결론 (먼저 읽기)

| 질문 | 결론 |
|---|---|
| **설계 방법론** | 7단계: **필요성 게이트 → 토폴로지 → 역할 분해 → 통신 → 컨텍스트 → 검증/안전 → 평가·반복.** "모델 지능보다 아키텍처 설계가 성능을 좌우"([arXiv:2602.03128](https://arxiv.org/pdf/2602.03128))가 대전제. |
| **토폴로지** | 우리 규모(수 개 역할)엔 **계층형(hierarchical) = Supervisor + Worker**가 정답. 중앙집중은 단일 실패점, 완전 분산은 통제난. |
| **역할 분배** | Andrew Ng의 4패턴(**계획·도구·반성·협업**)을 역할로 사상. **진단(제안)과 검증을 반드시 분리** → 독립 Verifier. |
| **최적 수** | **역할은 3~5개로 고정**(그 이상은 조율 오버헤드·컨텍스트 초과로 수익 급감). 규모는 **역할 추가가 아니라 fan-out(같은 역할 복제)**으로. |
| **모델** | **이질(heterogeneous) 배치**가 정석: 어려운 역할엔 상위 모델, 단순 역할엔 소형. 라우팅으로 **비용 60~80%↓, 품질 97% 유지**(AgentRouter). **다양성**을 위해 검증자는 다른 모델군으로. |

---

## 1. 설계 방법론 — 단계별 (근거 기반)

> 대전제: **아키텍처가 모델보다 성능을 좌우한다.** [Architectural Design, Not Only Model Intelligence, Governs MAS Performance (2602.03128)](https://arxiv.org/pdf/2602.03128) · SWE-agent의 "harness" 관점과 동일.

### Step 1. 멀티가 필요한가? (Viability Gate)
- 기본은 **단일**. Anthropic "Building Effective Agents"는 "워크플로우로 되면 에이전트를 쓰지 말라"고 권고.
- **MAST([2503.13657](https://arxiv.org/abs/2503.13657))**: 멀티의 벤치마크 이득은 종종 미미하고, 실패의 대부분이 설계 문제. → **멀티를 쓸 정당화**(병렬성/독립검증/전문화)를 먼저 문서화.
- 판단: 하위작업이 **독립적이면 분산 지향, 상호의존적이면 중앙/계층 지향**([clickittech](https://www.clickittech.com/ai/multi-agent-system-architecture/)).

### Step 2. 토폴로지 선택
오케스트레이션 서베이의 **3토폴로지 + 1적응성** 분류([Frontiers, doi:10.3390/fi18060326](https://doi.org/10.3390/fi18060326)):

| 토폴로지 | 특징 | 적합 | 위험 |
|---|---|---|---|
| **중앙집중(Centralized)** | 1개 상위가 결정·지시 | 전역 최적화, 소규모 | 단일 실패점 |
| **계층형(Hierarchical)** | Supervisor→Worker 위임 | **복잡 계획, 실무 기본값** | 오케스트레이터 병목 |
| **분산(Decentralized/P2P)** | 합의·투표로 자기조직화 | 수백 에이전트, 탐색 | 전역 일관성 난 |
| **+ 동적/적응(Adaptive)** | 위 축에 동적 제어 추가 | 작업별 재구성 | 복잡도↑ |

- 실무 권고: **"작게 시작하면 중앙집중, 수백 개를 계획하면 처음부터 계층/하이브리드."** ([galileo](https://galileo.ai/blog/architectures-for-multi-agent-systems))
- 참고: 계층형 세부 설계는 [A Taxonomy of Hierarchical MAS (2508.12683)](https://arxiv.org/pdf/2508.12683).

### Step 3. 역할 분해 (Task Decomposition → Roles)
- **실무 흐름을 역할로 사상**. MetaGPT는 회사 SOP를 역할 파이프라인(PM→설계→개발→테스트)으로 옮김.
- 각 역할에 **입력·출력·도구·권한·종료조건**을 명세(= MAST "명세" 대응).

### Step 4. 통신 프로토콜 설계
- **구조화 메시지(JSON 스키마)**로 주고받기 — 자유 텍스트는 정보 은닉/무시 실패를 부름.
- 표준: **MCP**(도구 연결), **A2A**(에이전트 간). ([MCP 설계패턴 서베이 2506.05364](https://arxiv.org/pdf/2506.05364))
- 오케스트레이터의 **라우팅 정확도**가 곧 시스템 정확도(오분류 = 엉뚱한 worker).

### Step 5. 컨텍스트 관리
- **함정**: 오케스트레이터가 모든 worker 컨텍스트를 누적 → **worker 4개↑에서 컨텍스트 창 초과** 빈발.
- 대응: worker엔 **필요한 슬라이스만** 전달, 결과는 **요약 후 통합**, 상태는 그래프로 관리(LangGraph).

### Step 6. 검증 & 안전
- **독립 Verifier** 배치(= MAST "검증 부재" 대응). 위험 행동은 **HITL 승인 게이트**.
- 종료조건 명시(무한반복/조기종료 방지), 재시도 상한(토큰 폭증 차단).

### Step 7. 평가 & 반복
- **3계층 평가**: 최종답 / **궤적(trajectory)** / 턴 단위([Confident AI](https://www.confident-ai.com/blog/llm-agent-evaluation-complete-guide)).
- 협업 지표: **communication·planning·coordination**(MultiAgentBench), 실패 귀속: **MAST-Data(1,600+ 궤적, κ=0.88)**.
- **Ablation**으로 역할·검증의 기여를 분리 측정.

> 참고 자산: 체계적 리뷰가 **18개 재사용 아키텍처 패턴 + 선택용 결정 모델**을 제시([설계패턴 카탈로그, 검색결과](https://arxiv.org/pdf/2511.08475)). 프레임워크 비교(상태관리·토큰비용·실패복구·철학): LangGraph, CrewAI, AutoGen/MS Agent Framework, OpenAI Agents SDK, MetaGPT, DSPy.

---

## 2. 에이전트별 역할 설계

### 2.1 역할 = 4대 에이전트 패턴의 조합 (Andrew Ng)
[Agentic Design Patterns](https://www.deeplearning.ai/the-batch/agentic-design-patterns-part-5-multi-agent-collaboration): **계획(Planning) · 도구(Tool use) · 반성(Reflection) · 협업(Collaboration)**.
- 성숙도: **도구·반성이 가장 안정적**, 멀티협업은 상대적으로 예측 어려움 → 협업은 최소화하고 반성/검증을 강하게.

### 2.2 역할 카드 템플릿 (각 에이전트에 채운다)
```
역할명 | 목표 | 입력 | 출력(JSON 스키마) | 사용 도구/권한 | 종료조건 | 실패 시 처리 | 배정 모델
```

### 2.3 FinOps에 적용한 역할 (doc 08과 일치)
| 에이전트 | 주 패턴 | 책임 | 산출 |
|---|---|---|---|
| **Supervisor** | 계획+라우팅 | 분해·라우팅·컨텍스트 배분·종료 판정 | 계획, 최종 리포트 |
| **Diagnosis(RCA)** | 도구+추론 | 비용 이상의 **근본 원인 리소스** 식별 | `root_cause_resource`+근거 |
| **Optimizer** | 계획+도구 | rightsizing·유휴정리 등 개선안 + 절감액 추정 | 최적화 diff+예상 절감 |
| **Verifier** | 반성 | 개선안의 **가용성·정책 위반** 독립 검증 | 통과/반려+사유 |
| *(Collector)* | 도구 | 청구(FOCUS)·메트릭·IaC 수집·정규화 | 정규화 테이블 *(에이전트 아닌 도구로 권장)* |

> 핵심: **Optimizer(제안)와 Verifier(검증)를 다른 에이전트로 분리**한 것이 단일 대비 차별점.

---

## 3. 최적 에이전트 수 — 근거와 결론

### 3.1 관련 연구가 말하는 것
| 근거 | 내용 | 시사점 |
|---|---|---|
| **More Agents Is All You Need** [2402.05120](https://arxiv.org/pdf/2402.05120) | 샘플링+투표(Agent Forest)로 에이전트 수↑ → 성능↑, **난이도에 비례** | 병렬·투표형에선 다수가 유리 |
| **투표 앙상블 최적치** | 보통 **10~40개**, 이후 한계수익 급감 | 단, 이는 *같은 역할 복제(투표)* 이야기 |
| **다양성 연구** [2602.03794](https://arxiv.org/html/2602.03794v1) | **동질 에이전트는 강한 한계수익**(금세 포화). **다양한 2개가 동질 16개와 맞먹음** | 수보다 **이질성**이 중요 |
| **Google: 스케일링의 과학** | 병렬화 가능 작업은 이득, **순차 워크플로우는 한계수익/성능 하락** | FinOps는 순차성 큼 → 무작정 늘리면 손해 |
| **오케스트레이션 오버헤드** | 스케일의 지배적 제약 | 역할 수↑ = 조율비↑ |
| **컨텍스트 초과** | **worker 4개↑에서 창 초과 빈번** | 동시 활성 worker ≤3 권장 |

### 3.2 결론 (우리 프로젝트)
- **역할(수직 특화)은 3~5개로 고정.** FinOps엔 **Supervisor + 3 worker(Diagnosis·Optimizer·Verifier) = 4개**가 최적 시작점. (Collector는 도구로 내려 worker 3개 유지 → 컨텍스트 초과 임계 회피)
- **규모는 fan-out(수평)으로**: 같은 Diagnosis를 **계정/서비스별로 복제** 실행(투표·병렬). 이건 "역할 추가"가 아니라 "복제"라 조율 위험이 작고 다수 이득을 얻음.
- **다양성 활용**: 늘릴 거면 동일 모델 복제보다 **다른 모델**을 섞어라(2 diverse ≈ 16 homogeneous).
- **몇 개가 최적인지는 실험으로**: `단일 vs 3(검증 제거) vs 4 vs 4+fanout`를 **같은 토큰 예산**에서 비교.

---

## 4. 모델 조사 & 배치 (모델 서베이)

### 4.1 이질(heterogeneous) 라우팅이 정석
- **AgentRouter** [2609.22951](https://arxiv.org/abs/2609.22951): 궤적 단계별로 **4개 티어**에 라우팅(12M 분류기). **비용 72%↓, 품질 97%+ 유지.**
- 프런티어에 전부 태우면 **예산 60~80%를 낭비**. 이질 배치 시 **지연 31.6%↓, API 비용 41.8%↓** 보고.
- 티어 개념(AgentRouter): T1 프런티어 / T2 중급 / T3 효율(70B급) / T4 최소(7~13B).

### 4.2 프런티어 모델 후보 (Claude, 2026-09 기준)
> Claude 라인업(캐시 2026-09-25). 가격 = 입력/출력 $ per 1M tokens.

| 모델 | ID | 컨텍스트 | 입력/출력 | 성격 |
|---|---|---|---|---|
| Fable 5.1 | `claude-fable-5-1` | 1M | $10 / $50 | 최고 난도·장기 에이전트 |
| **Opus 5.5** | `claude-opus-5-5` | 1M | **$4 / $20** | 현행 기본 Opus(고난도 추론) |
| Opus 5 | `claude-opus-5` | 1M | $5 / $25 | 이전 세대 Opus |
| **Sonnet 5.5** | `claude-sonnet-5-5` | 1M | **$2 / $10** | 속도·비용 균형(일상 에이전트) |
| **Haiku 4.5** | `claude-haiku-4-5` | 200K | **$1 / $5** | 단순·대량·저지연 |

- 타 프런티어: GPT 계열, Gemini 계열도 후보(멀티프로바이더가 2026 실무 흐름). 평가 표준: **BFCL v4, τ-bench**.

### 4.3 오픈웨이트 후보 (자가호스팅·비용절감·RL 훈련용)
- 2026 오픈모델이 프런티어와의 격차를 좁힘: **Qwen 계열(2026의 대표), DeepSeek, Kimi, GLM** 등. BFCL v4 단일턴에서 상위 오픈모델이 클로즈드와 **3~4%p** 차. ([MindStudio](https://www.mindstudio.ai/blog/best-open-source-llms-agentic-coding-2026), [HuggingFace](https://huggingface.co/blog/daya-shankar/open-source-llms))
- **주의(중요)**: **멀티턴 점수는 단일턴 대비 5~10%p 하락**. 에이전트가 5+ 연속 도구호출을 하면 **유효 정확도가 복리로 떨어짐** → 벤치마크 헤드라인 숫자 그대로 믿지 말 것. ([Spheron](https://www.spheron.network/blog/tool-calling-benchmarks-bfcl-tau-bench-latency-optimization/))
- 소형 오픈모델의 도구사용 한계 참고: [AgentFloor (2605.00334)](https://arxiv.org/pdf/2605.00334).

### 4.4 FinOps 4-에이전트 모델 배치안 (권장)
| 에이전트 | 필요 역량 | 권장 모델 | 이유 |
|---|---|---|---|
| **Supervisor** | 계획·라우팅 | Sonnet 5.5 (복잡 시 Opus 5.5) | 라우팅 정확도 중요, 비용 균형 |
| **Diagnosis(RCA)** | 최고 난도 추론 | **Opus 5.5** (또는 high effort) | 원인 규명이 가장 어려움 |
| **Optimizer** | 추론+계산 | Opus 5.5 / Sonnet 5.5 | 제안 품질 |
| **Verifier** | 독립 검증 | **다른 모델군**(예: Sonnet 5.5 또는 오픈모델) | **다양성**으로 상관 오류 차단 |
| *(Collector)* | 정규화 | Haiku 4.5 or 순수 도구 | 단순·대량 |

- 원칙: **어려운 역할↑모델, 단순 역할↓모델**, 그리고 **Verifier는 Optimizer와 다른 계열**로 두어 같은 실수를 함께 저지르지 않게(다양성 연구 근거).
- 평가에 **모델 배치 자체를 변수로**: 전부 Opus vs 이질 라우팅의 **비용-정확도 파레토** 비교.

---

## 5. FinOps에 적용한 최종 설계 (한 장 요약)
```
토폴로지: 계층형(Hierarchical)
역할 수 : 4 (Supervisor + Diagnosis + Optimizer + Verifier), Collector는 도구
확장    : Diagnosis를 계정/서비스별 fan-out (복제·투표)
통신    : 구조화 JSON, 오케스트레이터가 컨텍스트 슬라이싱
검증    : 독립 Verifier + GitOps PR + HITL 게이트
모델    : 이질 라우팅 (Diagnosis=Opus 5.5, Verifier=다른 계열, Collector=Haiku/도구)
평가    : 결과(root-cause·pass@k·비용절감) + 협업(궤적·MAST 귀속) + 비용($/task)
         · ablation: 단일 vs 3 vs 4 vs 4+fanout, 전부-Opus vs 이질라우팅
```

## 6. 리스크 & 다음 단계
- **순차성 함정**: FinOps는 순차 의존이 커서 "에이전트 다수"의 이득이 제한적일 수 있음 → fan-out은 병렬 가능한 하위작업(계정별 진단)에 한정.
- **오케스트레이터 단일 실패점 / 라우팅 오분류**: 라우팅 정확도를 별도 지표로 측정.
- **오픈모델 멀티턴 저하**: 자가호스팅 채택 전 멀티턴·장기 궤적에서 반드시 재측정.
- **다음**: ① LangGraph로 4-에이전트 최소 구현 ② 모델 배치 2종(전부-Opus / 이질) ③ ITBench-FinOps + FOCUS 합성 시나리오로 파레토 1장 확보.

## 7. 참고문헌
- 아키텍처가 성능을 좌우: [2602.03128](https://arxiv.org/pdf/2602.03128)
- 오케스트레이션 서베이(3토폴로지+적응성): [doi:10.3390/fi18060326](https://doi.org/10.3390/fi18060326)
- 계층형 MAS 분류: [2508.12683](https://arxiv.org/pdf/2508.12683)
- 스케일링 설계원칙: [2607.27942](https://arxiv.org/pdf/2607.27942)
- More Agents Is All You Need: [2402.05120](https://arxiv.org/pdf/2402.05120)
- 에이전트 스케일링과 다양성: [2602.03794](https://arxiv.org/html/2602.03794v1)
- Agentic Design Patterns(4패턴): [deeplearning.ai](https://www.deeplearning.ai/the-batch/agentic-design-patterns-part-5-multi-agent-collaboration)
- MAST(실패 분류): [2503.13657](https://arxiv.org/abs/2503.13657)
- AgentRouter(이질 라우팅): [2609.22951](https://arxiv.org/abs/2609.22951)
- MCP 설계패턴 서베이: [2506.05364](https://arxiv.org/pdf/2506.05364)
- 오픈모델 도구사용 한계(AgentFloor): [2605.00334](https://arxiv.org/pdf/2605.00334)
- 멀티에이전트 평가/궤적: [Confident AI](https://www.confident-ai.com/blog/llm-agent-evaluation-complete-guide)
