"""
THE DAY THE MODEL HOST REFUSES: it is left alone, another one answers if there
is one, and every decision says which of them it was.
"""

from __future__ import annotations

import json
from itertools import count

import httpx
import pytest
from fastapi.testclient import TestClient

from brain import llm as llm_mod
from brain import server as server_mod
from brain.budget import TIERS, BudgetExceeded, RunBudget
from brain.hosts import REFUSED_REST_S, SILENT_REST_S, HostRest, HostState
from brain.llm import FIRST_WAITS_S, Llm, LlmConfig, ProviderError

ON_HOLD = {"error": {"code": "organization_delinquent", "message": "Organization has been restricted because of overdue payment(s)."}}
OK = {"choices": [{"message": {"content": "{}"}, "finish_reason": "stop"}], "usage": {"prompt_tokens": 10, "completion_tokens": 5}}
_urls = count()


class Hosts:
    """Two hosts, a clock, and what each of them was asked."""

    def __init__(self, second: bool = True) -> None:
        self.now = 1000.0
        self.asked: list[tuple[str, str, str]] = []
        self.waits: list[float | None] = []
        self.first = lambda _r: httpx.Response(200, json=OK)
        self.other = lambda _r: httpx.Response(200, json=OK)
        n = next(_urls)
        other = LlmConfig(base_url=f"https://second-{n}.invalid/v1", api_key="k2", deep_model="big", quick_model="small", provider="second")
        cfg = LlmConfig(
            base_url=f"https://first-{n}.invalid/v1", api_key="k1", deep_model="deep", quick_model="quick",
            second=other if second else None,
        )
        self.llm = Llm(cfg, client=httpx.AsyncClient(transport=httpx.MockTransport(self._answer)), rest=HostRest(lambda: self.now))
        self.budget = RunBudget(run_id="r", agent_id="0xa", tier="research", limits=TIERS["research"])

    def _answer(self, request: httpx.Request) -> httpx.Response:
        who = request.url.host.split("-")[0]
        self.asked.append((who, json.loads(request.content)["model"], request.headers["authorization"]))
        self.waits.append(request.extensions["timeout"]["read"])
        return (self.first if who == "first" else self.other)(request)

    async def ask(self, **kw) -> str:
        return await self.llm.complete(node="n", budget=self.budget, system="s", user="u", **kw)

    @property
    def who(self) -> list[str]:
        return [a[0] for a in self.asked]


@pytest.fixture(autouse=True)
def no_sleep(monkeypatch):
    async def fake(_delay: float) -> None:
        return None

    monkeypatch.setattr(llm_mod.asyncio, "sleep", fake)


async def test_an_unpaid_bill_sends_the_same_question_to_the_second_host_and_the_first_is_asked_again_later():
    h = Hosts()
    h.first = lambda _r: httpx.Response(400, json=ON_HOLD)
    for _ in range(4):
        await h.ask()
    assert h.who == ["first", "second", "second", "second", "second"], "one refusal is asked for, not four"
    assert h.asked[1] == ("second", "small", "Bearer k2")
    assert h.llm.host == HostState("second", "billing")
    assert h.waits[0] == FIRST_WAITS_S, "with somebody standing by, the first is not waited for as long"
    assert [m.provider for m in h.budget.models] == ["second"] * 4, "and what was spent is booked to who was asked"

    h.now += REFUSED_REST_S + 1
    h.first = lambda _r: httpx.Response(200, json=OK)
    await h.ask()
    assert h.who[-1] == "first"
    assert h.llm.host == HostState("first", None)


async def test_a_deep_question_goes_to_the_second_hosts_deep_model():
    h = Hosts()
    h.first = lambda _r: httpx.Response(401, json={"error": {"message": "no"}})
    await h.ask(deep=True)
    assert h.asked[-1][1] == "big"
    assert h.llm.host.trouble == "key"


async def test_without_a_second_host_the_same_reason_comes_back_at_once_and_costs_nothing():
    h = Hosts(second=False)
    h.first = lambda _r: httpx.Response(400, json=ON_HOLD)
    for i in range(3):
        with pytest.raises(ProviderError) as e:
            await h.ask()
        assert (e.value.kind, e.value.status) == ("billing", 400)
        assert "organization_delinquent" in str(e.value)
        assert len(h.asked) == 2, f"the two attempts of the first question, and nothing for the {i + 1}th"
    assert h.llm.host == HostState("none", "billing")
    assert h.budget.model_calls == 0


async def test_a_host_that_answers_nothing_is_left_alone_after_the_second_time_and_longer_each_time():
    h = Hosts(second=False)

    def silent(request: httpx.Request) -> httpx.Response:
        raise httpx.ReadTimeout("timed out", request=request)

    h.first = silent

    async def tries() -> int:
        before = len(h.asked)
        with pytest.raises(ProviderError) as e:
            await h.ask(max_attempts=1)
        assert e.value.kind == "timeout"
        return len(h.asked) - before

    assert [await tries(), await tries(), await tries()] == [1, 1, 0]
    h.now += SILENT_REST_S + 1
    assert [await tries(), await tries()] == [1, 0]
    h.now += SILENT_REST_S + 1
    assert await tries() == 0, "two minutes now"
    h.now += SILENT_REST_S
    h.first = lambda _r: httpx.Response(200, json=OK)
    await h.ask()
    h.first = silent
    assert [await tries(), await tries(), await tries()] == [1, 1, 0], "an answer begins the count anew"


async def test_a_rate_limit_passes_by_itself():
    alone, two = Hosts(second=False), Hosts()
    for h in (alone, two):
        h.first = lambda _r: httpx.Response(429, json={"error": {"code": "rate_limit_exceeded", "message": "slow down"}})
    for _ in range(2):
        with pytest.raises(ProviderError):
            await alone.ask(max_attempts=1)
        await two.ask()
    assert alone.who == ["first", "first"], "asked as before"
    assert two.who == ["first", "second", "second"]


async def test_what_is_wrong_with_the_question_goes_to_nobody_else():
    h = Hosts()
    h.first = lambda _r: httpx.Response(400, json={"error": {"message": "context length exceeded"}})
    for _ in range(2):
        with pytest.raises(ProviderError) as e:
            await h.ask()
        assert e.value.kind == "bad-request"
    assert h.who == ["first", "first"]
    assert h.llm.host == HostState("first", None)


async def test_when_both_refuse_the_first_ones_reason_is_told():
    h = Hosts()
    h.first = lambda _r: httpx.Response(400, json=ON_HOLD)
    h.other = lambda _r: httpx.Response(503, text="down")
    with pytest.raises(ProviderError) as e:
        await h.ask()
    assert e.value.kind == "billing"
    assert h.llm.host == HostState("none", "billing")


async def test_the_second_host_is_asked_within_the_same_budget():
    h = Hosts()
    h.first = lambda _r: httpx.Response(400, json=ON_HOLD)
    h.budget.model_calls = TIERS["research"].max_calls - 1
    await h.ask()
    with pytest.raises(BudgetExceeded):
        await h.ask()


@pytest.mark.parametrize(
    ("status", "code", "kind"),
    [(400, "organization_delinquent", "billing"), (429, "insufficient_quota", "billing"), (402, None, "billing"),
     (429, "rate_limit_exceeded", "rate-limit"), (404, "model_not_found", "no-model"), (400, "model_decommissioned", "no-model")],
)
def test_a_bill_and_a_missing_model_have_a_kind_of_their_own(status, code, kind):
    assert llm_mod._kind_of(status, code) == kind


def _env(monkeypatch, **env):
    for name in ("GROQ_API_KEY", "MERRYMEN_LLM_API_KEY", "OPENAI_API_KEY", "ANTHROPIC_API_KEY", "BRAIN_LLM_SECOND_BASE_URL", "BRAIN_LLM_SECOND_API_KEY"):
        monkeypatch.delenv(name, raising=False)
    for name, value in {"BRAIN_LLM_API_KEY": "own", **env}.items():
        monkeypatch.setenv(name, value)
    return LlmConfig.from_env()


def test_the_second_host_is_named_by_the_operator_and_obeys_the_rule_of_the_first_key(monkeypatch):
    assert _env(monkeypatch).second is None
    two = {"BRAIN_LLM_SECOND_BASE_URL": "https://second.invalid/v1/", "BRAIN_LLM_SECOND_API_KEY": "k2"}
    cfg = _env(monkeypatch, **two)
    assert (cfg.second.base_url, cfg.second.api_key) == ("https://second.invalid/v1", "k2")
    assert (cfg.second.deep_model, cfg.second.quick_model) == (cfg.deep_model, cfg.quick_model)
    # Never the fleet's key, never without a key, never in the clear: then there is only the first.
    assert _env(monkeypatch, **two, GROQ_API_KEY="k2").second is None
    assert _env(monkeypatch, BRAIN_LLM_SECOND_BASE_URL="https://second.invalid/v1").second is None
    assert _env(monkeypatch, **{**two, "BRAIN_LLM_SECOND_BASE_URL": "http://second.invalid/v1"}).second is None


def test_health_says_which_host_answers(monkeypatch):
    class Fake:
        host = HostState("second", "billing")

    monkeypatch.setattr(server_mod, "_llm_cache", Fake())
    said = TestClient(server_mod.app).get("/health").json()
    assert said["model_host"] == {"in_use": "second", "trouble": "billing"}
