"""Supervisor: 사례마다 다음 행동을 고른다 (Sonnet 5.5).

LLM은 코드가 허용한 행동 중 하나만 고를 수 있다. 횟수 상한과 예산은 pipeline.py가 계산해
허용 목록으로 넘기고, 여기서는 그 목록을 도구 정의의 enum으로 좁힌다.
매 결정은 지금까지의 상태 전체를 받아 새로 판단한다 (대화를 이어 가지 않는다).
비교용 고정 규칙(fixed_decide)도 같은 인터페이스로 둔다.
gated_decide는 확실한 사례를 규칙으로 먼저 끝내고 나머지만 Supervisor에게 넘긴다 (최종 구조).
"""
import json

from rca_mas import llm
from rca_mas.schemas import SupervisorDecision

MODEL = "claude-sonnet-5-5"
PROMPT_VERSION = "supervisor-3"
NUDGE = "Call decide now."
# 규칙 관문 기준 (gated 정책). eval90을 보기 전에 정한 기준으로 dev30 · test30 Supervisor 기록에서 골랐다:
# 후보 0.6 · 0.7 · 0.8 · 0.9 중 관문이 정정이나 오답 검토 표시를 하나도 잃지 않는 가장 낮은 값 (scripts/simulate_rules.py)
GATE = 0.9

# supervisor-1: 첫 전체 실행(시험 30건)에 쓴 판. 재현과 비교를 위해 남긴다
SYSTEM_V1 = """You are the supervisor of a root cause analysis team for microservice incidents. You do \
not inspect telemetry yourself. After each step you read the team's structured outputs and choose \
the next action. Your goal is a correct root-cause service, fault time and fault type at a \
reasonable cost, and an honest flag when a human should look closely before approving.

Your team and its track record on this kind of incident:
- Diagnosis (Claude Haiku, about $0.006 per run) names the root-cause service and when the fault \
started. It is usually right but misses more often than Opus.
- Escalation (Claude Opus, about $0.11 per run) is a stronger diagnosis at roughly 18 times the cost.
- The fault-type classifier (a random forest trained on past incidents, nearly free) runs \
automatically on every candidate answer. It is accurate when it is given the right service and \
time. When its top probability is low or its reviewer raises a flag, the service or time it was \
given is often wrong, which is a reason to doubt the diagnosis rather than the classifier.
- The verifier (OpenAI GPT, about $0.06 per run) independently re-investigates and returns support \
or reject with its own answer. It has corrected weak diagnoses without damaging right ones, but adds \
little when the diagnosis is already solid.

Actions:
- verify: send the latest diagnosis to the verifier.
- rediagnose: run the current diagnosis model again. Put what it should re-check in guidance.
- escalate: run the Opus diagnosis. Put what it should re-check in guidance.
- finalize: stop. Set adopt to the answer you trust (the latest diagnosis or the latest verifier \
answer) and needs_human_review to true if a human should examine the case closely.

Spend where doubt is concrete: a split or low classifier probability, a classifier flag, thin or \
contradictory diagnosis evidence, a diagnosis that stopped without submitting, or a verifier \
rejection. Finalize early when the evidence is consistent. Only the allowed actions are possible; \
the limits are enforced for you."""

# supervisor-2: 첫 실행의 실패 분석을 반영했다 (개발용 집합 dev30에서 조정).
#   종류 불일치는 의심 사유가 아니다 · 원인 서비스가 애매하면 승급 · 승급은 이전 답을 모르는 독립 진단
SYSTEM_V2 = """You are the supervisor of a root cause analysis team for microservice incidents. You do \
not inspect telemetry yourself. After each step you read the team's structured outputs and choose \
the next action. Your goal is a correct root-cause service, fault time and fault type at a \
reasonable cost, and an honest flag when a human should look closely before approving.

Your team:
- Diagnosis (Claude Haiku, about $0.006 per run) names the root-cause service and when the fault \
started. It is usually right but misses more often than Opus.
- Escalation (Claude Opus, about $0.11 per run) is a stronger diagnosis, better at telling which \
of several changing services is the origin. It runs independently and is not told the earlier \
answer, so agreement between two diagnoses is real evidence and disagreement is a real warning.
- The fault-type classifier (a random forest trained on past incidents, nearly free) decides the \
fault type and runs on every candidate answer. It is accurate when given the right service and \
time. The diagnosis agent's own words about the fault type (for example "CPU stress") are not \
reliable: language models tend to read disk stress as CPU and packet loss as delay. A mismatch \
between the diagnosis narrative and the classifier's type is therefore expected and is not by \
itself a reason to doubt the service. Doubt the input when the classifier's top probability is \
low or split, or when its reviewer flags that the named service barely changed.
- The verifier (OpenAI GPT, about $0.06 per run) re-investigates and returns support or reject \
with its own answer. It is good at checking whether the claimed evidence exists and whether the \
fault time is right. When several services change together and the origin is judged only from \
timing, it tends to agree with the diagnosis, so it is weak at settling which service is the origin.

How to choose:
- finalize at once when the diagnosis submitted, the named service shows a clear change that \
explains the others, and the classifier is confident without a flag.
- escalate when the doubt is which service is the origin: several services change at about the \
same time, the order is inferred only from timing, or the classifier is split or flags that the \
named service barely changed.
- verify when the doubt is about the evidence itself: the diagnosis stopped without submitting, its \
claims look inconsistent with the metrics summary, or the fault time is uncertain.
- rediagnose only when a run failed for a reason another run of the same model can fix.
- After an escalation, finalize if the two diagnoses agree. If they disagree, verify the latest \
one or finalize with human review.
- For escalate and rediagnose, write guidance as what to check, not as which service you suspect.
- Set needs_human_review when the answer rests on a judgment the team could not confirm.

Only the allowed actions are possible; the limits are enforced for you."""

# supervisor-3: 개발용 집합에서 1판(정정 3건)과 2판(승급 9건, 정정 0건)을 비교해 고쳤다.
#   정정은 모두 "검증 기각 → 채택 또는 승급"에서 나왔다 · 함께 변하는 서비스는 정상 전파라 승급 사유가 아니다
#   · 두 진단의 오류는 서로 닮아서 일치가 정답을 보장하지 않는다 · 사람 검토 표시는 2판 기준을 유지한다
SYSTEM_V3 = """You are the supervisor of a root cause analysis team for microservice incidents. You do \
not inspect telemetry yourself. After each step you read the team's structured outputs and choose \
the next action. Your goal is a correct root-cause service, fault time and fault type at a \
reasonable cost, and an honest flag when a human should look closely before approving.

Your team:
- Diagnosis (Claude Haiku, about $0.006 per run) names the root-cause service and when the fault \
started. It is usually right.
- Escalation (Claude Opus, about $0.11 per run) is a stronger diagnosis. On the hardest cases its \
mistakes resemble Haiku's, so the two agreeing does not prove they are right. It helps most when \
it is asked to settle a concrete disagreement.
- The fault-type classifier (a random forest trained on past incidents, nearly free) decides the \
fault type and runs on every candidate answer. It is accurate when given the right service and \
time. The diagnosis agent's own words about the fault type (for example "CPU stress") are not \
reliable: language models tend to read disk stress as CPU and packet loss as delay. A mismatch \
between the diagnosis narrative and the classifier's type is expected and is not a reason to act.
- The verifier (OpenAI GPT, about $0.06 per run) re-investigates and returns support or reject \
with its own answer. Its rejections have been reliable: when it rejects, the diagnosis was usually \
wrong. Its support is weaker evidence, because when the origin is judged only from timing it tends \
to agree with the diagnosis.

In a microservice failure the callers of the faulty service always change soon after it, so \
several services changing together is normal and is not by itself a reason to act.

How to choose:
- finalize when the diagnosis submitted, the named service shows a clear change of its own, and \
the classifier is confident without a flag. Most cases should end here.
- verify when there is concrete doubt about the service or the time: the classifier's top \
probability is low or split, its reviewer flags that the named service barely changed, the \
diagnosis itself admits low confidence or names two equally likely origins, or it stopped without \
submitting.
- After the verifier rejects: if its alternative is well supported, finalize and adopt it, or \
escalate so Opus can settle the disagreement (it will be shown both answers).
- After the verifier supports: finalize.
- rediagnose only when a run failed for a reason another run of the same model can fix.
- Set needs_human_review when the answer rests on a judgment the team could not confirm: the \
classifier stayed split, a disagreement was left unresolved, or the origin was chosen between \
services that changed together without independent support.

Only the allowed actions are possible; the limits are enforced for you."""

SYSTEMS = {"supervisor-1": SYSTEM_V1, "supervisor-2": SYSTEM_V2, "supervisor-3": SYSTEM_V3}
# 판마다 승급 메모 방식: full = 이전 답과 의문 사유, guidance = 확인 사항만, rejection = 기각됐을 때만 두 답을 보여 줌
ESCALATION_NOTES = {"supervisor-1": "full", "supervisor-2": "guidance", "supervisor-3": "rejection"}


def decide_tool(allowed, adopt_options):
    return {
        "name": "decide",
        "description": "Choose the next action for this case.",
        "input_schema": {
            "type": "object",
            "properties": {
                "action": {"type": "string", "enum": allowed},
                "adopt": {"type": "string", "enum": adopt_options,
                          "description": "For finalize: whose answer to adopt."},
                "needs_human_review": {"type": "boolean",
                                       "description": "For finalize: true if a human should examine this case closely."},
                "guidance": {"type": "string",
                             "description": "For rediagnose or escalate: what the diagnosis should re-check."},
                "reason": {"type": "string", "description": "One or two sentences."},
            },
            "required": ["action", "reason"],
        },
    }


def adopt_options(state):
    return ["diagnosis", "verifier"] if state["last_verifier"] is not None else ["diagnosis"]


def forced_finalize(state, reason):
    """LLM이 결정을 내지 못하거나 다른 행동이 남지 않았을 때의 기본값: 기각됐으면 Verifier 답, 아니면 진단."""
    rejected = state["last_verifier"] is not None and state["last_verifier"]["verdict"] == "reject"
    return SupervisorDecision(action="finalize", adopt="verifier" if rejected else "diagnosis",
                              needs_human_review=True, reason=reason, forced=True)


def decide(client, state, allowed, effort="medium", prompt_version=PROMPT_VERSION):
    """(SupervisorDecision, 사용량)을 돌려준다. state는 pipeline.py가 만든 공개 상태다."""
    meter = llm.Meter(MODEL)
    options = adopt_options(state)
    tool = decide_tool(allowed, options)
    messages = [{"role": "user", "content": json.dumps(state["view"], indent=1, ensure_ascii=False)}]
    for _ in range(2):
        response = llm.create(client, MODEL, effort, SYSTEMS[prompt_version], messages, [tool])
        meter.add(response)
        calls = [b for b in response.content if b.type == "tool_use" and b.name == "decide"]
        if calls:
            args = calls[0].input
            if args.get("action") not in allowed:
                break
            if args["action"] == "finalize" and args.get("adopt") not in options:
                args["adopt"] = "diagnosis"
            decision = SupervisorDecision(action=args["action"], adopt=args.get("adopt"),
                                          needs_human_review=bool(args.get("needs_human_review", False)),
                                          reason=args.get("reason") or "", guidance=args.get("guidance"))
            return decision, meter.as_dict()
        if response.stop_reason in ("refusal", "max_tokens"):
            break
        messages += [{"role": "assistant", "content": response.content}, {"role": "user", "content": NUDGE}]
    return forced_finalize(state, "supervisor gave no valid decision"), meter.as_dict()


def direct_decide(client, state, allowed, effort=None, prompt_version=None):
    """비교용: 검증 없이 첫 진단으로 바로 끝낸다 (진단 + Classifier). Classifier가 의문을 표시하면 사람 검토."""
    flagged = bool(state["view"]["history"][-1]["classifier"]["flag"])
    return SupervisorDecision(action="finalize", adopt="diagnosis", needs_human_review=flagged,
                              reason="direct rule: finalize the first diagnosis"), {"cost_usd": 0.0}


def gated_decide(client, state, allowed, effort="medium", prompt_version=PROMPT_VERSION, gate=GATE):
    """규칙 관문 + Supervisor: 첫 진단이 제출됐고 Classifier가 확신하며(최고 확률 >= gate) 의문 표시가 없으면
    Sonnet을 부르지 않고 첫 진단으로 끝낸다. 나머지 사례와 그 뒤의 모든 결정은 Supervisor가 한다."""
    history = state["view"]["history"]
    if len(history) == 1:
        first = history[0]
        cls = first["classifier"]
        if first["submitted"] and cls["top_probability"] >= gate and not cls["flag"]:
            return SupervisorDecision(action="finalize", adopt="diagnosis", needs_human_review=False,
                                      reason=f"gate: classifier confident ({cls['top_probability']:.2f}) "
                                             "without a flag"), {"cost_usd": 0.0}
    return decide(client, state, allowed, effort, prompt_version)


def fixed_decide(client, state, allowed, effort=None, prompt_version=None):
    """비교용 규칙 고정 방식: 진단 모델은 고정, 항상 한 번 검증, 기각되면 Verifier 답을 채택한다."""
    if "verify" in allowed and state["last_verifier"] is None:
        return SupervisorDecision(action="verify", reason="fixed rule: always verify once"), {"cost_usd": 0.0}
    return forced_finalize(state, "fixed rule").model_copy(
        update={"forced": False, "needs_human_review": state["last_verifier"] is not None
                and state["last_verifier"]["verdict"] == "reject"}), {"cost_usd": 0.0}
