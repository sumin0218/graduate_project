"""오케스트레이션: Diagnosis → Classifier → Supervisor 판단 → (Verifier · 재진단 · 승급)* → 리포트.

Supervisor가 다음 행동을 고르고, 상한은 여기서 강제한다.
  - 추가 진단(재진단 + 승급)은 사례당 2회, 그중 승급은 1회
  - 검증은 아직 검증하지 않은 최신 진단에만
  - 사례당 비용 상한: 예상 비용이 남은 예산보다 큰 행동은 허용 목록에서 뺀다
  - Supervisor 결정 횟수 상한
결함 종류는 항상 Classifier(판별 모델)가 채택된 답의 서비스와 시각으로 정한다.
최종 예측은 RCAEval preds 형식(case_id, ranks)을 유지해 공식 채점기로 서비스 점수를 낸다.
주입 시각을 숨긴 조건(blind.py)이다. Detector를 붙이기 전까지는 "이 구간 안에 장애가 있다"에서 시작한다.
"""
import json
import time
from dataclasses import dataclass
from functools import partial
from pathlib import Path

from RCAEval.benchmark.scoring import to_service

from rca_mas import blind, classifier, reporter, single, supervisor, verifier
from rca_mas.schemas import DiagnosisOutput, FinalReport, VerifierOutput

HAIKU, OPUS = "claude-haiku-5-5", "claude-opus-5-5"
VERIFIER_MODEL = "gpt-6.1-sol"
SHORT = {HAIKU: "haiku", OPUS: "opus", "claude-sonnet-5-5": "sonnet", VERIFIER_MODEL: "gpt"}
LIMITS = {"extra_diagnoses": 2, "escalations": 1, "decisions": 8}
# 파일럿의 사례당 평균 비용에 여유를 둔 값. 허용 목록 계산과 Supervisor 안내에 쓴다
EST_COST = {"verify": 0.08, "escalate": 0.15, "rediagnose": {HAIKU: 0.01, OPUS: 0.15}}
REASONING_CHARS = 1200


@dataclass
class Config:
    policy: str = "supervisor"          # supervisor | gated (규칙 관문 + Supervisor, 최종 구조) | fixed (항상 한 번 검증) | direct (검증 없이 종료)
    diagnosis_model: str = HAIKU
    escalation_model: str = OPUS
    effort: str = "high"                # 진단 · Verifier
    supervisor_effort: str = "medium"
    supervisor_prompt: str = supervisor.PROMPT_VERSION
    escalation_note: str = None          # full | guidance | rejection. None이면 프롬프트 판의 기본값
    max_case_usd: float = 0.6
    gate: float = supervisor.GATE        # gated 정책의 관문: 첫 진단 Classifier 최고 확률 기준

    def __post_init__(self):
        self.escalation_note = self.escalation_note or supervisor.ESCALATION_NOTES.get(self.supervisor_prompt, "full")
    wrapper: bool = True                # Classifier의 Haiku 래퍼
    report: bool = True


@dataclass
class Clients:
    anthropic: object
    openai: object


def clip(text, n=REASONING_CHARS):
    if not text:
        return text
    return text if len(text) <= n else text[:n] + " ..."


def as_list(value):
    """모델이 배열을 문자열로 돌려줄 때가 있어 리스트로 맞춘다."""
    if isinstance(value, list):
        return [str(v) for v in value]
    try:
        parsed = json.loads(value)
        if isinstance(parsed, list):
            return [str(v) for v in parsed]
    except (TypeError, ValueError):
        pass
    return [str(value)]


class Case:
    """사례 하나의 진행 상태와 역할별 비용."""

    def __init__(self, case_dir, config, fault_model, clients):
        self.case_dir = str(case_dir)
        self.case_id = Path(case_dir).name
        self.config = config
        self.fault_model = fault_model
        self.clients = clients
        toolkit = blind.BlindToolkit(self.case_dir)
        self.case_text = blind.blind_case_prompt(toolkit.task, toolkit.window)
        self.middle = toolkit.middle()
        self.attempts = []        # 진단 · 검증 결과를 순서대로
        self.history = []         # Supervisor에게 보이는 기록 (결과와 결정)
        self.records = [{"type": "meta", "case_id": self.case_id, "pipeline": True, "policy": config.policy,
                         "diagnosis_model": config.diagnosis_model, "supervisor_prompt": config.supervisor_prompt,
                         "escalation_note": config.escalation_note}]
        self.first_cost = None
        self.cost = {}
        self.trace = []
        self.tool_calls = 0
        self.model = config.diagnosis_model
        self.extra = self.escalations = 0
        self.started = time.time()

    # ---------- 상태 ----------

    def spend(self, role, usage):
        self.cost[role] = self.cost.get(role, 0.0) + ((usage or {}).get("cost_usd") or 0.0)
        self.tool_calls += (usage or {}).get("tool_calls") or 0

    @property
    def spent(self):
        return sum(self.cost.values())

    def latest(self, role):
        return next((a for a in reversed(self.attempts) if a["role"] == role), None)

    def allowed(self):
        remaining = self.config.max_case_usd - self.spent
        actions = []
        if self.attempts[-1]["role"] == "diagnosis" and remaining >= EST_COST["verify"]:
            actions.append("verify")
        if self.extra < LIMITS["extra_diagnoses"]:
            if remaining >= EST_COST["rediagnose"][self.model]:
                actions.append("rediagnose")
            if (self.escalations < LIMITS["escalations"] and self.model != self.config.escalation_model
                    and remaining >= EST_COST["escalate"]):
                actions.append("escalate")
        if sum(1 for h in self.history if h["role"] == "supervisor") >= LIMITS["decisions"]:
            actions = []
        return actions + ["finalize"]

    def state(self, allowed):
        last_verifier = self.latest("verifier")
        estimates = {"verify": EST_COST["verify"], "escalate": EST_COST["escalate"],
                     "rediagnose": EST_COST["rediagnose"][self.model]}
        view = {
            "case": self.case_text,
            "history": self.history,
            "used": {"extra_diagnoses": f"{self.extra}/{LIMITS['extra_diagnoses']}",
                     "escalations": f"{self.escalations}/{LIMITS['escalations']}"},
            "current_diagnosis_model": SHORT[self.model],
            "budget_usd": {"spent": round(self.spent, 4), "limit": self.config.max_case_usd},
            "allowed_actions": allowed,
            "estimated_cost_usd": {a: estimates[a] for a in allowed if a in estimates},
        }
        return {"view": view, "last_verifier": {"verdict": last_verifier["out"].verdict} if last_verifier else None}

    # ---------- 역할 실행 ----------

    def classify(self, ranks, fault_time, reasoning):
        service = to_service(ranks[0]) if ranks else "unknown"
        out = classifier.classify(self.fault_model, self.case_id, service,
                                  fault_time if fault_time is not None else self.middle, reasoning,
                                  self.clients.anthropic if self.config.wrapper else None)
        self.spend("classifier", out.usage)
        self.trace.append("classifier")
        return out

    def public(self, step, role, model, out, cls):
        """Supervisor에게 보이는 요약. 진단 LLM이 낸 결함 종류는 편향이 커서 보여 주지 않는다."""
        entry = {"step": step, "role": role, "model": SHORT[model], "service": cls.service,
                 "top5": out.ranks[:5], "fault_time": out.fault_time,
                 "submitted": out.stop_reason == "submit", "reasoning": clip(out.reasoning)}
        if role == "verifier":
            entry["verdict"] = out.verdict
        entry["classifier"] = {"fault_type": cls.fault_type, "top_probability": max(cls.probabilities.values()),
                               "probabilities": cls.probabilities, "flag": cls.flag,
                               "similar_case_types": [s.fault_type for s in cls.similar_cases]}
        return entry

    def diagnose(self, model, note=None):
        remaining = self.config.max_case_usd - self.spent
        pred, records = single.run_case(self.case_dir, self.clients.anthropic, model, effort=self.config.effort,
                                        blind=True, fault_type=True, note=note,
                                        max_cost_usd=max(remaining, 0.05))
        self.spend("diagnosis", pred["usage"])
        self.records += [{"role": "diagnosis", **r} for r in records]
        out = DiagnosisOutput(case_id=self.case_id, ranks=pred["ranks"], fault_time=pred["fault_time"],
                              fault_type_guess=pred["fault_type"], reasoning=pred["reasoning"], model=model,
                              stop_reason=pred["stop_reason"], usage=pred["usage"])
        self.trace.append(f"diagnosis:{SHORT[model]}")
        cls = self.classify(out.ranks, out.fault_time, out.reasoning)
        self.attempts.append({"role": "diagnosis", "out": out, "cls": cls, "note": note})
        self.history.append(self.public(len(self.history) + 1, "diagnosis", model, out, cls))

    def verify(self):
        diagnosis = self.latest("diagnosis")
        dx, cls = diagnosis["out"], diagnosis["cls"]
        remaining = self.config.max_case_usd - self.spent
        pred, records = verifier.run_case(
            self.case_dir, self.clients.openai,
            {"ranks": dx.ranks, "fault_time": dx.fault_time, "fault_type": cls.fault_type,
             "reasoning": dx.reasoning, "model": dx.model},
            model=VERIFIER_MODEL, effort=self.config.effort, max_cost_usd=max(remaining, 0.05),
            classifier=cls.model_dump())
        self.spend("verifier", pred["usage"])
        self.records += [{"role": "verifier", **r} for r in records]
        verdict = pred["verdict"] if pred["verdict"] in ("support", "reject") else None
        out = VerifierOutput(case_id=self.case_id, verdict=verdict, ranks=pred["ranks"],
                             fault_time=pred["fault_time"], fault_type=pred["fault_type"],
                             reasoning=pred["reasoning"], model=VERIFIER_MODEL, stop_reason=pred["stop_reason"],
                             usage=pred["usage"])
        self.trace.append(f"verifier:{out.verdict}")
        same_input = (out.ranks[:1] and to_service(out.ranks[0]) == cls.service and out.fault_time == dx.fault_time)
        vcls = cls if same_input else self.classify(out.ranks, out.fault_time, out.reasoning)
        self.attempts.append({"role": "verifier", "out": out, "cls": vcls})
        self.history.append(self.public(len(self.history) + 1, "verifier", VERIFIER_MODEL, out, vcls))

    def feedback(self, guidance, mode="full"):
        """재진단 · 승급 때 진단에 전할 메모: 이전 답, 기각 사유나 판별 의문, Supervisor의 확인 사항.

        mode가 guidance면 이전 답에 끌리지 않도록 확인 사항만 전한다. rejection이면 직전 검증이
        기각했을 때만 두 답을 보여 주고(의견 충돌을 가리게), 아니면 guidance와 같다.
        """
        rejected = self.attempts[-1]["role"] == "verifier" and self.attempts[-1]["out"].verdict == "reject"
        if mode == "guidance" or (mode == "rejection" and not rejected):
            if not guidance:
                return None
            return (f"Note from the supervisor: while investigating, make sure to check: {guidance}\n"
                    "Investigate from the data and reach your own conclusion.")
        diagnosis, check = self.latest("diagnosis"), self.attempts[-1]
        dx, cls = diagnosis["out"], diagnosis["cls"]
        lines = [f"Note from the supervisor: an earlier diagnosis named {cls.service} with the fault starting "
                 f"at {dx.fault_time}."]
        if check["role"] == "verifier" and check["out"].verdict == "reject":
            lines.append(f"An independent verifier rejected it and proposed {check['cls'].service} at "
                         f"{check['out'].fault_time}: {clip(check['out'].reasoning, 600)}")
        elif cls.flag:
            lines.append(f"A fault-type classifier doubted that input: {clip(cls.flag, 400)}")
        if guidance:
            lines.append(f"Re-check: {guidance}")
        lines.append("Investigate again from the data and do not assume any earlier answer is right.")
        return "\n".join(lines)

    # ---------- 종료 ----------

    def finish(self, decision):
        adopt = decision.adopt if decision.adopt == "verifier" and self.latest("verifier") else "diagnosis"
        chosen = self.latest(adopt)
        out, cls = chosen["out"], chosen["cls"]
        ranks = out.ranks or self.latest("diagnosis")["out"].ranks
        last_verifier = self.latest("verifier")
        verdict = last_verifier["out"].verdict if last_verifier else None
        actions = {a: sum(1 for t in self.trace if t == f"supervisor:{a}")
                   for a in ("verify", "rediagnose", "escalate")}

        text = {"headline": f"{cls.service} {cls.fault_type}", "summary": "", "evidence": ["(리포트 생성 안 함)"],
                "checks": ["원인 서비스의 지표를 직접 확인"]}
        if self.config.report:
            facts = {"case": self.case_text, "conclusion": {"service": cls.service, "fault_type": cls.fault_type,
                                                            "fault_time": out.fault_time, "top5": ranks[:5]},
                     "fault_type_probabilities": cls.probabilities, "classifier_flag": cls.flag,
                     "classifier_explanation": cls.explanation,
                     "similar_past_incidents": [s.model_dump() for s in cls.similar_cases],
                     "adopted_answer_from": adopt, "verifier_verdict": verdict,
                     "reasoning": clip(out.reasoning, 1500),
                     "supervisor": {"needs_human_review": decision.needs_human_review, "reason": decision.reason},
                     "steps": self.trace}
            written, usage = reporter.write(self.clients.anthropic, facts)
            self.spend("reporter", usage)
            if written:
                text.update({k: str(written[k]) for k in ("headline", "summary") if written.get(k)})
                text.update({k: as_list(written[k]) for k in ("evidence", "checks") if written.get(k)})
            self.trace.append("reporter")

        latency = round(time.time() - self.started, 1)
        cost = {"usd": round(self.spent, 5), "by_role": {k: round(v, 5) for k, v in self.cost.items()},
                "latency_s": latency}
        report = FinalReport(case_id=self.case_id,
                             root_cause={"service": cls.service, "fault_type": cls.fault_type,
                                         "fault_time": out.fault_time},
                             ranks=ranks[:10], probabilities=cls.probabilities, similar_cases=cls.similar_cases,
                             verdict=verdict, adopted=adopt, needs_human_review=decision.needs_human_review,
                             review_reason=decision.reason, trace=self.trace, cost=cost, **text)
        prediction = {
            "case_id": self.case_id,
            "ranks": ranks,
            "fault_time": out.fault_time,
            "fault_type": cls.fault_type,
            "reasoning": out.reasoning,
            "model": "pipeline",
            "policy": self.config.policy,
            "diagnosis_models": [a["out"].model for a in self.attempts if a["role"] == "diagnosis"],
            "supervisor_prompt": self.config.supervisor_prompt if self.config.policy in ("supervisor", "gated") else None,
            # 같은 실행의 첫 진단 + Classifier 결과: Supervisor 이후 단계가 없었다면 낼 답 (대조군)
            "first_diagnosis": {"ranks": self.attempts[0]["out"].ranks[:5],
                                "fault_time": self.attempts[0]["out"].fault_time,
                                "fault_type": self.attempts[0]["cls"].fault_type,
                                "fault_type_llm": self.attempts[0]["out"].fault_type_guess,  # 진단 단독 비교용
                                "model": self.attempts[0]["out"].model,
                                "cost_usd": round(self.first_cost or 0.0, 6)},
            "adopted": adopt,
            "verdict": verdict,
            "needs_human_review": decision.needs_human_review,
            "forced_finalize": decision.forced,
            "actions": actions,
            "classifier_flag": cls.flag,
            "top_probability": max(cls.probabilities.values()),
            "trace": self.trace,
            "stop_reason": "forced_finalize" if decision.forced else "finalize",
            "usage": {"cost_usd": round(self.spent, 6), "by_role": cost["by_role"], "wall_time_s": latency,
                      "tool_calls": self.tool_calls},
            "report": report.model_dump(),
        }
        self.records.append({"type": "result", **prediction})
        return prediction


def run_case(case_dir, clients, fault_model, config=Config()):
    """사례 하나를 끝까지 처리해 (예측, 궤적 기록)을 돌려준다."""
    case = Case(case_dir, config, fault_model, clients)
    decide = {"supervisor": supervisor.decide, "gated": partial(supervisor.gated_decide, gate=config.gate),
              "fixed": supervisor.fixed_decide, "direct": supervisor.direct_decide}[config.policy]
    case.diagnose(config.diagnosis_model)
    case.first_cost = case.spent
    while True:
        allowed = case.allowed()
        decision, usage = decide(clients.anthropic, case.state(allowed), allowed, config.supervisor_effort,
                                 prompt_version=config.supervisor_prompt)
        case.spend("supervisor", usage)
        case.trace.append(f"supervisor:{decision.action}")
        case.records.append({"role": "supervisor", "type": "decision", "allowed": allowed,
                             **decision.model_dump(), "usage": usage})
        case.history.append({"step": len(case.history) + 1, "role": "supervisor", "action": decision.action,
                             "reason": decision.reason})
        print(f"  {case.case_id}: supervisor -> {decision.action} (${case.spent:.3f} so far)", flush=True)
        if decision.action == "finalize":
            return case.finish(decision), case.records
        if decision.action == "verify":
            case.verify()
            continue
        case.extra += 1
        if decision.action == "escalate":
            case.escalations += 1
            case.model = config.escalation_model
        mode = config.escalation_note if decision.action == "escalate" else "full"
        case.diagnose(case.model, note=case.feedback(decision.guidance, mode))
