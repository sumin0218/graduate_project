# 13. 선행 연구 딥리서치 — AIOps 마이크로서비스 RCA 멀티에이전트

> 작성일: 2026-10-02 · 주제([12](12_project_aiops_rca_multiagent.md))의 근거 논문 정리
> 갱신: 2026-12-06 · [9절](#9-같은-벤치마크rcaeval-re1-결과-비교-2026-12-06-조사) RE1 결과 비교 추가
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
| **반론(대응 필요)**: 단순한 단일 에이전트가 손으로 설계한 멀티에이전트보다 낫다 | Free to Look(2610.35767), OpsHarness — [9절](#9-같은-벤치마크rcaeval-re1-결과-비교-2026-12-06-조사) |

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

---

## 9. 같은 벤치마크(RCAEval RE1) 결과 비교 (2026-12-06 조사)

질문: "동일 벤치마크로 결과를 낸 다른 프로젝트·서비스가 있나?"
요약: **RE1 전체 375건에서 LLM 결과를 낸 연구는 2편**이고 둘 다 단일 에이전트(또는 단일 호출)다. **멀티에이전트로 RE1 전체를 평가한 연구는 못 찾았고**, 상용 서비스(Datadog · Dynatrace 등)가 RCAEval 수치를 공개한 사례도 검색되지 않았다. 재정렬 연구(NeurIPS 2026 채택)를 빼면 모두 2026년 arXiv 사전 공개본(심사 전)이다.
수치는 원문 PDF 표로 확인했고, 실험 1 결과표에 "논문 보고치"로 따로 붙였다 → `results/benchmark/published.json`, `results/benchmark/standard.md`.

### 9.1 RE1 375건에서 직접 비교 가능한 결과

| 출처 | 방식 · 모델 | AC@1 | AC@3 | Avg@5 | 장애 유형 | 장애당 비용 | 장애 시각 |
|---|---|---|---|---|---|---|---|
| ★ 도구 설계 연구 [2610.05009](https://arxiv.org/abs/2610.05009) (Nankai · Huawei · Tsinghua, 2026-10) | 단일 ReAct 에이전트, Qwen3.7-Plus, Python 도구만(L0) | 0.854 | 0.936 | 0.927 | 0.414 | $0.019 | 명시 없음 |
| 〃 | 분석 도구 위임(L3) | 0.828 | 0.962 | 0.937 | 0.456 | $0.008 | 명시 없음 |
| 〃 | 도구 전부(L1+L2+L3), 장애 유형 최고 | 0.780 | 0.948 | 0.921 | 0.490 | $0.030 | 명시 없음 |
| ★ 재정렬 연구 [2609.36686](https://arxiv.org/abs/2609.36686) (RCAEval 저자 공저, NeurIPS 2026 E&D 채택) | 통계 후보 15개 → LLM 1회 재정렬, gpt-oss-120b, 3회 평균, 도메인 문서 포함 | 0.839 | 0.940 | 0.920 | 채점 안 함 | - | 공개(주입 앞뒤 6분) |
| 〃 BARO | 통계 | 0.733 | 0.928 | 0.895 | - | 0 | 공개 |
| 우리 BARO (373건) | 통계 | 0.716 | 0.909 | 0.879 | - | 0 | 공개 |
| 우리 NSigma (373건) | 통계 | 0.633 | 0.869 | 0.827 | - | 0 | 공개 |

- 시스템별 값(OB / SS / TT)은 `published.json`에 있다. 두 연구 모두 TT가 가장 어렵다(도구 설계 L0 AC@1 0.789, 재정렬 0.685).
- **우리 실행 환경 검증**: 우리 BARO AC@1 OB 0.728 / SS 0.848 / TT 0.560은 재정렬 연구의 BARO(0.784 / 0.856 / 0.560), 공개 저장소 ChronoTrace(0.73 / 0.83 / 0.59)와 비슷하다. OB에서만 5%p 정도 차이.
- 재정렬 연구의 ε-Diagnosis는 OB 0.072 / SS 0.232 / TT 0.008, 우리 실행(2026-12-07)은 0.032 / 0.144 / 0.000(373건 0.059)으로 둘 다 매우 낮다. 그 논문도 ε-Diagnosis는 시드 고정이 안 돼 실행마다 다르다고 적었다.

### 9.2 RCAEval 일부 또는 다른 데이터 (수치 직접 비교 불가, 논지 참고)

| 출처 | 데이터 | 핵심 |
|---|---|---|
| ★ Free to Look [2610.35767](https://arxiv.org/abs/2610.35767) (2026-10) | 8개 출처 혼합 90건(RCAEval 27건), PR@1 | **단순 단일 에이전트가 기존 멀티에이전트를 이긴다.** Haiku 5.5 기준 SQL 에이전트 71.1% vs FoA 46.7 · RCAgent 43.3 · RCA-Agent 34.4 · mABC 20.0. 통계 NSigma 38.9, BARO 22.2. 장애 유형은 채점 안 함 |
| OpsHarness [2608.25661](https://arxiv.org/abs/2608.25661) (2026-08) | OpenRCA + RCAEval 270건(부분집합 명시 없음, 시간순 마지막 20%만 시험 → 시스템당 18건) | 단일 범용 에이전트 + 자기 개선. A@1은 (구성요소 · 장애 유형 · 시작 시각) 전체 일치. 4개 모델 평균 59%. mABC · RCA-Agent는 RCAEval에서 0~17% |
| GALA [2508.12472](https://arxiv.org/abs/2508.12472) (2025-08, Toronto) | RE2-OB 90건만 | 멀티에이전트(재정렬 · 심층 분석 · 대응). AC@1 42.2 vs BARO 14.4. 장애 유형 채점 안 함 |
| STAR [2605.15581](https://arxiv.org/abs/2605.15581) | AIOps 챌린지 데이터 + 사내 데이터 (RCAEval 아님) | mABC · RCAgent에 단계별 감사 · 수리 층을 붙여 Acc@1 +19~25%p(GPT-5 기준). 장애 유형 F1 채점 |
| Beyond Fault Localization [2608.21310](https://arxiv.org/abs/2608.21310) | RCABench · AIOps 2025 · RCA100 (RCAEval 아님) | 궤적 분석. DiagGuard로 Acc@1 +3.5~35.1%p |

### 9.3 우리 보고서에 쓸 점

1. **장애 유형이 가장 분명한 차별점.** RE1 전체에서 장애 유형을 채점한 연구는 도구 설계 연구뿐이고 최고 0.490. 그 논문도 "LLM은 가장 두드러진 증상(CPU · 지연)을 장애로 부른다", 디스크 장애는 L3에서도 4.0%만 맞힌다고 적었다. 우리 eval90에서도 LLM이 혼자 말한 장애 유형은 Haiku 0.522 · Opus 0.589에 그쳤고, 분류 모델을 붙인 시스템은 0.856(p3_full 3회 동일)이다. 단, 그쪽은 장애 시각 공개 여부가 적혀 있지 않고 우리는 숨긴 조건이라 완전히 같은 조건은 아니다.
2. **멀티에이전트 회의론에 답해야 한다.** Free to Look · OpsHarness는 손으로 설계한 멀티에이전트가 단순한 단일 에이전트보다 못하다고 보고한다. 우리는 같은 실행 안에서 "LLM 단독 vs 최종 시스템"을 비교하고(실험 2, `scripts/bench_blind.py`), 역할을 늘리는 대신 확실한 사례는 규칙 관문에서 끝내 비용을 줄인다는 점을 근거로 제시한다.
3. **RE1의 지름길(한계로 명시).** 그래프 구조 연구 [2609.27069](https://arxiv.org/abs/2609.27069): RE1은 시스템마다 장애를 넣은 서비스가 5개뿐이라, 데이터를 보지 않고 과거 정답 서비스 이름만 기억해도 Avg@5 0.488(무작위 0.137), 상위 5개 적중 99.7%. 다른 시스템으로 옮기면 0.192로 무너진다. RE1의 높은 점수에는 벤치마크 특성이 섞여 있다.
4. **비교 구도.** 찾은 범위에서 장애 시각을 숨기고 장애 유형까지 채점한 RE1 전체 결과는 없다. 기존 연구와는 실험 1(표준 조건)로 나란히 놓고, 실험 2(시각 숨김)는 우리 고유 조건으로 제시한다.

참고: 3절의 GALA 링크(2608.08968)와 9절의 GALA(2508.12472)가 같은 논문인지는 확인하지 못했다. 4절 OpsHarness의 "Top-1 59%"는 OpenRCA + RCAEval, 4개 모델 평균이며 장애 유형 · 시작 시각까지 맞혀야 하는 기준이다.
