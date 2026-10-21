# 11. 방향 전환 조사 — FinOps → AIOps 이상 탐지

> 작성일: 2026-10-02 · 계기: 지도교수 피드백
> **일단 "조사"가 목적.** 정본([00](../finops/00_PROJECT_FinOps_MultiAgent.md)) 재작성은 아래 §7 결정 사항 확인 후 진행.

---

## 0. 교수님 피드백 요약 & 해소

| 지적 | 피벗으로 해소 |
|---|---|
| FinOps는 **벤치마크가 너무 적음**(ITBench FinOps 2개) | AIOps 이상 탐지는 **라벨링된 공개 벤치마크 다수** (아래 §3) |
| 학부 한 학기치고 **범위가 너무 방대** | **합성 벤치마크를 만들 필요가 사라짐** → 과제가 "탐지/진단"으로 축소 |
| **비용이 많이 듦** | 합성 데이터 생성·FOCUS·비용 시뮬레이터 불필요 → 공개 데이터셋 재사용으로 비용↓ |
| **L3는 유지** | 이상 탐지 → 진단(RCA) → **검증된 리포트/알림** + HITL = 그대로 L3 |

→ 핵심 변화: **"비용 최적화 제안"을 빼고, "이상 탐지 + 근본원인 진단"에 집중.** 벤치마크를 *만드는* 대신 *쓰는* 과제로 전환.

---

## 1. AIOps 이상 탐지란

AIOps(AI for IT Operations)는 메트릭·로그·트레이스 등 관측 데이터로 IT 운영을 자동화하는 분야다. 그 핵심 하위 과제가 **이상 탐지(Anomaly Detection)**이며, 보통 다음으로 이어진다.

```
관측 데이터(메트릭·로그·트레이스)
   → [이상 탐지]  정상 패턴에서 벗어난 지점 식별
   → [근본원인 진단 RCA]  어떤 서비스/리소스가 원인인가
   → [검증된 리포트/알림]  + 사람 확인 (L3)
```

- 데이터 종류: **메트릭(시계열 KPI)**, **로그(텍스트)**, **트레이스(요청 경로)**, 또는 멀티모달.
- "비용 이상"도 이 틀의 **한 유형**(비용 시계열의 이상)으로 자연스럽게 포함 가능 → FinOps 색채를 완전히 버리지 않아도 됨(§7 참고).

---

## 2. 왜 이 피벗이 학부 프로젝트에 맞나
1. **벤치마크 = 즉시 사용 가능**: 라벨(정답)이 이미 있어 **정답 생성·합성이 불필요**.
2. **평가가 표준화**: precision/recall/F1/AUC-ROC 등 확립된 지표.
3. **멀티에이전트·L3 유지 가능**: 탐지/진단/검증을 역할 분리한 멀티에이전트로 구성, 결과는 검증된 리포트까지(L3).
4. **비용 통제**: 공개 데이터셋 + (선택) 소형/로컬 모델로 추론 비용↓.

---

## 3. 벤치마크 지형 (★ 핵심 — "많다"의 근거)

### 3.1 로그 이상 탐지
| 벤치마크 | 내용 | 라벨 |
|---|---|---|
| **LogHub / Loghub-2k** [logpai](https://github.com/logpai/loghub) | 16종 시스템 로그(분산·슈퍼컴·OS·앱 등) | 일부 |
| **라벨링 7종**: HDFS, Hadoop, BGL, Thunderbird, Spirit, OpenStack, Hades | 로그 기반 이상 탐지 표준 | ✅ |
| AnomalyGen [2604.11107](https://arxiv.org/pdf/2604.11107) | 코드 기반 증강으로 로그 이상 데이터 확장 | ✅ |

### 3.2 메트릭(KPI) 이상 탐지
| 벤치마크 | 내용 | 라벨 |
|---|---|---|
| **AIOps Challenge KPI** (2018·2019·2020) | KPI 시계열 이상 탐지(CCF 국제 AIOps 챌린지) | ✅ |
| Time-Series AD 데이터 모음 [awesome-ts-ad](https://github.com/OliverHennhoefer/awesome-ts-anomaly-detection-datasets) | 시계열 이상 탐지 데이터셋 큐레이션 | 다수 |

### 3.3 마이크로서비스 이상 + RCA (멀티모달)
| 벤치마크 | 내용 | 라벨 |
|---|---|---|
| **RCAEval** [2412.17015](https://arxiv.org/pdf/2412.17015) | 735 실장애, 11 결함, 15 베이스라인 (메트릭·트레이스·멀티소스) | ✅ |
| **AnoMod** [2601.22881](https://arxiv.org/pdf/2601.22881) | 마이크로서비스 이상 탐지 + RCA 데이터셋 | ✅ |
| **MSDS** (OpenStack) | 분산 트레이스+로그+메트릭 | ✅ |
| **GAIA** (CloudWise) | Generic AIOps Atlas 데이터셋 | ✅ |
| AIOps-Challenge(CCF) | e-커머스 MSA(40 서비스/6 노드), 17 컨테이너·10 서비스 메트릭 | ✅ |
| 시나리오 지향 AIOps 벤치 [2407.14532](https://arxiv.org/html/2407.14532v1) | MSA 관리 알고리즘 평가 | ✅ |

### 3.4 클라우드/대규모 시스템 이상 (비용 색채 유지 옵션)
| 벤치마크 | 내용 | 라벨 |
|---|---|---|
| **CloudAnoBench** [2508.01844](https://arxiv.org/pdf/2508.01844) | 클라우드 환경 컨텍스트 인지 이상 탐지 대규모 벤치 | ✅ |
| **ClouDens** [2607.18127](https://arxiv.org/pdf/2607.18127) | 운영 컨텍스트 인지 클라우드 모니터링 이상 탐지 | ✅ |
| Large-Scale Cloud Anomaly [2411.09047](https://arxiv.org/pdf/2411.09047) | 산업 사례·데이터셋(비용/운영 이상) | ✅ |

> **요지**: FinOps는 ITBench 2개뿐이었지만, AIOps 이상 탐지는 **로그·메트릭·트레이스·멀티모달·클라우드** 전 영역에 걸쳐 **라벨링된 공개 벤치마크가 10개 이상** 존재한다.

---

## 4. 멀티에이전트 AIOps 관련 연구 (우리 각도 유지)

| 연구 | 내용 | 비고 |
|---|---|---|
| **AIOpsLab** [2501.06706](https://arxiv.org/abs/2501.06706) | 탐지·국소화·RCA·완화 평가 프레임워크(결함 주입) | 평가 환경 |
| **RCAFlow** (AAAI 2026) | 워크플로우 기반 **계층형 플래닝 멀티에이전트** RCA | 최신 |
| **OpsAgent / From Observability to Diagnosis** [2510.24145](https://arxiv.org/html/2510.24145v1) | 진화형 멀티에이전트 인시던트 관리(ASE Industry 2026) | 최신 |
| **STRATUS** | 탐지·진단·완화 전문 에이전트 조율(자율 SRE) | 멀티에이전트 |
| Multi-Agent Systems in AIOps | 탐지·진단·완화를 멀티에이전트로 | 서베이성 |
| 모음 | [awesome-LLM-AIOps](https://github.com/Jun-jie-Huang/awesome-LLM-AIOps) | 논문 목록 |

→ **멀티에이전트 + AIOps 이상 탐지**는 이미 활발한 영역. 우리는 여기에 **제안/검증 분리(독립 Verifier)와 이질 모델 배치**라는 기존 차별점을 그대로 얹을 수 있음.

---

## 5. 재구성된 프로젝트(안)

- **제목(가안)**: AIOps 이상 탐지·진단을 위한 멀티에이전트 시스템
- **범위**: 공개 벤치마크(예: LogHub 라벨 7종 또는 RCAEval) 위에서 **이상 탐지 → 근본원인 진단 → 검증된 리포트(L3)**.
- **아키텍처**: 기존 계층형 유지 — Supervisor + **Detector(이상 탐지)** + **Diagnosis(RCA)** + **Verifier(검증)**. (Optimizer는 제거 또는 선택)
- **차별점**: 독립 Verifier(오탐 억제) + 이질 모델 배치(로컬=단순, 프런티어=진단).
- **평가**: 표준 지표(precision/recall/F1/AUC) + (멀티) 궤적·협업 지표 + Verifier ablation(오탐률 감소).
- **비용**: 합성 불필요, 공개 데이터셋, 소형/로컬 모델 활용 → 대폭 절감.

---

## 6. FinOps 자산 재활용 체크
- 유지: 멀티에이전트 설계([09](../common/09_multiagent_architecture_deepdive.md)), L3·HITL, 제안/검증 분리 아이디어(→ 탐지/검증 분리), 이질 모델 배치, Verifier ablation.
- 폐기/보류: FOCUS 합성 시나리오, 비용 시뮬레이터, 비용 최적화 제안(Optimizer). (비용 색채를 남기려면 §3.4 CloudAnoBench 등으로 "비용/리소스 이상 탐지" 가능)

---

## 7. 결정 필요 사항 (교수님/본인 확인)
1. **이상의 종류**: (a) **운영 이상**(로그·메트릭·트레이스 — 벤치마크 가장 풍부) vs (b) **비용/리소스 이상**(CloudAnoBench 등 — "비용" 색채 유지, 벤치마크는 (a)보다 적음). → 교수님 의도가 "비용"을 남기는지 확인.
2. **데이터 종류 1개로 축소**: 로그만 / 메트릭만 / 멀티모달 중 택1(학부 범위상 **1종 집중** 권장, 예: 로그 이상 탐지 HDFS/BGL).
3. **RCA 포함 여부**: 탐지만 할지, 진단(RCA)까지 갈지. (RCAEval이 있으면 진단까지 자연스러움)
4. **멀티에이전트 유지 강도**: 4역할 유지 vs Detector+Verifier 2역할로 축소(비용·범위 더 절감).

---

## 8. 추천(초안)
- **(a) 운영 이상 + 로그/메트릭 1종 집중 + 탐지→RCA + Detector·Diagnosis·Verifier 3역할**이 균형점.
- 예: **RCAEval**(탐지+RCA 한 번에, 라벨·베이스라인 완비)을 Primary로, LogHub 1종을 보조로.
- 비용 색채를 남기고 싶으면 CloudAnoBench를 추가 arm으로.

## 참고문헌/링크
- LogHub [github](https://github.com/logpai/loghub) · [arXiv:2008.06448](https://arxiv.org/pdf/2008.06448)
- RCAEval [2412.17015](https://arxiv.org/pdf/2412.17015) · AnoMod [2601.22881](https://arxiv.org/pdf/2601.22881)
- CloudAnoBench [2508.01844](https://arxiv.org/pdf/2508.01844) · ClouDens [2607.18127](https://arxiv.org/pdf/2607.18127) · Cloud Anomaly [2411.09047](https://arxiv.org/pdf/2411.09047)
- AIOpsLab [2501.06706](https://arxiv.org/abs/2501.06706) · OpsAgent [2510.24145](https://arxiv.org/html/2510.24145v1)
- AIOps+LLM 서베이 [ACM 3746635](https://dl.acm.org/doi/10.1145/3746635) · [awesome-LLM-AIOps](https://github.com/Jun-jie-Huang/awesome-LLM-AIOps)
- 시나리오 지향 AIOps 벤치 [2407.14532](https://arxiv.org/html/2407.14532v1)
