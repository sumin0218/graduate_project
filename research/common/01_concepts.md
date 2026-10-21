# 01. AI Agent 핵심 개념

## 1. LLM Agent란
LLM이 **관찰(Observe) → 추론(Reason) → 행동(Act, 도구 호출) → 관찰** 루프를 반복하며 목표를 달성하는 시스템.
"한 번 답하고 끝나는 챗봇"과의 차이는 **환경과 상호작용하며 여러 단계를 스스로 진행**한다는 점.

### 4대 구성요소
| 구성요소 | 역할 | 대표 기법 |
|---|---|---|
| **Planning** | 작업 분해, 순서 결정, 재계획 | Chain-of-Thought, Tree-of-Thoughts, Reflexion(자기반성) |
| **Memory** | 단기(컨텍스트 창) / 장기(외부 저장) | 벡터DB, 요약, 에피소드 메모리, 스킬 라이브러리(Voyager) |
| **Tool use** | 검색, 코드 실행, API, 브라우저, OS 조작 | Function calling, **MCP(Model Context Protocol)** – 2025년부터 사실상 표준 |
| **Action / Environment** | 실제 환경(레포, 브라우저, 터미널, 데스크톱)과 상호작용 | 샌드박스(Docker, E2B), ACI(Agent-Computer Interface) |

### Workflow vs Agent (Anthropic, "Building Effective Agents" 2024.12)
- **Workflow**: 코드가 정한 경로대로 LLM과 도구를 호출 (prompt chaining, routing, parallelization, orchestrator-workers, evaluator-optimizer)
- **Agent**: LLM이 스스로 경로와 도구 사용을 결정
- 실무 조언: **가능한 한 단순한 것부터**. 워크플로우로 해결되면 Agent를 쓰지 말 것

---

## 2. Single-Agent vs Multi-Agent

| | Single-Agent | Multi-Agent (MAS) |
|---|---|---|
| 구조 | 하나의 LLM 루프가 모든 역할 수행 | 역할이 다른 여러 Agent가 메시지로 협업 |
| 장점 | 단순, 디버깅 쉬움, 컨텍스트 일관성 | 역할 분리, 병렬 탐색, 상호 검증(debate), 전문화 |
| 단점 | 긴 작업에서 컨텍스트 오염 · 목표 이탈 | 통신 비용, 조율 실패, 책임 소재 불명확, 비용 증가(토큰 최대 15배) |
| 대표 | ReAct, SWE-agent, Claude Code, Deep Research | MetaGPT, ChatDev, AutoGen, CrewAI, LangGraph 그래프 |

### MAS의 대표 구조
- **Orchestrator–Worker**: 리더가 작업을 쪼개 워커에 분배, 결과 종합 (딥리서치 시스템)
- **Role-based pipeline**: PM → 설계자 → 개발자 → 테스터 (MetaGPT, ChatDev)
- **Debate / Reviewer**: 여러 Agent가 답을 내고 서로 비판 (Multi-Agent Debate)
- **Society simulation**: 자율 Agent들이 환경에서 상호작용 (Generative Agents)

### 핵심 인사이트 – MAST (2025, arXiv:2503.13657)
7개 MAS 프레임워크 × 200+ 작업을 분석한 결과:
- 멀티 에이전트의 벤치마크 향상은 단일 대비 **미미**
- 실패 원인 14가지 → 3범주: **(i) 명세 문제, (ii) Agent 간 misalignment, (iii) 검증 부재**
- 결론: **"멀티를 쓰려면 왜 쓰는지"가 명확해야 한다**

---

## 3. 단일 vs 멀티 선택 가이드

```
문제가 순차적이고 컨텍스트 공유가 중요한가?  → 단일 Agent + 좋은 harness
탐색 공간이 넓고 병렬로 쪼갤 수 있는가?      → orchestrator-worker MAS
상호 검증/교차 확인이 정확도에 결정적인가?   → debate / reviewer 패턴
역할별 도구 · 권한이 완전히 다른가?          → 역할 기반 MAS (통신 프로토콜을 명시적으로 설계)
그 외                                        → 먼저 단일로 만들고, 실패 분석 후 멀티로 확장
```

멀티를 택하면 설계 문서에 반드시 포함할 3가지:
1. **명세** – 각 Agent의 역할·입출력·종료 조건
2. **통신** – 무엇을, 어떤 형식으로, 누구에게 전달하는지
3. **검증** – 누가 최종 결과를 검증하고 실패 시 어떻게 복구하는지

---

## 4. 용어 정리
| 용어 | 뜻 |
|---|---|
| Harness | 모델을 감싸는 도구 인터페이스 · 컨텍스트 관리 · 제어 루프 전체. 같은 모델도 harness에 따라 성능이 크게 달라짐 |
| ACI | Agent-Computer Interface. SWE-agent가 제안한 개념 |
| pass^k | k번 연속 시도가 모두 성공할 확률. 신뢰성 지표 (τ-bench) |
| MCP | Model Context Protocol. 도구/데이터를 Agent에 연결하는 표준 |
| A2A | Agent-to-Agent 프로토콜. Agent 간 통신 표준 (Google) |
| Agentic RL | 다단계 환경 상호작용을 POMDP로 보고 RL로 Agent를 훈련하는 패러다임 |
| Computer-use / OS Agent | GUI(데스크톱 · 모바일)를 직접 조작하는 Agent |
