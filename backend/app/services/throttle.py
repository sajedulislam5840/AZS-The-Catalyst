"""A tiny in-memory sliding-window counter (fine for a single Render instance)."""
import time
from collections import defaultdict, deque
from typing import Deque, Dict, Optional


class Throttle:
    def __init__(self, limit: int, window_seconds: float):
        self.limit = limit
        self.window = window_seconds
        self._hits: Dict[str, Deque[float]] = defaultdict(deque)

    def _trim(self, key: str, now: float) -> Deque[float]:
        if key not in self._hits and len(self._hits) >= 10000:
            self._hits = defaultdict(deque, {
                k: hits for k, hits in self._hits.items()
                if hits and now - hits[-1] <= self.window
            })
            if len(self._hits) >= 10000:
                from fastapi import HTTPException
                raise HTTPException(429, "Please try again later.")
        q = self._hits[key]
        while q and now - q[0] > self.window:
            q.popleft()
        return q

    def wait_seconds(self, key: str, now: Optional[float] = None) -> int:
        """0 if another attempt is allowed, otherwise seconds to wait."""
        now = time.monotonic() if now is None else now
        q = self._trim(key, now)
        if len(q) < self.limit:
            return 0
        return max(1, int(self.window - (now - q[0])) + 1)

    def record(self, key: str, now: Optional[float] = None) -> None:
        now = time.monotonic() if now is None else now
        self._trim(key, now).append(now)

    def clear(self, key: Optional[str] = None) -> None:
        if key is None:
            self._hits.clear()
        else:
            self._hits.pop(key, None)

    def consume(self, key: str) -> None:
        from fastapi import HTTPException
        wait = self.wait_seconds(key)
        if wait:
            raise HTTPException(429, "Please try again later.", headers={"Retry-After": str(wait)})
        self.record(key)
