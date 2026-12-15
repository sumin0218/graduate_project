# 역할 분리형 멀티에이전트 기반 장애 근본 원인 분석

**LLM 진단과 학습 기반 결함 유형 판별의 결합**

경희대학교 컴퓨터공학과 졸업 프로젝트 · 손수민 · 지도교수 허의남

마이크로서비스에서 장애가 나면 운영자는 **어느 서비스가 원인인지(원인 서비스)** 와 **어떤 종류의 결함인지(결함 유형)** 를 함께 알아야 조치를 정할 수 있다. 이 프로젝트의 시스템은 두 질문을 역할을 나눠 푼다.

- 원인 서비스와 장애 시각은 LLM 에이전트가 지표를 조회하며 찾는다.
- 결함 유형은 과거 장애로 학습한 랜덤 포레스트가 판별한다.
- 판별이 불확실한 사례에만 Supervisor의 판단과 다른 회사 LLM의 독립 검증을 더한다.
- 결과는 데스크톱 앱에서 근거와 함께 보여 주고, 운영자가 승인 · 반려한다.

## 심사 자료

| 자료 | 위치 |
|---|---|
| 최종보고서 (KCC 학술대회 양식, 10쪽) | [reports/최종보고서.pdf](reports/최종보고서.pdf) |
| 최종 발표 자료 (24장) | [presentation/final/최종발표.pdf](presentation/final/최종발표.pdf) |
| 사례별 결과표 (373건, 보고서 수치의 원자료) | [results/benchmark/cases.csv](results/benchmark/cases.csv) |
| 시스템 코드 | [src/rca_mas/](src/rca_mas/) |
| 데스크톱 앱 | [app/desktop.py](app/desktop.py) |

## 핵심 결과

공개 벤치마크 [RCAEval](https://github.com/phamquiluan/RCAEval) RE1의 장애 사례 373건(375건 중 데이터 결함 2건 제외)으로 평가했다. 아래 결과는 장애 주입 시각을 알려 주지 않은 조건이며, **동시 정답률**은 원인 서비스와 결함 유형을 모두 맞힌 비율이다.

| | 결과 | 대상 |
|---|---|---|
| **① 결함 유형 판별을 학습 모델에 맡긴 효과** | 동시 정답률 49.1% (LLM 단독) → 82.3% (+ 판별 모델) → **84.7%** (최종 구성) | 373건 |
| **② 어려운 사례의 추가 정정** | 독립 검증까지 간 사례에서 동시 정답률 32.9% → 44.7%, 오답 9건 정정 (정답을 오답으로 바꾼 사례 없음) | 76건 (전체의 20%) |
| **③ 고성능 LLM 구성 대비 비용** | Opus + 같은 판별 모델 대비 장애당 API 비용 약 1/3 ($0.033 대 $0.099). 동시 정답률은 82.2% 대 84.4%로, 차이는 통계적으로 유의하지 않음 | 같은 90건 |

<p align="center">
  <img src="reports/figures/final_blind_steps.png" height="250" alt="단계별 정답률: 원인 서비스, 결함 유형, 동시 정답">
  <img src="reports/figures/final_tradeoff.png" height="250" alt="처리 경로별 · 시스템별 동시 정답률">
</p>
<p align="center"><sub>왼쪽: 단계별 정답률 (373건, 선은 95% 신뢰구간). 오른쪽: 처리 경로별 · 시스템별 동시 정답률 (경로 아래는 사례 수 · 처리 시간 중앙값 · 장애당 API 비용)</sub></p>

## 시스템 구조

![제안 시스템의 구조](reports/figures/final_architecture.png)

| 역할 | 하는 일 | 모델 |
|---|---|---|
| 장애 감지 | 지표 이상 점수로 의심 시점을 찾고, 30초를 더 본 뒤 경보 여부를 정함 | 랜덤 포레스트 (학습한 선별 모델) |
| 진단 | 지표를 조회하며 원인 서비스 순위와 장애 시각을 추정 | Claude Haiku 5.5 (승급 시 Opus 5.5) |
| 결함 유형 판별 | 진단이 지목한 서비스의 지표로 5종(CPU · 메모리 · 디스크 · 지연 · 패킷 손실) 확률을 계산. 최종 결함 유형은 항상 이 모델의 답 | 랜덤 포레스트 |
| 규칙 관문 | 최고 결함 유형 확률 ≥ 0.9이고 Haiku 의문 표시가 없으면 추가 검증 없이 보고 | 없음 (규칙) |
| Supervisor | 관문을 통과하지 못한 사례에서 검증 요청 · 재진단 · Opus 승급 · 사람 확인 표시를 결정 | Claude Sonnet 5.5 |
| 독립 검증 | 다른 회사 모델이 진단한 원인 서비스를 지지하거나 기각 | OpenAI GPT-6.1 Sol |
| 보고 · 승인 | 근거를 보여 주고 운영자의 승인 · 반려를 기록 | 없음 (데스크톱 앱) |

373건 중 144건(39%)은 관문에서 바로 끝났고, 153건(41%)은 Supervisor가 검토한 뒤 끝냈으며, 76건(20%)만 독립 검증까지 갔다. 추가 비용과 시간은 이 76건에 집중된다.

## 데스크톱 앱

![장애 분석 화면](reports/figures/final_app_analysis.png)

장애 분석 화면: ① 최종 판정 ② 승인 · 반려 · 재분석 ③ 근거: 서비스별 이상 발생 순서 ④ 결함 유형 확률. 실시간 감시 화면은 [reports/figures/final_app_monitor.png](reports/figures/final_app_monitor.png)에 있다.

NiceGUI로 만든 Windows 데스크톱 앱이며, [scripts/build_desktop.py](scripts/build_desktop.py)로 실행 파일(exe)을 만든다. API 키는 실행 파일에 넣지 않고, 설정 창에서 입력하면 Windows 자격 증명 관리자에 저장한다.

## 실험 결과 요약

| 실험 | 결과 | 원자료 |
|---|---|---|
| 표준 조건 (주입 시각 공개) · 원인 서비스를 1순위로 맞힌 비율(AC@1) | 94.4% (BARO 71.6%, NSigma 63.3%, ε-Diagnosis 5.9%) · 결함 유형 정확도 94.4% | [standard.md](results/benchmark/standard.md) |
| 주입 시각 비공개 · 단계별 동시 정답률 | 49.1% → 82.3% → 84.7%, 장애당 API 비용 $0.029, 처리 시간 중앙값 27초 | [blind.md](results/benchmark/blind.md) |
| 고성능 LLM 구성과 비교 (같은 90건) | 최종 구성 82.2% · $0.033, Opus + 판별 모델 84.4% · $0.099. $0.033은 Supervisor 실행 기록에 관문 규칙을 적용해 재현한 평균 (보고서 6.4절) | [table.md](results/phase3/p3/table.md) |
| 장애 감지 (373개 스트림을 1초씩 재생) | 같은 탐지율 90%에서 시간당 오경보 4.0회 → 1.8회, 탐지 지연 20초 → 48초 | [detector.md](results/benchmark/detector.md) |
| 처음 보는 시스템 (RE1 안에서 한 시스템을 빼고 학습) | 결함 유형 정확도 74%, 그 시스템 장애 50건을 학습에 추가하면 89% | [new_system.md](results/classifier/new_system.md) |

**평가 범위.** RE1 한 벤치마크에서 평가했다. 진단은 주입 뒤 2.6~10분까지 관측한 데이터로 수행했으며, 경보 직후 데이터만으로 최종 진단까지 평가하지는 않았다. 운영자를 대상으로 한 평가도 하지 않았다. 자세한 한계는 최종보고서 7장에 있다.

## 저장소 구성

| 폴더 | 내용 |
|---|---|
| [src/rca_mas/](src/rca_mas/) | 시스템 본체: 감지(`detector.py`) · 진단(`single.py`, `blind.py`) · 판별(`classifier.py`) · Supervisor(`supervisor.py`) · 독립 검증(`verifier.py`) · 전체 흐름(`pipeline.py`) |
| [app/](app/) | 데스크톱 앱(`desktop.py`, `rca_view.py`)과 이전 웹 대시보드(`dashboard.py`) |
| [scripts/](scripts/) | 실험 실행 · 집계 · 그림 · 보고서 빌드 스크립트 |
| [results/](results/) | 실험 결과: 사례별 예측, 도구 호출 · 판단 기록, 요약표 ([benchmark/](results/benchmark/)에 최종 실험 1~3) |
| [design/](design/) | 역할별 입출력 설계와 프롬프트 |
| [reports/](reports/) | 기초조사서 · 중간보고서 · 최종보고서(원고 [최종보고서_원고.md](reports/최종보고서_원고.md)), 그림 |
| [presentation/](presentation/) | `final/` 최종 발표(이전판은 `final/이전판/`), `weekly/` 주차별 진행 발표, `대본/` 발표 대본, `builders/` 발표 생성 스크립트 |
| [research/](research/) | 선행 연구 정리 (`finops/`는 주제를 바꾸기 전 자료) |
| [docs/](docs/) | 주제 · 벤치마크 정의, 면담 기록 |

## 재현

Python 3.12 이상. API 키는 `.env`에 `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`로 넣는다([.env.example](.env.example) 참고, 저장소에는 키가 없음).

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

# 데스크톱 앱 (데이터 준비 뒤)
.venv/Scripts/python app/desktop.py                           # 데스크톱 창
.venv/Scripts/python app/desktop.py --browser                 # 브라우저로 열기
```

LLM 출력은 실행마다 조금씩 달라질 수 있다. 보고서 수치는 저장소에 있는 실행 기록(`results/pipeline/bench_gated_all/`, `results/benchmark/standard/`)에서 API 호출 없이 다시 계산할 수 있다.

## 데이터

L. Pham et al., "RCAEval: A Benchmark for Root Cause Analysis of Microservice Systems with Telemetry Data," WWW Companion, 2025. RE1의 세 시스템(Online Boutique · Sock Shop · Train Ticket)에 주입된 장애의 지표 데이터를 썼다. 데이터는 저장소에 넣지 않고 `scripts/download_re1.py`로 받는다.
