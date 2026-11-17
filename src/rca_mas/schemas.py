"""역할 사이에 오가는 메시지 스키마 (design/agent_interfaces.md 4장).

에이전트 출력은 여기서 검증한 뒤에 다음 역할로 넘긴다. 나머지 스키마는 파이프라인을 만들 때 더한다.
"""
from typing import Literal, Optional

from pydantic import BaseModel, Field

FaultType = Literal["cpu", "mem", "disk", "delay", "loss"]


class DetectorAlert(BaseModel):
    case_id: str
    alert_time: int = Field(description="경보를 낸 데이터 시각 (확인 대기 포함)")
    suspicion_time: int = Field(description="통계 점수가 처음 기준을 넘은 시각")
    fault_time: Optional[int] = Field(description="추정한 장애 시작 시각")
    suspects: list[str] = Field(description="의심 서비스, 가능성 높은 순")
    signals: list[str] = Field(description="점수가 가장 높았던 지표")
    probability: Optional[float] = Field(None, description="학습한 선별 모델이 본 장애 확률")
    triage: Optional[str] = None


class DiagnosisOutput(BaseModel):
    case_id: str
    ranks: list[str]
    fault_time: Optional[int]
    fault_type_guess: Optional[str] = Field(None, description="진단 LLM이 낸 종류. 기록용이고 최종 종류는 Classifier")
    reasoning: Optional[str]
    model: str
    stop_reason: Optional[str]
    usage: dict


class VerifierOutput(BaseModel):
    case_id: str
    verdict: Optional[Literal["support", "reject"]] = Field(description="제출하지 못하면 None")
    ranks: list[str]
    fault_time: Optional[int]
    fault_type: Optional[str]
    reasoning: Optional[str]
    model: str
    stop_reason: Optional[str]
    usage: dict


class SupervisorDecision(BaseModel):
    action: Literal["verify", "rediagnose", "escalate", "finalize"]
    adopt: Optional[Literal["diagnosis", "verifier"]] = Field(None, description="finalize일 때 채택할 답")
    needs_human_review: bool = False
    reason: str
    guidance: Optional[str] = Field(None, description="재진단 · 승급 때 진단에 전할 확인 사항")
    forced: bool = Field(False, description="LLM이 결정을 내지 못해 코드가 정한 경우")


class SimilarCase(BaseModel):
    case_id: str
    fault_type: FaultType
    proximity: float = Field(ge=0, le=1, description="판별 모델의 트리에서 같은 잎에 떨어진 비율")


class ClassifierOutput(BaseModel):
    case_id: str
    service: str
    fault_time: Optional[int]
    fault_type: FaultType = Field(description="최종 종류. 항상 판별 모델의 답")
    probabilities: dict[FaultType, float]
    similar_cases: list[SimilarCase]
    flag: Optional[str] = Field(None, description="Haiku 래퍼가 의문을 표시한 사유. 없으면 None")
    suggested_type: Optional[FaultType] = Field(None, description="래퍼가 대안으로 든 종류 (기록용)")
    explanation: Optional[str] = None
    model: str = "random_forest"
    wrapper_model: Optional[str] = None
    usage: Optional[dict] = None


class RootCause(BaseModel):
    service: str
    fault_type: FaultType
    fault_time: Optional[int]


class FinalReport(BaseModel):
    """사람이 승인 · 반려하는 L3 리포트. 승인 전에는 어떤 조치도 적용하지 않는다."""
    case_id: str
    root_cause: RootCause
    ranks: list[str]
    probabilities: dict[FaultType, float]
    similar_cases: list[SimilarCase]
    verdict: Optional[Literal["support", "reject"]] = Field(description="마지막 Verifier 판정. 검증을 생략했으면 None")
    adopted: Literal["diagnosis", "verifier"]
    needs_human_review: bool = Field(description="Supervisor가 자세한 검토가 필요하다고 표시")
    review_reason: Optional[str]
    approval: Literal["pending", "approved", "rejected"] = "pending"
    headline: str
    summary: str
    evidence: list[str]
    checks: list[str] = Field(description="승인 전에 사람이 확인할 것")
    trace: list[str]
    cost: dict
