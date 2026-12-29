"""
THE CEILING EXISTS BEFORE THE FIRST CALL.

On 2026-08-31 a background feature nobody had switched on consumed an entire
200,000-token daily allowance (195,881 used) on a shared house key, and the
first person to notice was a user whose chat had stopped working. Nothing
counted. The only defences were an interval timer, a step cap, and flags
defaulting off — three ways of hoping.

So this module is written before any node that calls a model, and every call
goes through it. It is not telemetry. A call that would breach the ceiling does
not happen: `spend()` raises, the run returns a typed refusal, and the partial
cost is still reported. A truncated decision is not a cheaper decision, it is a
wrong one, so the run refuses rather than returning what it managed to think.

PER-AGENT CONCURRENCY IS ONE. Not a performance choice — two runs for the same
agent would double its spend against a shared allowance while producing two
decisions that disagree, and the trigger layer cannot dedupe what it cannot see.
"""

from __future__ import annotations

import asyncio
import json
import logging
import os
import time
from dataclasses import dataclass, field
from functools import lru_cache
from pathlib import Path

from .schemas import Cost, ModelUse, Tier

log = logging.getLogger(__name__)


class BudgetExceeded(RuntimeError):
    """The ceiling was reached. Carries what had been spent when it happened."""

    def __init__(self, detail: str, spent: Cost) -> None:
        super().__init__(detail)
        self.detail = detail
        self.spent = spent


@dataclass(frozen=True)
class TierLimits:
    """
    What a tier is ALLOWED, not what it is expected to use.

    The numbers come from counting upstream's graph rather than from taste:
    a full committee run is 16-41 model calls depending on debate depth. These
    ceilings sit above the expected shape and below anything pathological.
    """

    max_calls: int
    max_tokens: int
    #: Wall-clock ceiling. "No 60-second Brain calls" — a decision that takes
    #: longer than this is not late, it is stuck, and the trigger that woke it
    #: will fire again.
    max_seconds: float


TIERS: dict[Tier, TierLimits] = {
    # Triage. Is this even worth thinking about?
    "pulse": TierLimits(max_calls=4, max_tokens=30_000, max_seconds=25.0),
    # The working tier: analysts, one debate round, a manager, a decision.
    "research": TierLimits(max_calls=24, max_tokens=200_000, max_seconds=55.0),
    # Full committee. Reachable, but never the default.
    "deep": TierLimits(max_calls=45, max_tokens=500_000, max_seconds=110.0),
    # The market desk: one reasoned read for a group chat, and at most one retry
    # of an answer that would not validate. NOT a decision tier — `DecideTier`
    # keeps `/v1/decide` from naming it.
    "desk": TierLimits(max_calls=2, max_tokens=12_000, max_seconds=20.0),
}

#: USD per 1M tokens, in and out, by model: the public list of the house's host
#: (https://console.groq.com/docs/models) as it read on 25 December 2026. Input
#: the host has seen before is charged at half there, so a sum made from here is
#: at most too high. The worker keeps the same list for its own questions
#: (worker/src/model-prices.ts), and its test compares the two.
PRICES: dict[str, tuple[float, float]] = {
    "openai/gpt-oss-120b": (0.33, 0.71),
    "openai/gpt-oss-20b": (0.17, 0.36),
    "qwen/qwen3.8-27b": (0.80, 4.00),
    # No longer on that list; the last price each of them had there.
    "llama-3.3-70b-versatile": (0.59, 0.79),
    "llama-3.1-8b-instant": (0.05, 0.08),
    "moonshotai/kimi-k2-instruct-0905": (1.00, 3.00),
    "qwen/qwen3-32b": (0.29, 0.59),
}


@lru_cache(maxsize=4)
def _own_prices(raw: str) -> dict[str, tuple[float, float]]:
    """
    WHAT ANOTHER HOST ASKS FOR THE SAME MODEL: `BRAIN_MODEL_PRICES`, a list with
    commas of `model=in/out`, or of `provider:model=in/out` for one host alone
    (`second:openai/gpt-oss-120b=0.04/0.19`). An entry nobody can read is said
    and left out.
    """
    own: dict[str, tuple[float, float]] = {}
    for entry in filter(None, (e.strip() for e in raw.split(","))):
        name, _, price = entry.rpartition("=")
        try:
            tin, tout = (float(p) for p in price.split("/"))
            if not name.strip() or not (0 <= tin < 1000 and 0 <= tout < 1000):
                raise ValueError(entry)
        except ValueError:
            log.warning("prices: %r in BRAIN_MODEL_PRICES is not model=in/out", entry[:80])
            continue
        own[name.strip()] = (tin, tout)
    return own


@lru_cache(maxsize=64)
def _say_unpriced(provider: str, model: str) -> None:
    """Once for each model: a sum with a call in it that counts as nothing reads too low."""
    log.warning("prices: none is known for %s at %s, so its calls count as nothing; set BRAIN_MODEL_PRICES", model, provider)


def price_of(model: str, tokens_in: int, tokens_out: int, provider: str = "") -> float:
    own = _own_prices(os.getenv("BRAIN_MODEL_PRICES", ""))
    rate = own.get(f"{provider}:{model}") or own.get(model) or PRICES.get(model)
    if rate is None:
        _say_unpriced(provider, model)
        return 0.0
    return (tokens_in / 1_000_000) * rate[0] + (tokens_out / 1_000_000) * rate[1]


@dataclass
class RunBudget:
    """
    One run's allowance, and the record of what it actually spent.

    Mutable on purpose: it is threaded through every node so the accounting is
    the same object the ceiling is checked against. Two objects would drift.
    """

    run_id: str
    agent_id: str
    tier: Tier
    limits: TierLimits
    started_at: float = field(default_factory=time.monotonic)

    model_calls: int = 0
    tokens_in: int = 0
    tokens_out: int = 0
    usd: float = 0.0
    models: list[ModelUse] = field(default_factory=list)
    #: Per-node call counts, so an ablation can say WHERE the tokens went.
    by_node: dict[str, int] = field(default_factory=dict)
    by_node_tokens: dict[str, int] = field(default_factory=dict)

    @classmethod
    def spent(cls, run_id: str, agent_id: str, tier: Tier, cost: Cost, started_at: float) -> RunBudget:
        """A run that is over, as its own answer says what it cost."""
        return cls(
            run_id, agent_id, tier, TIERS[tier], started_at,
            model_calls=cost.model_calls, tokens_in=cost.tokens_in, tokens_out=cost.tokens_out, usd=cost.usd,
        )

    @property
    def elapsed(self) -> float:
        return time.monotonic() - self.started_at

    def cost(self) -> Cost:
        return Cost(
            model_calls=self.model_calls,
            tokens_in=self.tokens_in,
            tokens_out=self.tokens_out,
            usd=round(self.usd, 6),
        )

    def check_before(self, node: str) -> None:
        """
        Refuse the NEXT call if it cannot be afforded. Checked before, not after.

        Checking afterwards is how you discover the ceiling by breaching it.
        """
        if self.model_calls >= self.limits.max_calls:
            raise BudgetExceeded(
                f"{self.tier} allows {self.limits.max_calls} model calls and {node} would be "
                f"number {self.model_calls + 1}",
                self.cost(),
            )
        if self.tokens_in + self.tokens_out >= self.limits.max_tokens:
            raise BudgetExceeded(
                f"{self.tier} allows {self.limits.max_tokens} tokens and {node} would exceed it "
                f"(spent {self.tokens_in + self.tokens_out})",
                self.cost(),
            )
        if self.elapsed >= self.limits.max_seconds:
            raise BudgetExceeded(
                f"{self.tier} allows {self.limits.max_seconds}s and {node} would start at "
                f"{self.elapsed:.1f}s",
                self.cost(),
            )

    def record(self, node: str, provider: str, model: str, tin: int, tout: int) -> None:
        self.model_calls += 1
        self.tokens_in += tin
        self.tokens_out += tout
        self.usd += price_of(model, tin, tout, provider)
        self.models.append(ModelUse(node=node, provider=provider, model=model))
        self.by_node[node] = self.by_node.get(node, 0) + 1
        self.by_node_tokens[node] = self.by_node_tokens.get(node, 0) + tin + tout


class AgentConcurrency:
    """
    ONE RUN PER AGENT AT A TIME.

    A second concurrent run for one agent doubles its spend against a shared
    allowance and produces two decisions that can disagree — and whichever
    lands second silently wins. The lock is per-agent rather than global so one
    slow agent cannot stall the fleet.
    """

    def __init__(self) -> None:
        self._locks: dict[str, asyncio.Lock] = {}

    def lock_for(self, agent_id: str) -> asyncio.Lock:
        lock = self._locks.get(agent_id)
        if lock is None:
            lock = asyncio.Lock()
            self._locks[agent_id] = lock
        return lock


def desk_concurrency_from_env(env: dict[str, str] | None = None) -> int:
    """`BRAIN_DESK_CONCURRENCY`, default 2, clamped to 1..8. Garbage is the default."""
    raw = (os.environ if env is None else env).get("BRAIN_DESK_CONCURRENCY", "")
    try:
        n = int(raw)
    except ValueError:
        return 2
    return max(1, min(8, n))


class DeskSlots:
    """
    HOW MANY MARKET READS MAY BE IN FLIGHT, ACROSS EVERY AGENT. Refuses; never queues.

    Global rather than per-agent, unlike `AgentConcurrency`, because the thing it
    protects is the shared provider allowance and not one agent's coherence: a
    busy group chat can ask a dozen agents the same question at once, and every
    one of those reads costs the same quota the trading decisions run on.

    INDEPENDENT OF THE DECISION LOCK, by construction — it is a different object
    that `/v1/decide` never touches. A read must never delay a trade decision,
    and a decision in flight is no reason to leave a question unanswered.

    A counter rather than an `asyncio.Semaphore`: nothing ever waits on it, so
    there is nothing for a semaphore to add, and a semaphore made at import time
    can bind itself to whichever event loop first waits on it.
    """

    def __init__(self, limit: int) -> None:
        self.limit = limit
        self.in_flight = 0

    def try_acquire(self) -> bool:
        # No await between the check and the increment, so on one event loop
        # this cannot race.
        if self.in_flight >= self.limit:
            return False
        self.in_flight += 1
        return True

    def release(self) -> None:
        self.in_flight = max(0, self.in_flight - 1)


#: The usage log is kept in two pieces of this size at most, the older one as
#: `….1`: a file that only grows ends as a full disk.
USAGE_LOG_MAX_BYTES = 10_000_000


def usage_log_path() -> Path:
    return Path(os.getenv("BRAIN_USAGE_LOG", "brain-usage.jsonl"))


def persist_usage(budget: RunBudget, outcome: str, detail: str = "") -> None:
    """
    Append what this run spent, whatever became of it.

    A REFUSED run is logged too, and that is the point: the runs that produced
    nothing are exactly the ones an unmetered system loses track of, and they
    cost the same as the ones that worked.
    """
    row = {
        "at": int(time.time()),
        "run_id": budget.run_id,
        "agent_id": budget.agent_id,
        "tier": budget.tier,
        "outcome": outcome,
        "detail": detail,
        "model_calls": budget.model_calls,
        "tokens_in": budget.tokens_in,
        "tokens_out": budget.tokens_out,
        "usd": round(budget.usd, 6),
        "seconds": round(budget.elapsed, 3),
        "by_node": budget.by_node,
        "by_node_tokens": budget.by_node_tokens,
    }
    try:
        path = usage_log_path()
        path.parent.mkdir(parents=True, exist_ok=True)
        if path.exists() and path.stat().st_size > USAGE_LOG_MAX_BYTES:
            path.replace(path.with_name(f"{path.name}.1"))
        with path.open("a", encoding="utf-8") as fh:
            fh.write(json.dumps(row) + "\n")
    except OSError:
        # Never let the accounting write take a decision down — but this is the
        # one failure that must be loud, because an unmeasured run is how the
        # original incident stayed invisible.
        print(f"[brain] WARNING: could not persist usage for {budget.run_id}")
