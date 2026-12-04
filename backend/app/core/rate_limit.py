"""In-memory thread-safe rate limiter (rules.md section 4: Rate-limit login and AI endpoints)."""

import threading
import time
from collections import defaultdict

from fastapi import Request

from app.core.config import get_settings
from app.core.errors import AppError


def get_client_ip(request: Request) -> str:
    """Client IP; X-Forwarded-For is only trusted when TRUST_PROXY_HEADERS is on."""
    client_ip = request.client.host if request.client else "127.0.0.1"
    if get_settings().trust_proxy_headers:
        forwarded_for = request.headers.get("X-Forwarded-For")
        if forwarded_for:
            client_ip = forwarded_for.split(",")[0].strip()
    return client_ip


class RateLimiter:
    """Sliding-window in-memory rate limiter per client key.

    Usage::

        login_rate_limiter = RateLimiter(max_requests=5, window_seconds=60)

        @router.post("/login", dependencies=[Depends(login_rate_limiter)])
        def login(...):
            ...

    It can also be driven manually, which is what the login endpoint needs so
    that only failed attempts are counted::

        key = limiter.client_key(request, email)
        limiter.check(key)      # raises 429 when too many failures are on record
        limiter.record(key)     # called only when the attempt failed
        limiter.clear(key)      # called after a success
    """

    def __init__(
        self,
        max_requests: int = 5,
        window_seconds: int = 60,
        name: str = "rate_limit",
    ) -> None:
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self.name = name
        self._history: dict[str, list[float]] = defaultdict(list)
        self._lock = threading.Lock()

    def client_key(self, request: Request, scope: str = "") -> str:
        """Build a limiter key from the client IP, optionally scoped further.

        Scoping by email keeps one user's failed attempts from locking out
        everyone else behind the same NAT or shared machine.
        """
        ip = get_client_ip(request)
        return f"{ip}|{scope.strip().lower()}" if scope.strip() else ip

    def _prune(self, key: str, now: float) -> list[float]:
        window_start = now - self.window_seconds
        return [ts for ts in self._history.get(key, []) if ts > window_start]

    def check(self, key: str) -> None:
        """Raise 429 when the key is over the limit. Does not record anything."""
        now = time.time()
        with self._lock:
            valid_timestamps = self._prune(key, now)
            if valid_timestamps:
                self._history[key] = valid_timestamps
            else:
                self._history.pop(key, None)
            if len(valid_timestamps) >= self.max_requests:
                earliest = valid_timestamps[0]
                retry_after = max(1, int(self.window_seconds - (now - earliest)))
                raise AppError(
                    "RATE_LIMIT_EXCEEDED",
                    f"Too many requests. Please try again in {retry_after} seconds.",
                    status_code=429,
                    details={"retry_after_seconds": retry_after, "limit": self.max_requests},
                )

    def record(self, key: str) -> None:
        """Record one attempt for the key."""
        now = time.time()
        with self._lock:
            valid_timestamps = self._prune(key, now)
            valid_timestamps.append(now)
            self._history[key] = valid_timestamps
            if len(self._history) > 1000:
                window_start = now - self.window_seconds
                stale_keys = [
                    existing
                    for existing, timestamps in self._history.items()
                    if not any(ts > window_start for ts in timestamps)
                ]
                for stale_key in stale_keys:
                    self._history.pop(stale_key, None)

    def clear(self, key: str) -> None:
        """Forget the history for the key, for example after a successful login."""
        with self._lock:
            self._history.pop(key, None)

    def __call__(self, request: Request) -> None:
        client_ip = get_client_ip(request)
        self.check(client_ip)
        self.record(client_ip)

    def reset(self) -> None:
        """Clear rate limit history (used in unit tests)."""
        with self._lock:
            self._history.clear()
