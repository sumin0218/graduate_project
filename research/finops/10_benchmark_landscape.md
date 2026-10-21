# 10. 벤치마크 지형 & 선정 — FinOps 멀티에이전트

> 작성일: 2026-09-29 · 목적: "우리 과제에 걸맞는 벤치마크가 있는가"에 대한 조사 + 확정 계획
> 정본 [00](00_PROJECT_FinOps_MultiAgent.md) §4 평가 계획의 근거 문서.

---

## 0. 결론 (먼저)

- **FinOps 전용 벤치마크는 사실상 ITBench 하나뿐**, 그마저 **FinOps 시나리오가 2개**. → 단일 벤치마크로는 부족.
- 반면 **진단(RCA) 쪽은 성숙한 벤치마크가 여럿**(RCAEval, Alibaba RCA, AIOpsLab). 단, 이들은 **장애(fault) RCA**이지 **비용(cost) RCA**가 아님 → 그대로는 못 쓰고 **진단 역량 검증/방법론 참조**로 활용.
- **최적화 제안 + 검증**을 함께 평가하는 벤치마크는 **없음(GAP)** → 우리가 **FOCUS 합성 시나리오로 확장**하는 것이 정당한 기여.
- **멀티에이전트 협업** 평가는 MultiAgentBench + MAST-Data 재사용.
- ⇒ **단일 벤치마크가 아니라 "조합(composed) 벤치마킹"**이 답.

---

## 1. 후보 벤치마크 (조사 결과)

| 벤치마크 | 무엇을 평가 | 정답(ground truth) | 규모 | 우리 적합도 |
|---|---|---|---|---|
| **ITBench-FinOps** [2502.05352](https://arxiv.org/abs/2502.05352) · [GitHub](https://github.com/itbench-hub/ITBench) | 비용 이상 **RCA**(근본원인 리소스) | 이진(root_cause_resource 0/1) | **FinOps 2개**(+SRE/CISO 92) | 🟢 **직접 적합**, 단 확장 필요 |
| **AIOpsLab** [2501.06706](https://arxiv.org/abs/2501.06706) · [site](https://microsoft.github.io/AIOpsLab/) | 탐지·국소화·**RCA**·완화 | 주입 결함 기준 성공조건 | 48문제 | 🟡 진단 harness·궤적평가(LLM-judge) 재사용 |
| **RCAEval** [2412.17015](https://arxiv.org/pdf/2412.17015) · [GitHub](https://github.com/phamquiluan/RCAEval) | 마이크로서비스 **RCA**(텔레메트리) | 실장애 근본원인 | **735 케이스**, 11 결함, 15 베이스라인 | 🟡 진단 역량 비교(장애 RCA라 적응 필요) |
| **Fault-Propagation RCA** [2510.04711](https://arxiv.org/abs/2510.04711) | RCA(전파 인지) | **계층적**(서비스→코드) | 1,430 케이스 | 🟡 계층적 GT 설계 참조 |
| **Alibaba RCA Benchmark** ([blog](https://www.alibabacloud.com/blog/alibaba-cloud-releases-rca-benchmark...)) | **Agentic Ops** RCA | **Layer-4**(결함·엔티티·인과사슬·증거) | 오픈소스 | 🟡 에이전트 RCA GT 스키마 참조 |
| **MultiAgentBench** ([topic](https://www.emergentmind.com/topics/multiagentbench)) | 멀티에이전트 **협업** | milestone KPI | 다중 시나리오 | 🟢 협업 지표(communication/planning/coordination) |
| **MAST-Data** [2503.13657](https://arxiv.org/abs/2503.13657) | 멀티에이전트 **실패 귀속** | 14 실패모드(κ=0.88) | 1,600+ 궤적 | 🟢 실패 원인 분석 |
| **Cloud Anomaly Dataset** [2411.09047](https://arxiv.org/pdf/2411.09047) | 비용/운영 **이상탐지** | 산업 라벨 | 대규모 | 🟡 탐지 단계·합성 라벨 참조 |
| **FinOps Agent** [2510.25914](https://arxiv.org/abs/2510.25914) | (벤치 아님) 단일 에이전트 **지표 정의** | — | — | 🟢 지표(계획·도구·실행) + 베이스라인 |

*(참고: RCA 궤적 수준 연구 [2608.21310](https://arxiv.org/pdf/2608.21310), 하이퍼스케일 agentic RCA [KRCA 2607.01788])*

---

## 2. 우리 파이프라인 단계 ↔ 벤치마크 매핑

| 파이프라인 단계 | 커버하는 벤치마크 | 비고 |
|---|---|---|
| [0] 탐지/알림 | AIOpsLab(detection), Cloud Anomaly Dataset | 비용 이상 주입으로 라벨 |
| [2] **진단(RCA)** | **ITBench-FinOps**(비용) + RCAEval/AIOpsLab/Alibaba(장애, 적응) | 핵심. 비용 RCA는 ITBench, 역량 교차검증은 RCA 벤치 |
| [3] **최적화 제안** | ITBench Fix Prescription Correctness / **(GAP)** | 전용 벤치 없음 → **FOCUS 합성으로 확장** |
| [4] 검증/안전 | **(벤치 없음)** → 자체 SLO/정책 회귀 지표 | 우리가 정의 |
| 협업(멀티 전용) | MultiAgentBench, MAST-Data | 궤적·실패귀속 |
| 전체 신뢰성 | pass@k(모든 벤치 공통) | |

**GAP 요약**: **비용 이상 RCA + 최적화 제안 + 검증을 함께** 평가하는 벤치마크는 ITBench(2개)뿐 → **확장이 기여**.

---

## 3. 확정 벤치마킹 계획

### 3.1 사용할 것 (조합)
1. **Primary — ITBench-FinOps 재현 + 확장**: 공식 CLI·judge로 2개 베이스라인 → **FOCUS 기반 합성 시나리오 5~10개+**로 확장(이상 주입 → 자동 정답 라벨).
2. **진단 역량 교차검증 — RCAEval 또는 AIOpsLab**: 성숙한 GT·베이스라인으로 우리 Diagnosis 에이전트의 RCA 성능을 별도 검증(장애 RCA라 **비용 도메인에 맞게 적응** 명시).
3. **협업 평가 — MultiAgentBench식 지표 + MAST-Data 귀속**: communication/planning/coordination + 14 실패모드.
4. **검증/안전 — 자체 지표**: 최적화안 적용 시뮬 시 **가용성/성능 회귀율**, 정책 위반 수.

### 3.2 지표 (단계별)
| 단계 | 지표 |
|---|---|
| 진단 | root_cause 성공률, pass@k, (RCAEval) Top-k 정확도 |
| 제안 | Fix Prescription Correctness, **월 비용 절감액**(Infracost) |
| 검증 | 가용성 회귀율, 정책 위반 수, Verifier 검출률 |
| 협업 | communication/planning/coordination, 궤적 정확도 |
| 비용 | 작업당 토큰·$/task, latency, 단일 대비 배수 |

### 3.3 실험 arm
- 단일 vs 멀티(4) vs Verifier 제거(3) vs +fan-out
- 전부-프런티어 vs 이질 라우팅 vs 전부-로컬(프라이버시 시나리오)
- → **비용-정확도(+프라이버시) 파레토 곡선**

---

## 4. 교수님께 보여줄 한 줄 정리
> **"FinOps 전용 벤치마크는 ITBench 2개뿐 → 진단은 성숙한 RCA 벤치(RCAEval/AIOpsLab)로 검증하고, 비용 최적화·검증은 FOCUS 합성으로 확장하며, 협업은 MultiAgentBench/MAST로 평가하는 조합 벤치마킹을 쓴다. 벤치마크 확장 자체가 기여."**

## 5. 참고문헌
- ITBench [2502.05352](https://arxiv.org/abs/2502.05352) · AIOpsLab [2501.06706](https://arxiv.org/abs/2501.06706)
- RCAEval [2412.17015](https://arxiv.org/pdf/2412.17015) · Fault-Propagation RCA [2510.04711](https://arxiv.org/abs/2510.04711) · Alibaba RCA Benchmark(오픈소스)
- MultiAgentBench · MAST [2503.13657](https://arxiv.org/abs/2503.13657)
- Cloud Anomaly Dataset [2411.09047](https://arxiv.org/pdf/2411.09047) · FinOps Agent [2510.25914](https://arxiv.org/abs/2510.25914)
- 궤적 RCA [2608.21310](https://arxiv.org/pdf/2608.21310) · KRCA [2607.01788](https://arxiv.org/pdf/2607.01788) · FOCUS [focus.finops.org](https://focus.finops.org/)
