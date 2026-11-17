"""단일 에이전트: 한 모델이 RCAEval 도구를 호출하며 사례 하나를 끝까지 조사한다.

프롬프트, 도구, 예측 형식은 RCAEval 것을 그대로 써서 멀티에이전트와 구조만 비교되게 한다.
rcaeval-agent run은 한도 턴에 submit을 tool_choice로 강제하는데, Opus 5.5와 Sonnet 5.5는
이 호출을 400으로 거부해서 쓸 수 없다. 여기서는 한도 안내 문구만 보내고 강제하지 않는다.
"""
import json
import time

from RCAEval.agent.prompt import PROMPT_VERSION, case_prompt, system_prompt
from RCAEval.agent.toolkit import CaseToolkit

from rca_mas import blind as blind_task
from rca_mas import llm

BLIND_TOOL_SPECS = llm.tool_specs(blind_task.blind_tools())
FAULT_TYPE_TOOL_SPECS = llm.tool_specs(blind_task.blind_tools(fault_type=True))
LIMIT_NOTE = "Limit reached: call submit now with your best ranking."
NUDGE = "Use the tools, and finish by calling submit."


def run_tool(toolkit, block):
    result = toolkit.call(block.name, block.input)
    tool_result = {"type": "tool_result", "tool_use_id": block.id, "content": json.dumps(result, default=str)}
    if "error" in result:
        tool_result["is_error"] = True
    return tool_result


def message_record(response):
    return {
        "type": "message",
        "role": "assistant",
        "content": "".join(b.text for b in response.content if b.type == "text"),
        "thinking": "".join(b.thinking for b in response.content if b.type == "thinking"),
        "stop_reason": response.stop_reason,
    }


def run_case(case_dir, client, model, effort="high", max_steps=30, max_cost_usd=None,
             prompt_version=PROMPT_VERSION, blind=False, fault_type=False, knowledge=None, note=None):
    """사례 하나를 조사해 (예측, 궤적 기록)을 돌려준다.

    blind면 주입 시각을 숨기고, fault_type이면 결함 종류까지 제출받는다.
    knowledge는 데이터셋별 과거 사례 요약으로, 있으면 시스템 프롬프트에 덧붙인다.
    note는 재진단 때 Supervisor가 전하는 메모로, 있으면 첫 턴 끝에 덧붙인다.
    """
    if blind:
        toolkit = blind_task.BlindToolkit(case_dir)
        prompt_version = blind_task.PROMPT_VERSION
        system, first_turn = blind_task.BLIND_SYSTEM_PROMPT, blind_task.blind_case_prompt(toolkit.task, toolkit.window)
        tools = BLIND_TOOL_SPECS
        if fault_type:
            prompt_version = blind_task.FAULT_TYPE_PROMPT_VERSION
            system += blind_task.FAULT_TYPE_NOTE
            tools = FAULT_TYPE_TOOL_SPECS
        if knowledge:
            prompt_version = blind_task.KNOWLEDGE_PROMPT_VERSION
            system += "\n\n" + knowledge[toolkit.task["dataset"]]
    else:
        toolkit = CaseToolkit(case_dir)
        system, first_turn = system_prompt(prompt_version), case_prompt(toolkit.task)
        tools = llm.TOOL_SPECS
    if note:
        first_turn += "\n\n" + note
        prompt_version += "+note"
    meter = llm.Meter(model)
    records = [{"type": "meta", "case_id": toolkit.task["case_id"], "model": model,
                "effort": effort, "prompt_version": prompt_version}]
    messages = []
    content = [{"type": "text", "text": first_turn}]
    started = time.time()
    stop_reason = None

    while stop_reason is None:
        over_budget = max_cost_usd is not None and meter.cost_usd >= max_cost_usd
        final_turn = meter.steps >= max_steps or over_budget
        if final_turn:
            content.append({"type": "text", "text": LIMIT_NOTE})
        messages.append({"role": "user", "content": content})

        response = llm.create(client, model, effort, system, messages, tools)
        meter.add(response)
        messages.append({"role": "assistant", "content": response.content})
        records.append(message_record(response))

        # 잘린 tool_use는 실행하지 않는다
        if response.stop_reason in ("refusal", "max_tokens"):
            stop_reason = response.stop_reason
            continue

        tool_uses = [b for b in response.content if b.type == "tool_use"]
        if not tool_uses:
            if final_turn:
                stop_reason = "no_submit"
            content = [{"type": "text", "text": NUDGE}]
            continue

        content = []
        for block in tool_uses:
            content.append(run_tool(toolkit, block))
            records.append({"type": "tool_call", **toolkit.calls[-1]})
        if toolkit.submission is not None:
            stop_reason = "submit"
        elif final_turn:
            stop_reason = "no_submit"

    usage = meter.as_dict()
    usage["wall_time_s"] = round(time.time() - started, 2)
    usage["tool_calls"] = len(toolkit.calls)
    submission = toolkit.submission or {"ranks": [], "reasoning": None}
    prediction = {
        "case_id": toolkit.task["case_id"],
        "ranks": submission["ranks"],
        "reasoning": submission["reasoning"],
        "fault_time": submission.get("fault_time"),
        "fault_type": submission.get("fault_type"),
        "model": model,
        "effort": effort,
        "prompt_version": prompt_version,
        "stop_reason": stop_reason,
        "fallback": meter.fallback,
        "usage": usage,
    }
    records.append({"type": "result", **prediction})
    return prediction, records
