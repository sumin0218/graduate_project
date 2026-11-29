"""모델 호출과 토큰·비용 기록. Diagnosis 쪽은 Anthropic, Verifier는 OpenAI를 쓴다.

단일 에이전트와 멀티에이전트가 같은 호출 설정을 쓰도록 여기에 모은다.
thinking 블록을 보존해야 하므로 호출하는 쪽은 response.content를 그대로 대화에 붙인다.
OpenAI도 같은 이유로 response.output을 그대로 이어 붙인다.
"""
import os
import time
from pathlib import Path

import anthropic
import openai
from dotenv import load_dotenv

from RCAEval.agent.toolkit import TOOLS

# 데이터 루트(agent_tasks/, results/). 데스크톱 앱(exe)은 묶음 데이터 폴더를 RCA_ROOT로 넘긴다
ROOT = Path(os.environ.get("RCA_ROOT") or Path(__file__).resolve().parents[2])
MAX_TOKENS = 16000

# 100만 토큰당 달러. cache_write는 5분 TTL 기준 (입력가의 1.25배)
PRICES = {
    "claude-opus-5-5": {"input": 4.00, "output": 20.00, "cache_read": 0.20, "cache_write": 5.00},
    "claude-sonnet-5-5": {"input": 2.00, "output": 10.00, "cache_read": 0.20, "cache_write": 2.50},
    "claude-haiku-5-5": {"input": 0.10, "output": 0.50, "cache_read": 0.01, "cache_write": 0.125},
}

OPENAI_PRICES = {"gpt-6.1-sol": {"input": 2.00, "output": 10.00, "cache_read": 0.10}}  # 272K 토큰 이하 기준

# 안전 분류기가 거절하면 서버가 다른 모델로 이어 간다. 결과 해석을 위해 Meter.fallback에 남긴다.
FALLBACK_BETA = "server-side-fallback-2026-07-01"
NO_SERVER_FALLBACK = {"claude-haiku-5-5"}


# SDK 자체 재시도(5회, 수 초 간격)로 못 넘기는 네트워크 끊김에 대비해 더 길게 기다렸다가 다시 부른다.
# 파이프라인 사례 하나는 수십 번 호출하므로 한 번의 끊김으로 사례 전체를 잃지 않게 한다.
NETWORK_ERRORS = (anthropic.APIConnectionError, openai.APIConnectionError)
NETWORK_WAITS = (30, 60, 120)


def with_network_retry(call):
    for wait in NETWORK_WAITS:
        try:
            return call()
        except NETWORK_ERRORS as e:
            print(f"network error ({type(e).__name__}), retrying in {wait}s", flush=True)
            time.sleep(wait)
    return call()


def tool_specs(tools):
    return [{"name": t["name"], "description": t["description"], "input_schema": t["parameters"]}
            for t in tools]


TOOL_SPECS = tool_specs(TOOLS)


def make_client():
    """프로젝트 .env의 ANTHROPIC_API_KEY를 읽는다. 없으면 SDK 기본 인증을 따른다."""
    load_dotenv(ROOT / ".env")
    return anthropic.Anthropic(max_retries=5)


def create(client, model, effort, system, messages, tools=TOOL_SPECS):
    extra = {} if model in NO_SERVER_FALLBACK else {"betas": [FALLBACK_BETA], "fallbacks": "default"}
    return with_network_retry(lambda: client.beta.messages.create(
        model=model,
        max_tokens=MAX_TOKENS,
        system=system,
        tools=tools,
        messages=messages,
        thinking={"type": "adaptive", "display": "summarized"},
        output_config={"effort": effort},
        cache_control={"type": "ephemeral"},
        **extra,
    ))


def make_openai_client():
    load_dotenv(ROOT / ".env")
    return openai.OpenAI(max_retries=5)


def create_openai(client, model, effort, instructions, items, tools):
    """GPT-6.1 Sol은 도구 호출에 Responses API가 필요하다."""
    return with_network_retry(lambda: client.responses.create(
        model=model,
        instructions=instructions,
        input=items,
        tools=tools,
        reasoning={"effort": effort},
        max_output_tokens=MAX_TOKENS,
    ))


class OpenAIMeter:
    """Meter와 같은 형식으로 OpenAI 사용량을 누적한다."""

    def __init__(self, model):
        self.price = OPENAI_PRICES[model]
        self.steps = 0
        self.input_tokens = 0  # 캐시 포함
        self.output_tokens = 0
        self.cache_read_tokens = 0

    def add(self, response):
        usage = response.usage
        self.steps += 1
        self.input_tokens += usage.input_tokens or 0
        self.output_tokens += usage.output_tokens or 0
        self.cache_read_tokens += usage.input_tokens_details.cached_tokens or 0

    @property
    def cost_usd(self):
        p = self.price
        return ((self.input_tokens - self.cache_read_tokens) * p["input"]
                + self.cache_read_tokens * p["cache_read"] + self.output_tokens * p["output"]) / 1e6

    def as_dict(self):
        return {
            "input_tokens": self.input_tokens,
            "output_tokens": self.output_tokens,
            "cache_read_tokens": self.cache_read_tokens,
            "cost_usd": round(self.cost_usd, 6),
            "steps": self.steps,
        }


class Meter:
    """한 사례의 턴 수, 토큰, 비용을 누적한다."""

    def __init__(self, model):
        self.price = PRICES[model]
        self.steps = 0
        self.input_tokens = 0
        self.output_tokens = 0
        self.cache_read_tokens = 0
        self.cache_write_tokens = 0
        self.fallback = False

    def add(self, response):
        usage = response.usage
        self.steps += 1
        self.input_tokens += usage.input_tokens or 0
        self.output_tokens += usage.output_tokens or 0
        self.cache_read_tokens += usage.cache_read_input_tokens or 0
        self.cache_write_tokens += usage.cache_creation_input_tokens or 0
        self.fallback = self.fallback or any(
            entry.type == "fallback_message" for entry in getattr(usage, "iterations", None) or [])

    @property
    def cost_usd(self):
        p = self.price
        return (self.input_tokens * p["input"] + self.output_tokens * p["output"]
                + self.cache_read_tokens * p["cache_read"]
                + self.cache_write_tokens * p["cache_write"]) / 1e6

    def as_dict(self):
        return {
            "input_tokens": self.input_tokens + self.cache_read_tokens + self.cache_write_tokens,
            "output_tokens": self.output_tokens,
            "cache_read_tokens": self.cache_read_tokens,
            "cache_write_tokens": self.cache_write_tokens,
            "cost_usd": round(self.cost_usd, 6),
            "steps": self.steps,
        }
