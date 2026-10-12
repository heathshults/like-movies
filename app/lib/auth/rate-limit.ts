export interface RateLimiter {
  /** Records an attempt and says whether it is allowed. */
  check(key: string): { allowed: boolean; retryAfterSeconds: number };
  reset(key: string): void;
}

const SWEEP_THRESHOLD = 10_000;

/** In-memory sliding window; fine for one server process. */
export function createRateLimiter({
  max,
  windowMs,
  now = Date.now,
}: {
  max: number;
  windowMs: number;
  now?: () => number;
}): RateLimiter {
  const attempts = new Map<string, number[]>();

  const recent = (key: string, at: number) =>
    (attempts.get(key) ?? []).filter((time) => at - time < windowMs);

  return {
    check(key) {
      const at = now();
      if (attempts.size > SWEEP_THRESHOLD) {
        for (const stale of attempts.keys()) {
          if (recent(stale, at).length === 0) attempts.delete(stale);
        }
      }

      const times = recent(key, at);
      if (times.length >= max) {
        attempts.set(key, times);
        return {
          allowed: false,
          retryAfterSeconds: Math.ceil((times[0] + windowMs - at) / 1000),
        };
      }
      attempts.set(key, [...times, at]);
      return { allowed: true, retryAfterSeconds: 0 };
    },
    reset(key) {
      attempts.delete(key);
    },
  };
}
