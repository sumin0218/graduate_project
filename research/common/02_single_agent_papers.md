# 02. 단일 Agent 필독 논문

읽는 순서 = 표 순서. ★는 반드시 읽을 것.

| 연도 | 논문 | 한 줄 요약 | 왜 중요한가 |
|---|---|---|---|
| 2022 | ★ **ReAct** (Yao et al.) [arXiv:2210.03629](https://arxiv.org/abs/2210.03629) | Reasoning + Acting을 번갈아 수행 | 거의 모든 Agent 루프의 원형 |
| 2023 | ★ **Toolformer** (Schick et al.) [arXiv:2302.04761](https://arxiv.org/abs/2302.04761) | LLM이 스스로 API 호출 위치를 학습 | Tool use의 출발점 |
| 2023 | ★ **Reflexion** (Shinn et al.) [arXiv:2303.11366](https://arxiv.org/abs/2303.11366) | 실패를 언어로 반성해 다음 시도에 반영 | 가중치 업데이트 없는 자기개선 |
| 2023 | **Tree of Thoughts** (Yao et al.) [arXiv:2305.10601](https://arxiv.org/abs/2305.10601) | 추론을 트리 탐색으로 확장 | Planning의 탐색 관점 |
| 2023 | **Voyager** (Wang et al.) [arXiv:2305.16291](https://arxiv.org/abs/2305.16291) | Minecraft에서 스킬 라이브러리를 스스로 축적 | 평생학습형 Agent, 스킬 메모리 |
| 2023 | **AgentBench** (Liu et al.) [arXiv:2308.03688](https://arxiv.org/abs/2308.03688) | 8개 환경에서 Agent 능력 평가 | Agent 평가의 기준점 |
| 2023 | **WebArena** (Zhou et al.) [arXiv:2307.13854](https://arxiv.org/abs/2307.13854) | 현실적 웹 환경 벤치마크 | 웹 Agent 연구의 표준 |
| 2023 | **GAIA** (Mialon et al.) [arXiv:2311.12983](https://arxiv.org/abs/2311.12983) | 인간에겐 쉽지만 AI엔 어려운 일반 보조 과제 | 인간 대비 격차 측정 |
| 2024 | ★ **SWE-agent** (Yang et al.) [arXiv:2405.15793](https://arxiv.org/abs/2405.15793) | Agent-Computer Interface(ACI) 설계가 성능을 좌우 | "Harness 설계"라는 관점을 연 논문 |
| 2024 | **OSWorld** (Xie et al.) [arXiv:2404.07972](https://arxiv.org/abs/2404.07972) | 실제 OS 데스크톱 조작 벤치마크 | Computer-use Agent의 기준 |
| 2024 | ★ **τ-bench** (Yao et al., Sierra) [arXiv:2406.12045](https://arxiv.org/abs/2406.12045) | 사용자 · 정책 · 도구가 있는 고객지원 시뮬레이션 | 실무형 Agent 신뢰성 평가(pass^k) |
| 2025 | ★ **The Landscape of Agentic RL for LLMs** [arXiv:2509.02547](https://arxiv.org/abs/2509.02547) | LLM을 POMDP 속 의사결정자로 재정의, planning/tool/memory/reasoning 축으로 분류 | 2025~26 최대 흐름인 **Agentic RL** 서베이 |
| 2025 | **OS Agents 서베이** [arXiv:2508.04482](https://arxiv.org/pdf/2508.04482) | MLLM 기반 컴퓨터/모바일 조작 Agent 총정리 | Computer-use 분야 지도 |
| 2026 | ★ **From QA to Task Completion: Agent System & Harness Design 서베이** [arXiv:2606.20683](https://arxiv.org/pdf/2606.20683) | 모델이 아니라 **Harness(도구 · 컨텍스트 · 제어 구조)** 설계가 핵심 | 프로젝트 설계 시 바로 참고 |
| 2026 | **SENTINEL** [arXiv:2606.12908](https://arxiv.org/pdf/2606.12908) | 실패 사례 기반 RL로 도구 사용 Agent 훈련 | Agentic RL의 최신 구체 사례 |

## 보조 논문
| 주제 | 논문 |
|---|---|
| 추론 기초 | Chain-of-Thought (2201.11903), Self-Consistency (2203.11171) |
| 검색 결합 | Self-RAG (2310.11511) |
| 웹 Agent | Mind2Web (2306.06070) |
| 도구 데이터셋 | ToolBench (2307.16789) |
| 코딩 Agent 플랫폼 | OpenHands (2407.16741) |
| 도구 사용 RL | ToolRL, ReTool, VerlTool (2509.01055), ToolBrain (2510.00023) |
| 실패 분석 | Aegis – Agent-환경 실패 분류 (2508.19504), GraphTracer (2510.10581) |

## 읽을 때 체크할 것
- 이 논문의 Agent 루프는 어떤 형태인가 (ReAct 변형? 계획-실행 분리?)
- 메모리를 어떻게 다루는가
- 평가 지표는 무엇이고 베이스라인 대비 얼마나 올랐는가
- 한계(limitations) 절에서 언급한 미해결 문제 → 주제 후보
