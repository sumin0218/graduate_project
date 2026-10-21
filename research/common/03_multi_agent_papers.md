# 03. Multi-Agent 필독 논문

읽는 순서 = 표 순서. ★는 반드시 읽을 것.

| 연도 | 논문 | 한 줄 요약 | 왜 중요한가 |
|---|---|---|---|
| 2023 | ★ **CAMEL** (Li et al.) [arXiv:2303.17760](https://arxiv.org/abs/2303.17760) | 역할극(role-playing)으로 두 Agent가 협업 | LLM MAS의 시초 |
| 2023 | ★ **Generative Agents** (Park et al.) [arXiv:2304.03442](https://arxiv.org/abs/2304.03442) | 25명의 Agent가 마을에서 생활, 기억 · 반성 · 계획 구조 | 사회 시뮬레이션 · 메모리 아키텍처의 교과서 |
| 2023 | **Multi-Agent Debate** (Du et al.) [arXiv:2305.14325](https://arxiv.org/abs/2305.14325) | 여러 LLM이 토론해 사실성 · 추론 향상 | 상호검증 패러다임 |
| 2023 | ★ **MetaGPT** (Hong et al.) [arXiv:2308.00352](https://arxiv.org/abs/2308.00352) | SOP(표준운영절차)를 프롬프트화한 소프트웨어 회사 | 구조화된 출력 + 역할 파이프라인 |
| 2023 | **ChatDev** (Qian et al.) [arXiv:2307.07924](https://arxiv.org/abs/2307.07924) | 대화 기반 가상 SW 개발사 | 통신 체인 설계 |
| 2023 | ★ **AutoGen** (Wu et al., Microsoft) [arXiv:2308.08155](https://arxiv.org/abs/2308.08155) | 대화 가능한 Agent를 조합하는 프레임워크 | 실무 프레임워크의 원형 |
| 2023 | **AgentVerse** [arXiv:2308.10848](https://arxiv.org/abs/2308.10848) | 동적 팀 구성과 emergent behavior 관찰 | 팀 편성 자동화 |
| 2024 | **Mixture-of-Agents** [arXiv:2406.04692](https://arxiv.org/abs/2406.04692) | 여러 LLM 출력을 층층이 집계 | 앙상블 관점의 MAS |
| 2025 | **Multi-Agent Collaboration Mechanisms 서베이** [arXiv:2501.06322](https://arxiv.org/pdf/2501.06322) | 협업을 actor · type · structure · strategy · protocol 축으로 분류 | MAS 설계 공간 지도 |
| 2025 | ★ **Beyond Self-Talk: 통신 중심 MAS 서베이** [arXiv:2502.14321](https://arxiv.org/pdf/2502.14321) | 시스템 수준(아키텍처 · 목표 · 구조)과 내부 수준(메시지 · 통신 객체) 통신 분류 | "무엇을 어떻게 주고받나"에 집중 |
| 2025 | ★★ **Why Do Multi-Agent LLM Systems Fail? (MAST)** [arXiv:2503.13657](https://arxiv.org/abs/2503.13657) | 14개 실패 모드 + MAST-Data 데이터셋 | **가장 중요**. 멀티가 왜 안 되는지 실증 |
| 2025 | **Aime: Fully-Autonomous MAS** [arXiv:2507.11988](https://arxiv.org/pdf/2507.11988) | 정적 plan-and-execute 한계를 동적 플래너 · Actor 팩토리로 극복 | 동적 역할 생성 |
| 2025 | **Risk Analysis for Governed MAS** [arXiv:2508.05687](https://arxiv.org/pdf/2508.05687) | 거버넌스 관점의 MAS 위험 분석 기법 | 안전 · 감사 주제의 출발점 |
| 2025 | **Designing LLM MAS for SE Tasks** [arXiv:2511.08475](https://arxiv.org/pdf/2511.08475) | SE 과제별 품질속성 · 디자인패턴 · 근거 정리 | SE 분야 MAS 설계 패턴집 |
| 2026 | **AOrchestra** [arXiv:2602.03786](https://arxiv.org/pdf/2602.03786) | 서브 Agent 생성을 자동화하는 오케스트레이션 | 2026 오케스트레이션 흐름 |
| 2026 | **The Six Sigma Agent** [arXiv:2601.22290](https://arxiv.org/pdf/2601.22290) | 합의 기반 분해 실행으로 엔터프라이즈급 신뢰성 | 신뢰성 공학 관점 |

## MAST 14개 실패 모드 (요약)
| 범주 | 실패 예시 |
|---|---|
| **명세 · 시스템 설계** | 작업 명세 위반, 역할 명세 위반, 단계 반복, 대화 이력 손실, 종료 조건 인식 실패 |
| **Agent 간 misalignment** | 대화 리셋, 명확화 요청 실패, 작업 이탈, 정보 은닉, 다른 Agent 입력 무시, 추론-행동 불일치 |
| **작업 검증 · 종료** | 조기 종료, 검증 없음/불완전, 잘못된 검증 |

→ 후보 주제 1(실패 자동 진단 · 개입 Agent)의 직접적 근거. MAST-Data 데이터셋 공개됨.

## 보조 자료
- Anthropic, "Building Effective Agents" (2024.12) – 워크플로우 5패턴 vs Agent 구분
- Anthropic, "How we built our multi-agent research system" (2025.6) – orchestrator-worker 실전 교훈, 멀티가 단일 대비 90%+ 향상하지만 토큰 15배
- Google **A2A** 프로토콜, Anthropic **MCP** – Agent 간 / Agent-도구 통신 표준
- Failure Modes in LLM Systems: System-Level Taxonomy [arXiv:2511.19933](https://arxiv.org/pdf/2511.19933)

## 읽을 때 체크할 것
- Agent 간 통신 형식이 자유 텍스트인가, 구조화(JSON/스키마)인가
- 누가 최종 결과를 검증하는가
- 단일 Agent 베이스라인과 **공정하게** 비교했는가 (같은 토큰 예산?)
- 실패 사례 분석이 있는가
