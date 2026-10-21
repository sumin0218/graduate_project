# Research – 졸업 프로젝트

> 최종 갱신: 2026-10-02
> **현재 확정 방향: AIOps 마이크로서비스 RCA 멀티에이전트** (탐지·진단·검증 분리, RCAEval 기반, L3 유지)
> 정의서 → [../docs/주제_및_벤치마크_정의.md](../docs/주제_및_벤치마크_정의.md) · 구체화 → [aiops/12](aiops/12_project_aiops_rca_multiagent.md)
> 이전 방향(FinOps)은 [finops/](finops/)에 보관. 기초조사서(FinOps 버전)는 이미 제출됨.

폴더 구조: **common/**(공통 선지식) · **finops/**(1차 방향, 보관) · **aiops/**(현재 방향)

---

## common/ — 공통 선지식 (주제 무관 배경)
| 파일 | 내용 |
|---|---|
| [common/01_concepts.md](common/01_concepts.md) | Agent 핵심 개념, 단일 vs 멀티 비교, 선택 가이드 |
| [common/02_single_agent_papers.md](common/02_single_agent_papers.md) | 단일 Agent 필독 논문 (ReAct → SWE-agent → Agentic RL) |
| [common/03_multi_agent_papers.md](common/03_multi_agent_papers.md) | Multi-Agent 필독 논문 (CAMEL → MAST → 2026 오케스트레이션) |
| [common/04_trends_2025_2026.md](common/04_trends_2025_2026.md) | 최신 흐름 7가지 + 벤치마크 정리 |
| [common/05_application_domains.md](common/05_application_domains.md) | 효율적으로 쓰이는 분야 / 아직 약한 분야 |
| [common/06_topic_candidates.md](common/06_topic_candidates.md) | 주제 후보 7개(일반), 선정 체크리스트, 로드맵 |
| [common/07_topics_cloud_devops_security.md](common/07_topics_cloud_devops_security.md) | 클라우드·DevOps·보안 주제 10선 + 동향 |
| [common/09_multiagent_architecture_deepdive.md](common/09_multiagent_architecture_deepdive.md) | **★딥리서치** — 설계 방법론 7단계 · 역할 분배 · 최적 수 · 모델 배치 (양 주제 공통) |

## finops/ — 1차 방향 (보관)
| 파일 | 내용 |
|---|---|
| [finops/00_PROJECT_FinOps_MultiAgent.md](finops/00_PROJECT_FinOps_MultiAgent.md) | FinOps 정본(보관) — 설계·평가·일정 |
| [finops/08_finops_multiagent_design_benchmarking.md](finops/08_finops_multiagent_design_benchmarking.md) | FinOps × 멀티에이전트 설계안 + 벤치마킹 |
| [finops/10_benchmark_landscape.md](finops/10_benchmark_landscape.md) | FinOps 벤치마크 지형·GAP |

## aiops/ — 현재 방향 ★
| 파일 | 내용 |
|---|---|
| [aiops/11_pivot_aiops_anomaly.md](aiops/11_pivot_aiops_anomaly.md) | 방향 전환 조사 — FinOps→AIOps + 주제 5선 |
| [aiops/12_project_aiops_rca_multiagent.md](aiops/12_project_aiops_rca_multiagent.md) | **★구체화** — RCA 멀티에이전트 (RCAEval, 탐지·진단·검증 분리) |
| [aiops/13_related_work_rca_deepdive.md](aiops/13_related_work_rca_deepdive.md) | **★선행연구 딥리서치** — RCA 논문 계보·멀티에이전트·검증 근거·포지셔닝 |
| [aiops/14_cost_feasibility.md](aiops/14_cost_feasibility.md) | **★비용·적합성** — FinOps 대비 비용 이득 + 한 학기 적합성 분석 |
| [aiops/15_implementation_plan.md](aiops/15_implementation_plan.md) | **★구현 계획** — 단계·기술스택·레포구조·에이전트 인터페이스·마일스톤 |

---

## 진행 상태
- [x] 선지식 조사 (2026-09-13) → common/
- [x] 1차 방향(FinOps) 조사·설계·기초조사서 제출 → finops/ (보관)
- [x] **방향 전환 — AIOps RCA 멀티에이전트** (지도교수 피드백, 2026-10-02) → aiops/
- [x] 구체화 + 선행연구 딥리서치 → [aiops/12](aiops/12_project_aiops_rca_multiagent.md), [aiops/13](aiops/13_related_work_rca_deepdive.md)
- [ ] RCAEval 로컬 구동 + 단일 에이전트 베이스라인(RE1)
- [ ] Detector+Diagnosis+Verifier 최소 구현 → AC@k 측정
- [ ] Verifier ablation + 이질 배치 비용-정확도 파레토
