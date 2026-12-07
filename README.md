# 역할 분리형 멀티에이전트 기반 장애 근본 원인 분석

마이크로서비스에서 장애가 나면 **어디서(원인 서비스)** · **무엇이(결함 유형)** 문제인지 찾아 근거와 함께 운영자에게 보여 주고, 운영자가 승인 · 반려하는 시스템이다.
경희대학교 컴퓨터공학과 졸업 프로젝트 (손수민, 지도교수 허의남).

- 최종보고서: [`reports/최종보고서.pdf`](reports/최종보고서.pdf) (원고 [`reports/최종보고서_원고.md`](reports/최종보고서_원고.md))
- 사례별 결과표: [`results/benchmark/cases.csv`](results/benchmark/cases.csv) (RE1 373건, 보고서 표 3~9의 원자료)

![전체 구조](reports/figures/final_architecture.png)

| 역할 | 하는 일 | 모델 |
|---|---|---|
| 장애 감지 | 지표 이상 점수 → 학습한 선별 모델이 경보 결정 | 랜덤 포레스트 |
| 진단 | 지표를 조회하며 원인 서비스 순위 · 장애 시각 추정 | Claude Haiku 5.5 (승급 시 Opus 5.5) |
| 결함 유형 판별 | 진단이 지목한 서비스의 지표로 5종(CPU · 메모리 · 디스크 · 지연 · 패킷 손실) 판별 | 랜덤 포레스트 + Haiku |
| 규칙 관문 | 판별 확률 ≥ 0.9이고 의문이 없으면 추가 검증 없이 보고 | 규칙 |
| Supervisor | 나머지 사례에서 검증 · 재진단 · 승급 · 사람 확인 표시 결정 | Claude Sonnet 5.5 |
| 독립 검증 | 다른 회사 모델이 진단을 지지 · 기각 | OpenAI GPT-6.1 Sol |
| 보고 · 승인 | 근거를 보여 주고 승인 · 반려를 기록 | 데스크톱 앱 (NiceGUI) |

## 핵심 결과 (RCAEval RE1, 데이터 결함 2건을 뺀 373건)

| 실험 | 결과 | 원자료 |
|---|---|---|
| 주입 시각 비공개 조건, 동시 정답률 (원인 서비스 + 결함 유형) | LLM 단독 49.1% → 판별 모델 결합 82.3% → 최종 구성 84.7%, API 비용 장애당 $0.029 | `results/benchmark/blind.md` |
| 같은 90건에서 Opus 단독과 비교 | 동시 정답률 82.2% 대 54.4%, API 비용 $0.031 대 $0.098 | `results/benchmark/blind.md` |
| 표준 조건 (주입 시각 공개), 원인 서비스 AC@1 | 0.944 (BARO 0.716, NSigma 0.633, ε-Diagnosis 0.059), 결함 유형 0.944 | `results/benchmark/standard.md` |
| 장애 감지 (학습 선별 모델) | 오경보 난 사례 16%, 시간당 오경보 1.8회, 탐지율 90% | `results/benchmark/detector.md` |
| 감지 → 진단 연결 근사 | 경보 335건 중 동시 정답 288건, 미탐지 포함 288/373 | `results/benchmark/end_to_end.md` |

## 폴더

| 폴더 | 내용 |
|---|---|
| `src/rca_mas/` | 시스템 본체: 감지(`detector.py`) · 진단(`single.py`, `blind.py`) · 판별(`classifier.py`) · Supervisor(`supervisor.py`) · 검증(`verifier.py`) · 전체 흐름(`pipeline.py`) |
| `app/` | 데스크톱 앱 · 대시보드 |
| `scripts/` | 실험 · 집계 · 그림 · 보고서 빌드 스크립트 |
| `results/` | 실험 결과 (사례별 예측, 도구 호출 · 판단 기록, 요약) |
| `reports/` | 기초조사서 · 중간보고서 · 최종보고서, 그림 |
| `research/`, `design/` | 선행 연구 정리, 설계 문서 |

## 재현

Python 3.12 이상. API 키는 `.env`에 `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`로 넣는다 (저장소에는 없음).

```bash
python -m venv .venv
.venv/Scripts/python -m pip install -r requirements.txt --extra-index-url https://download.pytorch.org/whl/cpu

# 데이터: RCAEval RE1을 받고, 정답을 분리한 과제 폴더(agent_tasks/)를 만든다
.venv/Scripts/python scripts/download_re1.py
.venv/Scripts/python scripts/export_tasks.py --datasets re1-ob re1-ss re1-tt

# 5겹 분할 (results/benchmark/folds.json)
.venv/Scripts/python scripts/make_folds.py

# 실험 (끝난 사례는 건너뛰므로 중간에 멈춰도 이어서 돌릴 수 있다)
.venv/Scripts/python scripts/run_baselines.py --methods baro nsigma e_diagnosis --datasets re1-ob re1-ss re1-tt  # 비교 기법, 비용 0
.venv/Scripts/python scripts/run_standard.py --workers 4      # 실험 1 표준 조건, 약 $1.2
.venv/Scripts/python scripts/bench_blind.py --workers 4       # 실험 2 주입 시각 비공개 조건, 약 $11
.venv/Scripts/python scripts/bench_detector.py                # 실험 3 감지, 비용 0

# 집계 · 그림 · 보고서 (API 비용 0)
.venv/Scripts/python scripts/end_to_end.py
.venv/Scripts/python scripts/case_table.py
.venv/Scripts/python scripts/draw_final_figures.py
.venv/Scripts/python scripts/build_final_report.py           # Word가 있으면 PDF까지
```

LLM 출력은 실행마다 조금씩 달라질 수 있다. 보고서 수치는 저장소에 있는 실행 기록(`results/pipeline/bench_gated_all/`, `results/benchmark/standard/`)에서 다시 계산할 수 있다.
