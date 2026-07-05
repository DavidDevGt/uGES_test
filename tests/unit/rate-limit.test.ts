/*
 * Unit Tests - Rate Limiter (guardrail de costo, SPECS §5.2.5)
 */

import { describe, it, expect, vi, afterEach } from 'vitest';
import { createRateLimiter } from '../../src/lib/rate-limit';
import { maskEmail } from '../../src/lib/validation';

afterEach(() => {
  vi.useRealTimers();
});

describe('createRateLimiter', () => {
  it('allows requests under the limit', () => {
    const limiter = createRateLimiter(3, 60_000);

    expect(limiter.check('ip-1')).toBe(true);
    expect(limiter.check('ip-1')).toBe(true);
    expect(limiter.check('ip-1')).toBe(true);
  });

  it('blocks requests over the limit', () => {
    const limiter = createRateLimiter(2, 60_000);

    limiter.check('ip-1');
    limiter.check('ip-1');
    expect(limiter.check('ip-1')).toBe(false);
  });

  it('tracks each client independently', () => {
    const limiter = createRateLimiter(1, 60_000);

    expect(limiter.check('ip-1')).toBe(true);
    expect(limiter.check('ip-2')).toBe(true);
    expect(limiter.check('ip-1')).toBe(false);
  });

  it('resets the bucket after the window expires', () => {
    vi.useFakeTimers();
    const limiter = createRateLimiter(1, 60_000);

    expect(limiter.check('ip-1')).toBe(true);
    expect(limiter.check('ip-1')).toBe(false);

    vi.advanceTimersByTime(61_000);
    expect(limiter.check('ip-1')).toBe(true);
  });

  it('cleans up expired buckets once the map grows past the threshold', () => {
    vi.useFakeTimers();
    const limiter = createRateLimiter(1, 1_000);

    for (let i = 0; i <= 10_000; i++) {
      limiter.check(`ip-${i}`);
    }

    // Todos los buckets expiran; el siguiente check dispara la limpieza y sigue funcionando
    vi.advanceTimersByTime(2_000);
    expect(limiter.check('nuevo')).toBe(true);
    expect(limiter.check('ip-1')).toBe(true);
  });
});

describe('maskEmail', () => {
  it('masks the local part keeping the domain', () => {
    expect(maskEmail('josue@example.com')).toBe('j***@example.com');
  });

  it('never throws on malformed input', () => {
    expect(maskEmail('not-an-email')).toBe('***');
    expect(maskEmail('')).toBe('***');
  });
});
