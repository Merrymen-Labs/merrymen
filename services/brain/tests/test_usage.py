"""
WHAT A RUN COSTS, IN MONEY: today's prices, another host's own, and a line in
the usage log for every run, whatever became of it.
"""

from __future__ import annotations

import json
import logging

import httpx
import pytest

from brain import budget as budget_mod
from brain import server
from brain.budget import PRICES, TIERS, RunBudget, persist_usage, price_of
from brain.graph import BrainGraph
from brain.llm import ProviderError
from tests.test_trader_flow import FLOW, MARKET, _Recorder, _request


@pytest.fixture(autouse=True)
def usage(monkeypatch, tmp_path):
    monkeypatch.setenv("BRAIN_USAGE_LOG", str(tmp_path / "usage.jsonl"))
    monkeypatch.delenv("BRAIN_MODEL_PRICES", raising=False)
    budget_mod._say_unpriced.cache_clear()
    budget_mod._own_prices.cache_clear()
    return lambda: [json.loads(line) for line in (tmp_path / "usage.jsonl").read_text().splitlines()]


# ── the prices ─────────────────────────────────────────────────────────────


def test_the_two_models_every_decision_is_made_with_cost_what_their_host_asks_today():
    # console.groq.com/docs/models, 25 December 2026.
    assert PRICES["openai/gpt-oss-120b"] == (0.33, 0.71)
    assert PRICES["openai/gpt-oss-20b"] == (0.17, 0.36)
    assert price_of("openai/gpt-oss-120b", 1_000_000, 1_000_000) == pytest.approx(1.04)


def test_another_host_has_its_own_price_for_the_same_model(monkeypatch):
    monkeypatch.setenv("BRAIN_MODEL_PRICES", "second:openai/gpt-oss-120b=0.04/0.19, small:8b = 0/0")
    million = 1_000_000
    assert price_of("openai/gpt-oss-120b", million, million, "second") == pytest.approx(0.23)
    assert price_of("openai/gpt-oss-120b", million, million, "groq") == pytest.approx(1.04)
    # A colon in the model's own name is part of the name.
    assert price_of("small:8b", million, million, "groq") == 0.0
    b = RunBudget("r", "a", "pulse", TIERS["pulse"])
    b.record("n", "second", "openai/gpt-oss-120b", million, 0)
    assert b.usd == pytest.approx(0.04)


@pytest.mark.parametrize("entry", ["gpt", "gpt=1", "gpt=a/b", "gpt=-1/2", "=1/2", "gpt=nan/1", "gpt=1e9/1"])
def test_a_price_nobody_can_read_is_said_and_left_out(monkeypatch, caplog, entry):
    monkeypatch.setenv("BRAIN_MODEL_PRICES", f"{entry},openai/gpt-oss-20b=1/1")
    with caplog.at_level(logging.WARNING):
        assert price_of("openai/gpt-oss-20b", 1_000_000, 0) == 1.0
    assert "is not model=in/out" in caplog.text


def test_a_model_without_a_price_counts_as_nothing_and_that_is_said_once(caplog):
    with caplog.at_level(logging.WARNING):
        assert price_of("somebody/new-model", 5_000, 5_000, "groq") == 0.0
        assert price_of("somebody/new-model", 5_000, 5_000, "groq") == 0.0
    assert caplog.text.count("none is known for somebody/new-model at groq") == 1


# ── the usage log ──────────────────────────────────────────────────────────


class _Away(_Recorder):
    """Every lens answers and is paid for; the host is gone when the decision itself is asked."""

    async def complete(self, **call):
        if call["node"] == "portfolio-manager":
            raise ProviderError("503 server", kind="server", status=503)
        return await super().complete(**call)


async def _decide(monkeypatch, llm):
    monkeypatch.setenv("BRAIN_TOKEN", "t")
    monkeypatch.setenv("BRAIN_MODEL_PRICES", "offline=100/100")
    monkeypatch.setattr(server, "_llm_cache", None)
    monkeypatch.setattr(server, "_graph_cache", BrainGraph(llm))
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=server.app), base_url="http://brain") as c:
        r = await c.post("/v1/decide", json=_request({**MARKET, "trader-flow": FLOW}).model_dump(), headers={"Authorization": "Bearer t"})
    return r.json()


async def test_a_run_that_ends_in_a_refusal_is_written_down_with_what_it_spent(monkeypatch, usage):
    body = await _decide(monkeypatch, _Away())
    assert body["ok"] is False and body["refusal"]["reason"] == "provider-unavailable"
    (row,) = usage()
    assert row["outcome"] == "refused:provider-unavailable"
    assert row["model_calls"] == body["refusal"]["cost"]["model_calls"] > 0
    assert row["usd"] == body["refusal"]["cost"]["usd"] > 0


async def test_and_so_is_a_decision(monkeypatch, usage):
    body = await _decide(monkeypatch, _Recorder())
    assert body["ok"] is True
    (row,) = usage()
    assert (row["outcome"], row["usd"], row["tokens_in"]) == ("decision", body["decision"]["cost"]["usd"], body["decision"]["cost"]["tokens_in"])
    assert row["usd"] > 0


def test_the_log_keeps_its_last_two_pieces_and_does_not_grow_for_ever(monkeypatch, tmp_path):
    monkeypatch.setattr(budget_mod, "USAGE_LOG_MAX_BYTES", 2_000)
    for i in range(60):
        persist_usage(RunBudget(f"r{i}", "a", "pulse", TIERS["pulse"]), outcome="decision")
    pieces = sorted(p.name for p in tmp_path.iterdir())
    assert pieces == ["usage.jsonl", "usage.jsonl.1"]
    assert all(p.stat().st_size < 2_500 for p in tmp_path.iterdir())
    assert json.loads((tmp_path / "usage.jsonl").read_text().splitlines()[-1])["run_id"] == "r59"
