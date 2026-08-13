/**
 * Simple in-memory rate limit for admin test pushes (per process).
 */

const hits = new Map<string, number[]>();

export function checkPushRateLimit(
  adminUserId: string,
  opts: { windowMs?: number; max?: number } = {},
): { allowed: true } | { allowed: false; retryAfterSec: number } {
  const windowMs = opts.windowMs ?? 60_000;
  const max = opts.max ?? 5;
  const now = Date.now();
  const recent = (hits.get(adminUserId) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= max) {
    const oldest = recent[0] ?? now;
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000)),
    };
  }
  recent.push(now);
  hits.set(adminUserId, recent);
  return { allowed: true };
}
