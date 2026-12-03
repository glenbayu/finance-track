type RateLimitOptions = {
  limit: number;
  windowMs: number;
  now?: number;
};

export type RateLimitResult = {
  allowed: boolean;
  retryAfterSec: number;
};

const MAX_TRACKED_KEYS = 1000;
const requestBuckets = new Map<string, number[]>();

function pruneStaleBuckets(cutoffWindowMs: number, now: number) {
  for (const [key, timestamps] of requestBuckets.entries()) {
    const fresh = timestamps.filter((ts) => now - ts < cutoffWindowMs);
    if (fresh.length === 0) {
      requestBuckets.delete(key);
    } else if (fresh.length !== timestamps.length) {
      requestBuckets.set(key, fresh);
    }
  }
}

export function checkRateLimit(key: string, options: RateLimitOptions): RateLimitResult {
  const now = options.now ?? Date.now();
  const { limit, windowMs } = options;

  if (requestBuckets.size > MAX_TRACKED_KEYS) {
    pruneStaleBuckets(windowMs, now);
  }

  const existing = requestBuckets.get(key) ?? [];
  const active = existing.filter((ts) => now - ts < windowMs);

  if (active.length >= limit) {
    const oldest = active[0] ?? now;
    const retryAfterMs = Math.max(1000, windowMs - (now - oldest));
    requestBuckets.set(key, active);
    return {
      allowed: false,
      retryAfterSec: Math.ceil(retryAfterMs / 1000),
    };
  }

  active.push(now);
  requestBuckets.set(key, active);
  return {
    allowed: true,
    retryAfterSec: 0,
  };
}
