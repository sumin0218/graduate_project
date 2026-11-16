"""독립 Verifier: Diagnosis와 다른 회사 모델이 같은 사례를 직접 조사해 진단을 검증한다.

주입 시각을 숨긴 같은 조건(blind.py)에서 같은 도구를 쓰고, 진단의 주장을 데이터로 재확인한 뒤
지지 또는 기각을 판정하고 최종 순위와 결함 종류를 제출한다.
제출하지 못하면 Diagnosis의 답을 그대로 둔다.
"""
import copy
import json
import time

from rca_mas import blind, llm

PROMPT_VERSION = "verifier-1"
LIMIT_NOTE = "Limit reached: call submit now with your final decision."
NUDGE = "Use the tools, and finish by calling submit."

VERIFIER_PROMPT = """You are an independent verifier in a root cause analysis pipeline for a \
microservice system. A diagnosis agent built on a different model has already investigated this \
case. Do not trust its conclusion and do not repeat its reasoning: check whether its claims hold \
against the telemetry, using the tools yourself.

Work like this:
1. Call describe_case to see the candidate services and which telemetry exists.
2. Re-check the diagnosis with get_metric, rank_anomalies, search_logs, trace_summary and call_graph. \
Pass split_time so the tools compare before and after the moment you are testing.
3. Reject the diagnosis if any of these holds: the claimed evidence does not match the data; the \
suspect's change comes after the symptoms, which makes it an effect and not the cause; another \
service changed earlier or more strongly and explains the failure better; the suspect's change \
starts at a different time from the failure; or another fault type fits the pattern better.
4. Call submit with verdict, your final ranking, fault_time and fault_type. Use verdict support if \
the diagnosis holds, and keep its answer. Use verdict reject if it does not, and give your \
corrected answer. Change an answer only when the data supports the change.

Each candidate is a service from candidate_services or a <service>_<indicator> metric name."""


def verifier_tools():
    tools = blind.blind_tools(fault_type=True)
    submit = next(t for t in tools if t["name"] == "submit")
    submit["parameters"] = copy.deepcopy(submit["parameters"])
    submit["parameters"]["properties"]["verdict"] = {"type": "string", "enum": ["support", "reject"]}
    submit["parameters"]["required"].append("verdict")
    return [{"type": "function", "name": t["name"], "description": t["description"],
             "parameters": t["parameters"]} for t in tools]


TOOL_SPECS = verifier_tools()
SYSTEM_PROMPT = VERIFIER_PROMPT + blind.FAULT_TYPE_NOTE


def case_prompt(toolkit, diagnosis):
    window = toolkit.window
    return json.dumps({
        "case": blind.blind_case_prompt(toolkit.task, window),
        "diagnosis": {
            "ranks": diagnosis["ranks"][:5],
            "fault_type": diagnosis.get("fault_type"),
            "fault_time": diagnosis.get("fault_time"),
            "reasoning": diagnosis.get("reasoning"),
        },
    }, indent=2)


def run_case(case_dir, client, diagnosis, model="gpt-6.1-sol", effort="high", max_steps=30, max_cost_usd=None):
    """Diagnosis 예측 하나를 검증해 (최종 예측, 궤적 기록)을 돌려준다."""
    toolkit = blind.BlindToolkit(case_dir)
    meter = llm.OpenAIMeter(model)
    records = [{"type": "meta", "case_id": toolkit.task["case_id"], "model": model, "effort": effort,
                "prompt_version": PROMPT_VERSION, "diagnosis_model": diagnosis.get("model")}]
    items = [{"role": "user", "content": case_prompt(toolkit, diagnosis)}]
    started = time.time()
    stop_reason = None

    while stop_reason is None:
        final_turn = meter.steps >= max_steps or (max_cost_usd is not None and meter.cost_usd >= max_cost_usd)
        if final_turn:
            items.append({"role": "user", "content": LIMIT_NOTE})

        response = llm.create_openai(client, model, effort, SYSTEM_PROMPT, items, TOOL_SPECS)
        meter.add(response)
        items += response.output
        records.append({"type": "message", "role": "assistant", "content": response.output_text,
                        "status": response.status})

        calls = [item for item in response.output if item.type == "function_call"]
        if not calls:
            if final_turn:
                stop_reason = "no_submit"
            elif response.status == "incomplete":
                stop_reason = "incomplete"
            items.append({"role": "user", "content": NUDGE})
            continue

        for call in calls:
            try:
                args = json.loads(call.arguments or "{}")
            except json.JSONDecodeError as e:
                result = {"error": f"could not parse arguments: {e}"}
            else:
                result = toolkit.call(call.name, args)
                records.append({"type": "tool_call", **toolkit.calls[-1]})
            items.append({"type": "function_call_output", "call_id": call.call_id,
                          "output": json.dumps(result, default=str)})
        if toolkit.submission is not None:
            stop_reason = "submit"
        elif final_turn:
            stop_reason = "no_submit"

    usage = meter.as_dict()
    usage["wall_time_s"] = round(time.time() - started, 2)
    usage["tool_calls"] = len(toolkit.calls)
    submission = toolkit.submission
    prediction = {
        "case_id": toolkit.task["case_id"],
        "ranks": submission["ranks"] if submission else diagnosis["ranks"],
        "reasoning": submission["reasoning"] if submission else None,
        "fault_time": submission.get("fault_time") if submission else diagnosis.get("fault_time"),
        "fault_type": submission.get("fault_type") if submission else diagnosis.get("fault_type"),
        "verdict": submission.get("verdict") if submission else None,
        "model": model,
        "diagnosis_model": diagnosis.get("model"),
        "effort": effort,
        "prompt_version": PROMPT_VERSION,
        "stop_reason": stop_reason,
        "usage": usage,
    }
    records.append({"type": "result", **prediction})
    return prediction, records
