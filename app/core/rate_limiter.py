import math
import threading
import time
from collections import OrderedDict, deque


class SlidingWindowRateLimiter:
    """Thread-safe, bounded-memory per-client sliding-window rate limiter."""

    def __init__(self, max_requests: int, window_seconds: int, max_clients: int = 10_000):
        self.max_requests = max(1, int(max_requests))
        self.window_seconds = max(1, int(window_seconds))
        self.max_clients = max(100, int(max_clients))
        self._lock = threading.Lock()
        self._buckets: OrderedDict[str, deque] = OrderedDict()

    def check(self, client_key: str) -> tuple[bool, int, int]:
        """
        Records a request for `client_key` if within budget.

        Returns:
            (allowed, remaining, reset_after_seconds)
        """
        now = time.monotonic()
        cutoff = now - self.window_seconds

        with self._lock:
            bucket = self._buckets.get(client_key)
            if bucket is None:
                if len(self._buckets) >= self.max_clients:
                    self._evict_oldest(cutoff)
                bucket = deque()
                self._buckets[client_key] = bucket
            else:
                self._buckets.move_to_end(client_key)

            while bucket and bucket[0] <= cutoff:
                bucket.popleft()

            if len(bucket) >= self.max_requests:
                reset_after = max(1, math.ceil(bucket[0] + self.window_seconds - now))
                return False, 0, reset_after

            bucket.append(now)
            remaining = self.max_requests - len(bucket)
            reset_after = max(1, math.ceil(bucket[0] + self.window_seconds - now))
            return True, remaining, reset_after

    def _evict_oldest(self, cutoff: float) -> None:
        """Evicts expired buckets first, then the least-recently-used entry."""
        stale_keys = [
            key for key, timestamps in self._buckets.items()
            if not timestamps or timestamps[-1] <= cutoff
        ]
        for key in stale_keys:
            del self._buckets[key]

        while len(self._buckets) >= self.max_clients:
            self._buckets.popitem(last=False)
