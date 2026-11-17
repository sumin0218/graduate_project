"""Reporter: 파이프라인의 구조화 결과를 사람이 읽는 리포트 문장으로 옮긴다 (Haiku 5.5).

판단은 하지 않는다. 입력에 있는 사실만 한국어로 정리하고, 승인 전에 확인할 것을 적는다.
"""
import json

from rca_mas import llm

MODEL = "claude-haiku-5-5"
PROMPT_VERSION = "reporter-1"
NUDGE = "Call submit_report now."

SYSTEM = """You write the incident report a site reliability engineer reads before approving or \
rejecting an automated root cause analysis of a microservice failure.

Write every field in Korean. Use only facts present in the input and do not invent numbers or \
events. Keep metric and service names as they appear, but describe everything else in plain words \
rather than by the input's field names (say "독립 검증을 하지 않았다", not "verifier_verdict null"). \
Be short and concrete. If the supervisor asked for a close human review, say why in the summary."""

REPORT_TOOL = {
    "name": "submit_report",
    "description": "Submit the report text.",
    "input_schema": {
        "type": "object",
        "properties": {
            "headline": {"type": "string", "description": "One line: root-cause service, fault type, time."},
            "summary": {"type": "string", "description": "Two to four sentences."},
            "evidence": {"type": "array", "items": {"type": "string"}, "minItems": 1, "maxItems": 4,
                         "description": "The strongest observations supporting the conclusion."},
            "checks": {"type": "array", "items": {"type": "string"}, "minItems": 1, "maxItems": 3,
                       "description": "What a human should check before approving."},
        },
        "required": ["headline", "summary", "evidence", "checks"],
    },
}


def write(client, facts, effort="medium"):
    """(리포트 문장 dict 또는 None, 사용량)을 돌려준다."""
    meter = llm.Meter(MODEL)
    messages = [{"role": "user", "content": json.dumps(facts, indent=1, ensure_ascii=False)}]
    for _ in range(2):
        response = llm.create(client, MODEL, effort, SYSTEM, messages, [REPORT_TOOL])
        meter.add(response)
        calls = [b for b in response.content if b.type == "tool_use" and b.name == "submit_report"]
        if calls:
            return calls[0].input, meter.as_dict()
        if response.stop_reason in ("refusal", "max_tokens"):
            break
        messages += [{"role": "assistant", "content": response.content}, {"role": "user", "content": NUDGE}]
    return None, meter.as_dict()
