# 15. 구현 계획 — AIOps RCA 멀티에이전트

> 작성일: 2026-10-16 · 목적: planning → doing 전환. "말로 된 설계"를 **실행 가능한 단계·코드 구조**로.
> 1차 목표(진척 증거): **RCAEval RE1에서 단일 에이전트 베이스라인 AC@k 수치 확보.**

---

## 0. 전략 — 작게, 돌아가게, 늘려가게
1. **먼저 돌아가는 한 줄기**(단일 에이전트 → RE1 10사례 → AC@k 측정)를 만든 뒤,
2. 역할을 쪼개고(Detector/Diagnosis/Verifier),
3. Verifier를 붙여 ablation으로 효과를 보이고,
4. 범위(RE2)·모델배치로 확장.

> 원칙: **큰 텔레메트리를 컨텍스트에 붓지 않는다** → 에이전트가 **코드(pandas)로 질의**해 결과만 추론(RCA-Agent 방식).

---

## 1. 기술 스택
| 영역 | 선택 | 비고 |
|---|---|---|
| 언어 | Python 3.11 | RCAEval이 Python |
| 벤치마크 | **RCAEval** (`pip install RCAEval`) | RE1 먼저(390MB) |
| 오케스트레이션 | **LangGraph** (Supervisor 패턴) | 또는 직접 루프(의존성 최소화) |
| LLM | 프런티어 API(진단) + 로컬/소형(탐지·검증) | 이질 배치 |
| 데이터 처리 | pandas, numpy | 코드 질의 도구 |
| 추적/로깅 | LangSmith 또는 자체 JSON 로그 | 궤적·토큰·비용 기록 |

---

## 2. 레포 구조(제안)
```
rca-mas/
├─ data/                 # RCAEval 데이터(gitignore, 다운로드)
├─ src/
│  ├─ loaders.py         # RCAEval 사례 로드·정규화
│  ├─ tools.py           # 텔레메트리 코드질의 도구(pandas)
│  ├─ agents/
│  │   ├─ detector.py    # 이상 탐지
│  │   ├─ diagnosis.py   # 근본원인 순위 생성
│  │   ├─ verifier.py    # 근거 교차검증·재순위
│  │   └─ supervisor.py  # 라우팅·종료
│  ├─ graph.py           # LangGraph 조립
│  ├─ baseline.py        # 단일 에이전트(비교군)
│  └─ prompts/           # 역할별 프롬프트
├─ eval/
│  ├─ metrics.py         # AC@1, AC@3, Avg@5, 오탐률
│  ├─ run.py             # 전체 스윕 실행
│  └─ report.py          # 결과표·파레토
├─ configs/              # 모델배치·실험 arm
└─ results/              # 로그·점수(JSON/CSV)
```

---

## 3. 에이전트 인터페이스 (메시지 스키마)
구조화 JSON으로만 주고받아 "정보 은닉/무시" 실패 방지.
```jsonc
// Detector 출력
{ "anomalous_services": ["cartservice"], "window": ["t0","t1"], "signals": ["latency↑","error↑"] }
// Diagnosis 출력 (순위)
{ "ranked": [ {"service":"cartservice","metric":"cpu","score":0.8,"evidence":"..."},
              {"service":"redis","metric":"mem","score":0.5,"evidence":"..."} ] }
// Verifier 출력 (검증·재순위)
{ "verified": [ {"service":"cartservice","verdict":"support","reason":"CPU 급증 시점이 지연과 일치"} ],
  "rejected": [ {"service":"redis","reason":"근거 시점 불일치"} ],
  "final_ranked": ["cartservice","..."] }
```

---

## 4. 단계별 마일스톤 (주 단위)

### Phase 0 — 환경·데이터 (즉시, ~3일)
- [ ] RCAEval 설치, **RE1 다운로드**(390MB), 디스크 확보
- [ ] `loaders.py`: 1개 사례 로드 → 메트릭 DataFrame + 정답(root cause) 확인
- **산출**: "RE1 사례 1건을 코드로 읽고 정답을 출력" (스모크 테스트)

### Phase 1 — 단일 에이전트 베이스라인 ★1차 목표 (~1주)
- [ ] `tools.py`: 메트릭 질의 도구(상위 변화 서비스·상관 등)
- [ ] `baseline.py`: ReAct형 단일 에이전트 → ranked root cause 출력
- [ ] `eval/metrics.py` + `run.py`: **RE1 10~30사례**에서 AC@1/AC@3 측정
- **산출**: **첫 수치**("단일 에이전트 RE1 AC@1 = N%") ← 교수님께 보고할 진척

### Phase 2 — 멀티에이전트 (~1~2주)
- [ ] Detector/Diagnosis/Supervisor 분리, `graph.py`로 조립(LangGraph)
- [ ] 단일 대비 AC@k 비교
- **산출**: 단일 vs 멀티 비교표

### Phase 3 — Verifier + ablation ★핵심 기여 (~1주)
- [ ] `verifier.py`: 근거 교차검증·재순위, 다른 계열 모델
- [ ] **Verifier 유무 ablation** → 오탐률·AC@1 변화
- **산출**: "Verifier가 오탐 X%↓, AC@1 Y%↑"

### Phase 4 — 확장·비용 (여력)
- [ ] 이질 모델배치(전부-프런티어 vs 혼합) → 비용-정확도 파레토
- [ ] RE1 전체(375) 또는 RE2 일부
- **산출**: 파레토 1장 + 전체 스윕

---

## 5. 평가 프로토콜 (공정 비교)
- 지표: **AC@1, AC@3, Avg@5** + 오탐률 + 작업당 토큰·$·지연
- pass@k: k회 반복(예 3) 평균, **seed 고정**
- **같은 토큰 예산**에서 단일 vs 멀티 비교(멀티 유리하게 보이지 않도록)
- 재시도 상한·캐싱으로 비용 통제, 모든 실행 로그 저장(재현성)

## 6. 지금 할 수 있는 것 vs 필요한 것
| 할 수 있음(코드 작성) | 필요(사용자) |
|---|---|
| 레포 스캐폴드, 로더, 도구, 에이전트 스켈레톤, 평가 스크립트, 프롬프트 초안 | RCAEval 데이터 다운로드(38GB 여유), LLM **API 키** 또는 로컬 GPU |

> 코드 뼈대는 바로 만들 수 있고, **실제 수치는 API 키/데이터로 사용자가 실행**해야 나옵니다.

## 7. 리스크·대비
- 텔레메트리 대용량 → **RE1(메트릭만)부터 + 코드질의**
- 에이전트 RCA 난이도 → **좁은 결함유형(CPU/MEM)부터**
- 토큰 폭증 → 이질배치·캐싱·상한
- 일정 → Phase 1(베이스라인)까지가 최우선, 나머지는 여력대로

## 8. 다음 액션 (추천 순서)
1. **레포 스캐폴드 + 로더 + 단일 에이전트 베이스라인 코드** 생성(내가 작성 가능)
2. 사용자가 RE1 다운로드 + API 키로 **Phase 1 실행 → 첫 AC@k**
3. 그 수치를 중간보고서·미팅 자료에 반영
