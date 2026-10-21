# 07. 주제 추천 10선 – 클라우드 · DevOps · 보안 (백엔드 개발자용)

> 작성일: 2026-09-13
> 대상: 클라우드 · DevOps · 보안에 관심 있는 백엔드 개발자
> 선정 기준: (1) 백엔드/인프라 역량을 살릴 것 (2) 정량 평가 가능한 벤치마크/데이터셋 존재 (3) 2025~2026 최신 gap (4) 한 학기 내 데모+실험표 가능

---

## 0. 동향 요약 (왜 지금 이 분야인가)

| 축 | 2026 현황 | 시사점 |
|---|---|---|
| **AI SRE / AIOps** | AWS DevOps Agent · Azure SRE Agent가 2026.3 GA. 알려진 K8s 장애에 한해 "AI-보조 → AI-자율"로 전환, MTTR 최대 70% 단축 | 제품은 나왔지만 **학술 벤치마크 성적은 처참** → 연구 여지 큼 |
| **벤치마크 성적** | ITBench: SOTA 모델이 SRE 13.8%, CISO(보안 컴플라이언스) 25.2%, **FinOps 0%** 해결. AIOpsLab 48문제 | "아직 안 되는" 것이 수치로 증명됨 = 개선 주제로 최적 |
| **Agent 보안** | MCP 서버 100개 감사에서 71%가 F등급, RCE급 CVE 다수(CVE-2025-68143 등), 공개 MCP 서버 8000+ 중 492개가 인증·암호화 전무 | 백엔드/보안 지식이 그대로 무기가 되는 신생 영역 |
| **Agent 신원/권한** | 기업 중 23%만 agent identity 전략 보유, 18%만 IAM이 agent를 감당한다고 확신. OWASP Top 10 for Agentic Apps(2026) 등장 | IAM·최소권한·정책엔진(OPA) 경험이 곧 차별점 |
| **공격형 Agent** | Agents4Pentest 서베이 81편 분석, PentestAgent·Strix·Pentagi 등 오픈소스 다수 | 방어(SOC 자동 트리아지)는 상대적으로 덜 성숙 |

핵심: **제품은 앞서가는데 신뢰성·안전·평가가 뒤처져 있다.** 백엔드 개발자가 붙기 좋은 지점은 대부분 "Agent를 안전하게 실행/평가/제어하는 인프라" 쪽이다.

---

## 1. 주제 10선

각 주제: 문제 → 무엇을 만들까 → 기존 대비 새로움(gap) → 평가 → 백엔드 활용 포인트 → 난이도 → 단일/멀티.

### ① K8s 장애 자동 진단·완화 SRE Agent (GitOps 안전장치 포함)
- **문제**: AIOpsLab/ITBench에서 SRE 시나리오 해결률이 13.8%에 불과. 특히 "안전하게" 고치는 게 어려움.
- **만들 것**: 장애 주입된 마이크로서비스에서 탐지→진단→완화까지 수행하되, **직접 클러스터 쓰기가 아니라 GitOps PR + OPA admission 정책**을 통해서만 변경(reviewable·reversible).
- **gap**: 최근 연구는 "안전 상한(safety ceiling)과 역량이 병목이지 토큰 비용이 아니다"라고 지적. 안전 제약 하에서의 해결률 개선은 열려 있음.
- **평가**: AIOpsLab(48문제)/ITBench SRE 시나리오 해결률, MTTR, "위험한 행동" 발생 수.
- **백엔드 포인트**: K8s, Helm/ArgoCD, Prometheus/OTel, GitOps.
- 난이도 中상 · **단일 Agent + 정책 게이트** (필요 시 진단/실행 분리 멀티).

### ② FinOps Agent – 클라우드 비용 이상탐지·최적화 (0% 벽 깨기)
- **문제**: ITBench에서 **FinOps 시나리오 해결률 0%**. 가장 명확한 open problem.
- **만들 것**: Terraform plan + Infracost + 청구 데이터로 비용 급증 원인을 진단하고, 최적화 IaC 변경을 PR로 제안하는 Agent.
- **gap**: IaC 생성/수리는 연구가 있지만(TerraRepair), **비용 근거 기반 최적화 Agent**는 벤치마크상 미해결.
- **평가**: ITBench FinOps 시나리오, 제안 적용 시 월 비용 절감액 vs 성능 저하.
- **백엔드 포인트**: Terraform, 클라우드 pricing API, 태깅/비용 귀속.
- 난이도 中 · 단일.

### ③ SOC 경보 자동 트리아지 · 분류 Multi-Agent
- **문제**: SOC는 경보 폭주로 alert fatigue. 공격형(pentest) Agent는 성숙했지만 **방어형 트리아지**는 덜 성숙.
- **만들 것**: 수집→상관분석→우선순위→에스컬레이션을 역할 분리한 협업 Agent(CORTEX 계열 확장). 최종 판단은 사람 게이트.
- **gap**: 고위험 경보 트리아지에서 멀티 Agent 협업의 신뢰성·오탐률 연구가 초기 단계.
- **평가**: 공개 경보 데이터셋/시뮬레이션에서 정밀도·재현율, 오탐 감소, MTTR.
- **백엔드 포인트**: SIEM/로그 파이프라인, 스트림 처리, 룰 엔진.
- 난이도 中 · **멀티(트리아지 팀 + 검증자)**.

### ④ MCP 서버 보안 정적/동적 감사 Agent
- **문제**: MCP 서버 100개 감사 71% F등급, 인증·암호화 없는 서버 다수, "hallucination-based vulnerability(HBV)" 신종 취약점.
- **만들 것**: MCP 서버 매니페스트/도구 스키마를 정적 분석 + 실제 호출로 동적 fuzzing 하여 과다권한·미검증 파라미터·SSRF·RCE 소지를 리포트하는 Agent.
- **gap**: 스캐너 초기 사례는 있으나(agentsid-scanner) HBV·과다권한 자동 탐지는 신생.
- **평가**: 알려진 취약 MCP 서버(공개 CVE 세트) 탐지율, 오탐률.
- **백엔드 포인트**: API 스키마 검증, fuzzing, 정적분석, CVE 분석.
- 난이도 中상 · 단일 감사자(+검증 Agent).

### ⑤ Agent용 최소권한 게이트웨이 (OPA 기반 tool-call 인가)
- **문제**: OWASP Agentic Top 10(2026)에서 Goal Hijacking이 1위. Agent가 속아도 시스템에 도달 못 하게 막아야 함.
- **만들 것**: 모든 tool 호출을 가로채 **작업 컨텍스트 기반 동적 최소권한**을 OPA/Rego로 결정하는 게이트웨이. 세션마다 능력(capability) 스코프를 좁힘(AgentWarden/AGENTSAFE 아이디어의 실전 구현·평가).
- **gap**: 개념·프레임워크는 나왔지만 **오버헤드 vs 차단율의 정량 트레이드오프** 측정 연구가 부족.
- **평가**: 공격 시나리오 차단율, 정상 작업 방해율(false block), 지연 오버헤드.
- **백엔드 포인트**: API 게이트웨이, 인가/RBAC/ABAC, OPA, 미들웨어.
- 난이도 中 · 단일(정책 계층).

### ⑥ IaC 취약점·미스컨피그 자동 수리 Agent (TerraRepair 확장)
- **문제**: 클라우드 사고의 큰 비중이 IaC 미스컨피그(공개 S3, 과다 IAM, 열린 SG).
- **만들 것**: tfsec/Checkov/OPA로 스캔 → 원인 진단 → 최소 변경 패치 PR 생성 → 재스캔 검증하는 폐루프 Agent.
- **gap**: TerraRepair가 기반을 열었으나 **보안 미스컨피그 특화 + 검증 폐루프**는 확장 여지.
- **평가**: 미스컨피그 데이터셋에서 수리 성공률, 회귀(다른 규칙 위반) 발생률.
- **백엔드 포인트**: Terraform/CloudFormation, 정책 스캐너, PR 자동화.
- 난이도 中 · 단일.

### ⑦ 한국어/국내 클라우드·DevOps Agent 벤치마크 구축
- **문제**: ITBench/AIOpsLab은 영어·글로벌 스택 중심. 국내 공공 API·한국어 런북·국내 클라우드(NCP 등) 환경 평가가 없음.
- **만들 것**: 한국어 인시던트 런북·로그·국내 서비스 기반 τ-bench/ITBench 스타일 시나리오 세트 + 채점 하네스.
- **gap**: 비영어 Agent 평가 공백이 여러 서베이에서 명시됨. **벤치마크 자체가 기여**.
- **평가**: 여러 모델 pass^k, 영어 벤치마크 대비 성능 격차 리포트.
- **백엔드 포인트**: 시나리오 설계, 재현 가능한 환경(Docker/K8s), 채점 자동화.
- 난이도 中 · 단일(하네스가 산출물).

### ⑧ 비용-신뢰성 인지형 AIOps 오케스트레이터 (단일↔멀티 동적 전환)
- **문제**: 멀티 Agent는 토큰 최대 15배인데, 최근 K8s 연구는 "비용이 아니라 역량·안전이 병목"이라 함 → **언제 멀티/큰 모델을 쓸지**가 실전 이슈.
- **만들 것**: 인시던트 난이도·위험도를 추정해 단일/멀티/모델 크기를 실시간 라우팅하는 메타 컨트롤러.
- **gap**: 동적 라우팅을 AIOps 시나리오에서 비용-정확도 파레토로 평가한 연구가 드묾.
- **평가**: AIOpsLab에서 비용 대비 해결률 파레토 곡선 vs 고정 정책.
- **백엔드 포인트**: 오케스트레이션, 큐/워크플로우 엔진, 관측성.
- 난이도 中상 · 메타(단일↔멀티 제어).

### ⑨ 배포 파이프라인 자율 복구 Agent (CI/CD self-healing + 안전 롤백)
- **문제**: CI/CD 실패(플레이키 테스트, 빌드 깨짐, 배포 헬스체크 실패)가 반복 노동.
- **만들 것**: 파이프라인 실패 로그를 분석해 원인 분류 → 재시도/패치/롤백을 정책 내에서 자동 수행하고, "agentic token explosion"을 막는 비용 상한을 둔 Agent.
- **gap**: SWE-agent류는 코드 수정 중심, **배포 파이프라인 런타임 실패의 안전한 자동 복구**는 상대적으로 미개척.
- **평가**: 실패 재현 세트에서 자동 복구율, 잘못된 복구(회귀)율, 토큰 예산 준수.
- **백엔드 포인트**: GitHub Actions/GitLab CI, 컨테이너 빌드, 롤백 전략.
- 난이도 中 · 단일(+검증 게이트).

### ⑩ 공급망·의존성 취약점 대응 Agent (SBOM → 패치 PR → 검증)
- **문제**: 의존성 CVE 폭증, 수동 업그레이드는 파괴적 변경 위험.
- **만들 것**: SBOM/의존성 그래프에서 취약 패키지 식별 → 영향 분석 → 안전한 버전으로 업그레이드 PR → 테스트로 회귀 검증하는 폐루프 Agent.
- **gap**: SEC-bench/CyberGym 등이 취약점 발견·패치를 평가하지만, **운영형 의존성 업그레이드 자동화 + 회귀 안전성**은 열려 있음.
- **평가**: 취약점 해소율, 빌드/테스트 통과 유지율, 파괴적 변경 탐지.
- **백엔드 포인트**: 패키지 매니저, SBOM(CycloneDX/SPDX), 테스트 인프라, PR 자동화.
- 난이도 中 · 단일.

---

## 2. 한눈에 비교

| # | 주제 | 핵심 벤치마크/데이터 | 난이도 | 단일/멀티 | 차별성 |
|---|---|---|---|---|---|
| ① | K8s SRE 자율 완화 | AIOpsLab, ITBench-SRE | 中상 | 단일+정책 | 안전 제약 하 해결률 |
| ② | FinOps 비용 최적화 | ITBench-FinOps(0%!) | 中 | 단일 | 미해결 벽 |
| ③ | SOC 경보 트리아지 | 경보 데이터/시뮬 | 中 | 멀티 | 방어형 협업 |
| ④ | MCP 서버 보안 감사 | 공개 MCP CVE 세트 | 中상 | 단일 | HBV·과다권한 |
| ⑤ | 최소권한 게이트웨이 | 공격 시나리오 세트 | 中 | 단일 | 차단율 vs 오버헤드 |
| ⑥ | IaC 미스컨피그 수리 | tfsec/Checkov 세트 | 中 | 단일 | 폐루프 검증 |
| ⑦ | 한국어 DevOps 벤치마크 | (직접 구축) | 中 | 단일 | 비영어 공백 |
| ⑧ | 비용-신뢰성 라우터 | AIOpsLab | 中상 | 메타 | 동적 전환 파레토 |
| ⑨ | CI/CD 자율 복구 | 실패 재현 세트 | 中 | 단일 | 안전 롤백 |
| ⑩ | 공급망 취약점 대응 | SEC-bench/CyberGym | 中 | 단일 | 운영형 업그레이드 |

### 추천 우선순위 (백엔드 개발자 기준)
1. **② FinOps (0% 벽)** – 미해결이 수치로 명확, 백엔드/IaC 역량 직결, 규모 적당.
2. **④ MCP 서버 보안 감사** – 보안+백엔드 시너지, 신생 영역이라 novelty 확보 쉬움, 공개 CVE로 평가.
3. **⑤ 최소권한 게이트웨이** – 인가/미들웨어 경험 활용, 정량 트레이드오프가 논문화하기 좋음.
4. **① K8s SRE** – 임팩트 크지만 환경 구축 비용이 큼(둘째 순위 후보).

---

## 3. 관련 논문 · 자료

**벤치마크/평가**
- ITBench (IBM·UIUC) – SRE/CISO/FinOps 94 시나리오 [alphaXiv:2502.05352](https://www.alphaxiv.org/abs/2502.05352v1)
- AIOpsLab – 48문제 인시던트 라이프사이클 [arXiv:2501.06706](https://arxiv.org/pdf/2501.06706)
- 마이크로서비스 장애 진단 멀티 데이터셋 벤치 [arXiv:2606.29193](https://arxiv.org/pdf/2606.29193)
- DBA-Bench(DB 운영) [arXiv:2607.22165](https://arxiv.org/html/2607.22165v1) · CUJBench(브라우저→백엔드 실패) [arXiv:2604.23455](https://arxiv.org/html/2604.23455)
- RIVA – 설정 드리프트 탐지 Agent [arXiv:2603.02345](https://arxiv.org/pdf/2603.02345)
- LLM-AIOps 논문 모음 [github: awesome-LLM-AIOps](https://github.com/Jun-jie-Huang/awesome-LLM-AIOps)

**IaC/DevOps**
- TerraRepair – IaC 수리 Agent [arXiv:2607.11390](https://arxiv.org/html/2607.11390)
- Agentic Token Explosion in CI/CD [truefoundry](https://www.truefoundry.com/blog/the-agentic-token-explosion-in-ci-cd)
- AI-in-IaC 실무 채택 데이터 [github: ai-infrastructure-as-code-guide](https://github.com/essentialols/ai-infrastructure-as-code-guide)

**Agent 보안 · 방어**
- MCP 보안 통계 2026 [practical-devsecops](https://www.practical-devsecops.com/mcp-security-statistics-2026-report/) · [Aembit 가이드](https://aembit.io/blog/the-ultimate-guide-to-mcp-security-vulnerabilities/)
- State of Agent Security 2026 (MCP 100개 감사, HBV) [github: agentsid-scanner](https://github.com/AgentsID-dev/agentsid-scanner/blob/master/docs/state-of-agent-security-2026.md)
- LLM agents security duality 서베이 [arXiv:2606.28450](https://arxiv.org/pdf/2606.28450)
- Trustworthy Agentic AI 서베이(안전·프라이버시·시스템보안) [arXiv:2605.23989](https://arxiv.org/pdf/2605.23989)
- AGENTSAFE(capability sandbox) [arXiv:2512.03180](https://arxiv.org/pdf/2512.03180) · Learned Capability Governance [arXiv:2604.11839](https://arxiv.org/pdf/2604.11839) · ActPlane(OS레벨 정책) [arXiv:2606.25189](https://arxiv.org/pdf/2606.25189)
- OWASP Top 10 for Agentic Applications (2026)

**공격형(참고·방어 설계용)**
- Agents4Pentest 서베이(81편) [arXiv:2607.02605](https://arxiv.org/abs/2607.02605)
- ZERO-APT [arXiv:2606.05567](https://arxiv.org/pdf/2606.05567) · Automation-Exploit(멀티 Agent+디지털트윈) [arXiv:2604.22427](https://arxiv.org/pdf/2604.22427)
- Checkmate(펜테스트+고전 플래닝) [arXiv:2512.11143](https://arxiv.org/pdf/2512.11143)
- 보안 Agent 벤치마크: Cybench, CAIBench [arXiv:2510.24317](https://arxiv.org/pdf/2510.24317), ExploitBench [arXiv:2605.14153](https://arxiv.org/pdf/2605.14153), CTFusion(MCP 기반) [arXiv:2605.11504](https://arxiv.org/html/2605.11504v2)
- "Measuring Security Without Fooling Ourselves" – 보안 Agent 벤치마킹의 함정 [arXiv:2605.22568](https://arxiv.org/pdf/2605.22568)

**동향 기사**
- AI SRE 완전가이드 2026 [Arvo](https://www.aurorasre.ai/blog/ai-sre-complete-guide)
- Runtime Verification for AI Agents 2026 [substack](https://thebackenddevelopers.substack.com/p/runtime-verification-for-ai-agents)
- AI Agent Access Control(최소권한) [truefoundry](https://www.truefoundry.com/blog/ai-agent-access-control)

---

## 4. 다음 단계
1. 위 3~4개 우선순위 중 **2개**로 압축
2. 각 후보의 벤치마크를 실제로 돌려보고(환경 구축 난이도 확인) 베이스라인 점수 확보
3. [06_topic_candidates.md](06_topic_candidates.md) §4 템플릿으로 1페이지 제안서 작성
