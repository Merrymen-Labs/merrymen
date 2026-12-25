"""
WHEN A MODEL HOST IS LEFT ALONE, AND WHO ANSWERS MEANWHILE.

Every agent that reasons does it on one host, with one key and one bill. The
day that host refuses, none of them has a decision. Two rules for that day, the
same two the worker keeps for its own calls (worker/src/model-hosts.ts):

A HOST THAT REFUSED IS LEFT ALONE for a while, then asked once more by itself.
A bill, a key or a missing model does not mend between two reviews, and a host
that answers nothing costs the whole time a decision has. Until then the caller
hears what it said last, at once and for nothing.

A SECOND HOST STANDS IN, if the operator names one (`BRAIN_LLM_SECOND_*`, see
`LlmConfig.from_env`). It is asked the same question under the same budget, and
its answer goes through the same schema.

Which of them answers, and what is wrong with the first, goes back with every
decision (`HostState`), so that the worker can put it into the heartbeat.
"""

from __future__ import annotations

import time
from collections.abc import Callable
from dataclasses import dataclass
from typing import Any

#: What a kind of `ProviderError` says of the HOST, in the heartbeat's words
#: (worker/src/fleet-wrong.ts WRONG_WHY.model). A kind that is not here was
#: about one question, and the next one may well be answered.
TROUBLE: dict[str, str] = {
    "billing": "billing",
    "auth": "key",
    "config": "key",
    "no-model": "missing",
    "rate-limit": "limit",
    "server": "unreachable",
    "timeout": "unreachable",
    "network": "unreachable",
}

#: After a refusal that waiting does not mend.
REFUSED_REST_S = 600.0
#: After the second failure in a row to answer at all; doubled with each more.
SILENT_REST_S = 60.0
SILENT_REST_MAX_S = 900.0
#: After a rate limit, and only while another host can answer. Alone, a host is
#: asked again as before.
LIMIT_REST_S = 30.0

_REFUSED = frozenset({"billing", "auth", "no-model"})
_SILENT = frozenset({"server", "timeout", "network"})


@dataclass
class _Rest:
    until: float
    silent: int
    said: Any


@dataclass
class HostState:
    """`in_use`: "first", "second" or "none". `trouble`: the first host's, or None."""

    in_use: str = "first"
    trouble: str | None = None


class HostRest:
    """How long each host and model is left alone. One process, one event loop."""

    def __init__(self, now: Callable[[], float] = time.monotonic) -> None:
        self._now = now
        self._rests: dict[tuple[str, str], _Rest] = {}

    def said(self, base_url: str, model: str) -> Any | None:
        """What this host said last, while it is left alone; None when it may be asked."""
        rest = self._rests.get((base_url, model))
        return rest.said if rest is not None and rest.until > self._now() else None

    def answered(self, base_url: str, model: str) -> None:
        self._rests.pop((base_url, model), None)

    def refused(self, base_url: str, model: str, kind: str, said: Any, *, another_answers: bool) -> float:
        """Remember it. Returns for how many seconds the host is left alone, 0 for not at all."""
        before = self._rests.get((base_url, model))
        silent = (before.silent if before else 0) + 1 if kind in _SILENT else 0
        if kind in _REFUSED:
            rest = REFUSED_REST_S
        elif silent > 1:
            rest = min(SILENT_REST_S * 2 ** (silent - 2), SILENT_REST_MAX_S)
        elif kind == "rate-limit" and another_answers:
            rest = LIMIT_REST_S
        else:
            rest = 0.0
        if rest == 0.0 and silent == 0:
            self.answered(base_url, model)
        else:
            self._rests[(base_url, model)] = _Rest(self._now() + rest if rest else 0.0, silent, said)
        return rest
