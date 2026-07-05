/*
 * Rate Limiter - Pure Function Factory
 * Best-effort por instancia: en serverless cada instancia tiene su propio Map
 * (protege contra abuso por ráfaga, que es el vector real de costo LLM).
 * Productización con múltiples instancias → mover a Redis/Upstash.
 */

interface Bucket {
  count: number;
  reset: number;
}

const CLEANUP_THRESHOLD = 10_000;

export interface RateLimiter {
  check(key: string): boolean;
}

export function createRateLimiter(limit: number, windowMs: number): RateLimiter {
  const buckets = new Map<string, Bucket>();

  return {
    check(key: string): boolean {
      const now = Date.now();

      if (buckets.size > CLEANUP_THRESHOLD) {
        for (const [k, bucket] of buckets) {
          if (bucket.reset < now) buckets.delete(k);
        }
      }

      const entry = buckets.get(key);
      if (!entry || entry.reset < now) {
        buckets.set(key, { count: 1, reset: now + windowMs });
        return true;
      }

      if (entry.count >= limit) return false;

      entry.count++;
      return true;
    }
  };
}
