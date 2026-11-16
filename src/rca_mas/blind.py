"""주입 시각을 숨긴 과제 조건. 데이터는 그대로 두고 에이전트가 보는 정보만 줄인다.

표준 RCAEval은 정확한 주입 시각을 알려 주므로 "그때 뭐가 변했나"만 보면 된다.
여기서는 시각을 알려 주지 않고, 결함이 창의 20~80% 지점에 오도록 사례마다 고정된 무작위 구간으로
데이터를 자른다. 구간 밖 데이터는 도구가 돌려주지 않는다.
전후 비교는 에이전트가 고른 split_time을 기준으로 하고, 에이전트는 추정한 fault_time을 함께 제출한다.
"""
import copy
import hashlib

from RCAEval.agent.toolkit import TOOLS, CaseToolkit

PROMPT_VERSION = "blind-1"
LOW, HIGH = 0.2, 0.8
MAX_WINDOW = 1200  # 표준 창과 같은 20분

BLIND_SYSTEM_PROMPT = """You are an SRE investigating a failure in a microservice system. One service \
developed a fault at an unknown moment inside the observation window; your job is to find when it \
started and which service is the root cause.

You see the system only through the tools. Work like this:
1. Call describe_case to see the candidate services and which telemetry exists.
2. Find when things changed: look at metrics over time with get_metric, then pass that moment as \
split_time to get_metric, rank_anomalies, search_logs and trace_summary so they compare before and \
after it. Without split_time they compare around the middle of the window, which may be the wrong \
moment.
3. Do not trust a single ranking. Anomaly scores are noisy: some series move in every incident \
whatever the fault, so a high score alone is not proof. Pick your 3 to 5 strongest suspect \
services and check each one's own evidence with get_metric, trace_summary(service=...) and \
search_logs(service=...). Use call_graph to tell the service where a failure starts from the \
services that only feel its effects.
4. Call submit with fault_time (Unix seconds, when the fault started) and 5 to 10 candidates ranked \
most likely first. Each candidate is a service from candidate_services or a <service>_<indicator> \
metric name such as cartservice_cpu; the indicator (cpu, mem, diskio, socket, latency, ...) says \
what kind of fault you believe it is, so name the metric that best shows the fault first.

Take the tool calls you need to be confident; your investigation ends when submit is accepted."""


FAULT_TYPE_PROMPT_VERSION = "blind-2"
KNOWLEDGE_PROMPT_VERSION = "blind-3"
FAULT_TYPES = ["cpu", "mem", "disk", "delay", "loss"]
FAULT_TYPE_NOTE = """

Also classify the fault: pass fault_type to submit, one of cpu (CPU stress), mem (memory stress), \
disk (disk I/O stress), delay (network delay) or loss (packet loss). Not every fault type has a \
metric of its own, so reason from the pattern of effects across the metrics."""


def blind_case_prompt(task, window):
    telemetry = ", ".join(sorted(task["files"]))
    return (
        f"Case {task['case_id']}: a failure occurred in the {task['system']} system at an unknown time "
        f"between {window['start']} and {window['end']} (Unix seconds). Available telemetry: {telemetry}. "
        "Investigate with the tools and submit your ranking and fault_time."
    )


def blind_tools(fault_type=False):
    """RCAEval 도구 정의에서 주입 시각을 지우고 split_time과 fault_time을 더한다."""
    split_time = {"type": "integer",
                  "description": "Unix seconds to compare around (default: the middle of the window)."}
    tools = copy.deepcopy(TOOLS)
    for tool in tools:
        tool["description"] = (tool["description"]
                               .replace("system, inject time, standard window", "system, observation window")
                               .replace("the inject time", "split_time"))
        if tool["name"] in ("get_metric", "rank_anomalies", "search_logs", "trace_summary"):
            tool["parameters"]["properties"]["split_time"] = split_time
        if tool["name"] == "submit":
            tool["parameters"]["properties"]["fault_time"] = {
                "type": "integer", "description": "When the fault started, in Unix seconds."}
            tool["parameters"]["required"].append("fault_time")
            if fault_type:
                tool["parameters"]["properties"]["fault_type"] = {"type": "string", "enum": FAULT_TYPES}
                tool["parameters"]["required"].append("fault_type")
    return tools


def crop_window(case_id, fault_time, first, last):
    """결함이 창의 LOW~HIGH 지점에 오도록 사례마다 고정된 구간을 고른다."""
    width = min(MAX_WINDOW, min(fault_time - first, last - fault_time) / HIGH)
    u = int(hashlib.sha256(case_id.encode()).hexdigest(), 16) / 16 ** 64
    start = int(fault_time - (LOW + (HIGH - LOW) * u) * width)
    return {"start": start, "end": int(start + width)}


class BlindToolkit(CaseToolkit):
    """주입 시각 자리에 에이전트가 고른 split_time을 넣어 RCAEval 도구를 그대로 재사용한다."""

    def __init__(self, case_dir):
        super().__init__(case_dir)
        times = super().metrics()["time"]
        self.window = crop_window(self.task["case_id"], self.inject_time, int(times.min()), int(times.max()))
        self.task = {k: v for k, v in self.task.items() if k != "inject_time"}
        self.task["standard_window"] = self.window
        self.inject_time = self.middle()

    def middle(self):
        return (self.window["start"] + self.window["end"]) // 2

    def parse_time(self, value):
        try:
            return int(float(value))
        except (TypeError, ValueError):
            return None

    def call(self, name, args=None):
        args = dict(args or {})
        split = self.parse_time(args.pop("split_time", None))
        fault_time = self.parse_time(args.pop("fault_time", None))
        extras = {key: args.pop(key, None) for key in ("fault_type", "verdict")}
        if split is None:
            split = self.middle()
        self.inject_time = max(self.window["start"] + 1, min(split, self.window["end"] - 1))
        result = super().call(name, args)
        if name == "submit" and self.submission is not None:
            self.submission.update(fault_time=fault_time, **extras)
            self.calls[-1]["args"].update(fault_time=fault_time, **extras)
        elif name in ("get_metric", "rank_anomalies", "search_logs", "trace_summary"):
            result["split_time"] = self.inject_time
            self.calls[-1]["args"]["split_time"] = self.inject_time
        return result

    def metrics(self):
        data = super().metrics()
        return data[(data["time"] >= self.window["start"]) & (data["time"] < self.window["end"])]

    def standard_metrics(self):
        return self.metrics()

    def logs(self):
        data = super().logs()
        return data[(data["t"] >= self.window["start"]) & (data["t"] < self.window["end"])]

    def traces(self):
        data = super().traces()
        return data[(data["t"] >= self.window["start"]) & (data["t"] < self.window["end"])]

    def describe_case(self):
        result = super().describe_case()
        del result["inject_time"]
        result["observation_window"] = result.pop("standard_window")
        return result

    def get_metric(self, name, start=None, end=None, points=None):
        result = super().get_metric(name, start, end, points)
        result["before_split"] = result.pop("before_inject")
        result["after_split"] = result.pop("after_inject")
        return result
