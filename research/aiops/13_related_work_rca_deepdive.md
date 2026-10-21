# 13. 선행 연구 딥리서치 — AIOps 마이크로서비스 RCA 멀티에이전트

> 작성일: 2026-10-02 · 주제([12](12_project_aiops_rca_multiagent.md))의 근거 논문 정리
> ★ = 반드시 읽을 것. 각 그룹 끝에 "우리 주제와의 연결"을 달았다.

---

## 0. 한눈에 — 우리 주제의 근거 구조

| 우리 주장 | 근거 논문 |
|---|---|
| RCA는 에이전트에게 아직 어렵다(개선 여지 큼) | OpenRCA(ICLR'25), RCAEval, "Why Do Agents Fail at Cloud RCA" |
| 결과만 보면 안 되고 **인과/근거를 검증**해야 한다 ← **핵심 차별점 근거** | **OpenRCA 2.0**(76%→61.5%), DiagGuard, OpsHarness(dual-gate), EviRCA |
| 멀티에이전트 협업이 RCA에 유효하다 | mABC, RCAFlow, LATS-RCA, MA-RCA, GALA |
| 그러나 멀티는 실패 모드가 있다(설계가 중요) | MAST, "Stalled·Biased·Confused" |
| harness(도구·검증 구조)가 성능을 좌우 | OpsHarness, Beyond Fault Localization |

→ **우리 기여 = 탐지/진단/검증을 분리하고, 독립 Verifier가 "근거·인과 경로"를 교차검증해 오탐을 줄인다.** 위 흐름의 공백을 정확히 겨냥.

---

## 1. 벤치마크 (평가 기반)

| 연도 | 논문 | 내용 | 비고 |
|---|---|---|---|
| 2025 | ★ **RCAEval** [2412.17015](https://arxiv.org/pdf/2412.17015) | RE1/RE2/RE3, 735 사례, 메트릭·로그·트레이스, AC@k·Avg@5, 15 베이스라인 | **우리 Primary** |
| 2025 | ★ **OpenRCA** (ICLR'25) [researchgate](https://www.researchgate.net/publication/391576800) | 335 장애, 68GB 텔레메트리, ⟨time·component·reason⟩ 출력 | 보조/비교 |
| 2026 | ★★ **OpenRCA 2.0** [2606.27154](https://arxiv.org/abs/2606.27154) | 500 사례, **단계별 인과 주석**. 핵심 발견: 근본원인 서비스 76% 식별하나 **인과 경로 검증은 61.5%** → 결과만 보는 평가가 실패를 숨김 | **검증 분리의 결정적 근거** |
| 2025 | **AIOpsLab** [2501.06706](https://arxiv.org/abs/2501.06706) | 탐지·국소화·RCA·완화 평가 프레임워크 | 환경/궤적 평가 |
| 2026 | Multi-Dataset Benchmark [2606.29193](https://arxiv.org/html/2606.29193v1) | 여러 데이터셋에서 에이전트 장애 진단 평가 | 교차검증 |

**연결**: RCAEval로 AC@k를 측정하되, **OpenRCA 2.0의 교훈(인과 경로 검증)**을 우리 Verifier의 평가 축으로 가져온다 — "맞혔나"뿐 아니라 "근거가 있나".

---

## 2. 단일/초기 에이전트 RCA (계보)

| 연도 | 논문 | 내용 |
|---|---|---|
| 2023 | **RCAgent** [2310.16340](https://arxiv.org/pdf/2310.16340) | 자율 에이전트 기반 클라우드 RCA의 초기작 |
| 2024 | ★ **Exploring LLM-based Agents for RCA** [2403.04123](https://arxiv.org/html/2403.04123v1) | Microsoft, 에이전트 RCA 가능성·한계 탐색 |
| 2025 | StateGraph + LLM (K8s) [2506.02490](https://arxiv.org/pdf/2506.02490) | 상태 그래프로 쿠버네티스 RCA 단순화 |
| 2026 | LATS-RCA (Springer) | 언어 에이전트 트리 탐색, 프로덕션 65.1% / LO2 91.3% |

**연결**: 단일 에이전트의 한계(낮은 Top-1, 추론 오류)가 멀티·검증 도입의 출발점.

---

## 3. 멀티에이전트 RCA (우리 뼈대)

| 연도 | 논문 | 협업 방식 |
|---|---|---|
| 2024 | ★ **mABC** [2404.12135](https://arxiv.org/pdf/2404.12135) | 블록체인식 **투표**로 여러 에이전트가 합의해 RCA |
| 2025 | **MA-RCA / Multi-Agent Systems for RCA** [2605.03505](https://arxiv.org/abs/2605.03505) | 하위과제별 전문 에이전트로 컨텍스트 전환 실패 최소화 |
| 2025 | Multi-Agent Recursion-of-Thought [2605.14866](https://arxiv.org/pdf/2605.14866) | 심층 국소화를 위한 재귀적 사고 멀티에이전트 |
| 2026 | ★ **RCAFlow** (AAAI'26) [ojs](https://ojs.aaai.org/index.php/AAAI/article/view/36991) | 워크플로우 지식 + **계층형 플래닝**(Supervisor-Worker) |
| 2026 | **GALA** [2608.08968](https://arxiv.org/pdf/2608.08968) | 그래프 토폴로지 + LLM 에이전트 RCA·대응 |
| 2026 | OpsAgent / Observability→Diagnosis [2510.24145](https://arxiv.org/html/2510.24145v1) | 진화형 멀티에이전트 인시던트 관리(ASE'26) |

**연결**: 우리는 **계층형(RCAFlow류) + 전문화(MA-RCA류)**를 따르되, 기존에 약한 **독립 검증 단계**를 추가한다. mABC의 투표는 "합의"지 "근거 검증"이 아님 → 차별점.

---

## 4. 검증·근거·신뢰성 (★ 우리 차별점의 직접 근거)

| 연도 | 논문 | 핵심 |
|---|---|---|
| 2026 | ★★ **OpsHarness: Self-Evolving Harness for RCA** [2608.25661](https://arxiv.org/abs/2608.25661) | control plane에 **검증(verification) 포함**, **dual-gate 검증**으로 오탐·회귀 억제, Top-1 59% |
| 2026 | ★ **EviRCA** [2609.19825](https://arxiv.org/pdf/2609.19825) | **근거 추출과 추론을 분리**(Decoupling Evidence Extraction from Reasoning) |
| 2026 | ★ **DiagGuard** (검색 결과) | 2단계 방어: 국소화 전 관측을 조사하고 **진단을 관측과 대조해 검증** |
| 2026 | ★ "Stalled, Biased, and Confused" [2601.22208](https://arxiv.org/html/2601.22208v1) | 클라우드 RCA에서 LLM **추론 실패 분류**(per-hypothesis·full-trace·cross-cutting) |
| 2026 | Root-Cause Attribution Is a Search Problem [2609.13463](https://arxiv.org/pdf/2609.13463) | 장기 궤적 실패의 근본원인 귀속을 탐색 문제로 |
| 2026 | Beyond Fault Localization (Trajectory-Level) [2608.21310](https://arxiv.org/pdf/2608.21310) | 결과가 아닌 **궤적 수준**으로 에이전트 RCA 평가 |

**연결(가장 중요)**: 이 그룹이 우리 **Verifier의 학술적 정당성**이다.
- OpenRCA 2.0·DiagGuard·OpsHarness는 "진단을 **근거/인과로 검증**해야 한다"를 공통으로 말함.
- 그러나 대부분 **단일 harness 내부의 검증 루프**이지, **독립된 다른-모델 Verifier로 교차검증 + 오탐률을 ablation으로 분리 측정**하는 접근은 드묾 → **우리의 신규성.**

---

## 5. 실패 분석 (왜 검증이 필요한가)

| 논문 | 내용 |
|---|---|
| ★ **MAST** [2503.13657](https://arxiv.org/abs/2503.13657) | 멀티에이전트 14 실패모드(명세·정렬·검증 부재) |
| Why Do AI Agents Systematically Fail at Cloud RCA? [2602.09937](https://arxiv.org/pdf/2602.09937) | 클라우드 RCA에서 에이전트의 체계적 실패 원인 |
| Stalled·Biased·Confused [2601.22208](https://arxiv.org/html/2601.22208v1) | 추론 실패 유형 |

**연결**: "검증 부재"가 멀티에이전트 실패의 핵심(MAST)이고, RCA에서도 추론 실패가 많다 → **독립 Verifier**가 해법.

---

## 6. 서베이 (분야 지도)

| 논문 | 범위 |
|---|---|
| ★ A Survey of AIOps in the Era of LLMs [ACM 3746635](https://dl.acm.org/doi/full/10.1145/3746635) | LLM 시대 AIOps 전반 |
| A Comprehensive Survey on RCA in (Micro)Services | 데이터원(메트릭·로그·트레이스)·방법론(통계→인과→LLM) |
| LLM4Log [2604.16359](https://arxiv.org/pdf/2604.16359) | LLM 기반 로그 분석 체계적 리뷰 |
| 논문 모음 | [awesome-LLM-AIOps](https://github.com/Jun-jie-Huang/awesome-LLM-AIOps) |

---

## 7. 우리 기여의 위치 (Positioning)

| 연구 질문 | 근거가 되는 선행 | 우리가 더하는 것 |
|---|---|---|
| RQ1 탐지/진단/검증 분리가 유효한가 | RCAFlow·MA-RCA(전문화 유효) | 검증을 **별도 단계**로 명시 분리 |
| RQ2 독립 Verifier가 오탐↓·Top-1↑ | OpenRCA 2.0·DiagGuard·OpsHarness(검증 필요) | **다른-모델 독립 Verifier + ablation으로 효과 분리 측정** |
| RQ3 이질 모델 배치의 비용-정확도 | OpsHarness(harness 중요)·AgentRouter | RCA 도메인에서 비용-정확도 파레토 제시 |

**한 문장 포지셔닝**:
> "기존 연구들은 RCA에서 검증의 필요성을 보였지만(OpenRCA 2.0·DiagGuard·OpsHarness), 대개 단일 harness 내부 검증이다. 본 연구는 **독립적인 다른-계열 Verifier**를 멀티에이전트에 두어 근거·인과를 교차검증하고, 그 효과(오탐↓·Top-1↑)를 **ablation으로 정량 분리**한다."

## 8. 읽기 우선순위 (Top 7)
1. RCAEval [2412.17015](https://arxiv.org/pdf/2412.17015) — 벤치마크·지표
2. OpenRCA 2.0 [2606.27154](https://arxiv.org/abs/2606.27154) — 검증 분리의 핵심 근거
3. OpsHarness [2608.25661](https://arxiv.org/abs/2608.25661) — harness·dual-gate 검증
4. mABC [2404.12135](https://arxiv.org/pdf/2404.12135) — 멀티에이전트 RCA 원형
5. RCAFlow (AAAI'26) — 계층형 멀티에이전트
6. EviRCA [2609.19825](https://arxiv.org/pdf/2609.19825) — 근거/추론 분리
7. MAST [2503.13657](https://arxiv.org/abs/2503.13657) — 실패·검증 원칙
