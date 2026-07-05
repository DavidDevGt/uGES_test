/*
 * Unit Tests - PostHog server-side lead capture
 * Verifica: no-op sin clave, identificación del lead ($set) con clave,
 * propiedades condicionales y que un fallo del cliente nunca se propaga.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const { captureMock, flushMock, ctorMock } = vi.hoisted(() => ({
  captureMock: vi.fn(),
  flushMock: vi.fn(),
  ctorMock: vi.fn()
}));

vi.mock('posthog-node', () => ({
  // función (no arrow) para poder instanciarse con `new`
  PostHog: ctorMock.mockImplementation(function () {
    return {
      capture: captureMock,
      flush: flushMock,
      shutdown: vi.fn().mockResolvedValue(undefined)
    };
  })
}));

// Import dinámico tras configurar el mock; se re-importa por test para resetear el cliente memoizado
async function loadModule() {
  vi.resetModules();
  return import('../../src/lib/posthog-server');
}

describe('captureLead', () => {
  beforeEach(() => {
    captureMock.mockReset();
    flushMock.mockReset().mockResolvedValue(undefined);
    ctorMock.mockClear();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('is a no-op when no PostHog key is configured', async () => {
    vi.stubEnv('PUBLIC_POSTHOG_KEY', '');
    const { captureLead } = await loadModule();

    await captureLead('ana@example.com', { name: 'Ana' });

    expect(ctorMock).not.toHaveBeenCalled();
    expect(captureMock).not.toHaveBeenCalled();
  });

  it('identifies the lead with $set and flushes when a key is present', async () => {
    vi.stubEnv('PUBLIC_POSTHOG_KEY', 'phc_test');
    const { captureLead } = await loadModule();

    await captureLead('ana@example.com', {
      name: 'Ana Pérez',
      archetype: 'Constructor de Sistemas',
      primaryCareer: 'sistemas',
      altCareer: 'industrial'
    });

    expect(captureMock).toHaveBeenCalledTimes(1);
    const arg = captureMock.mock.calls[0][0];
    expect(arg.distinctId).toBe('ana@example.com');
    expect(arg.event).toBe('lead_captured');
    expect(arg.properties.source).toBe('email_gate');
    expect(arg.properties.$set).toMatchObject({
      email: 'ana@example.com',
      name: 'Ana Pérez',
      consent: true,
      archetype: 'Constructor de Sistemas',
      primary_career: 'sistemas',
      alt_career: 'industrial'
    });
    expect(flushMock).toHaveBeenCalledTimes(1);
  });

  it('omits optional profile fields from $set when absent', async () => {
    vi.stubEnv('PUBLIC_POSTHOG_KEY', 'phc_test');
    const { captureLead } = await loadModule();

    await captureLead('ana@example.com', { name: 'Ana' });

    const setProps = captureMock.mock.calls[0][0].properties.$set;
    expect(setProps).toEqual({ email: 'ana@example.com', name: 'Ana', consent: true });
    expect('archetype' in setProps).toBe(false);
    expect('primary_career' in setProps).toBe(false);
  });

  it('never throws if the PostHog client fails', async () => {
    vi.stubEnv('PUBLIC_POSTHOG_KEY', 'phc_test');
    flushMock.mockRejectedValue(new Error('network down'));
    const { captureLead } = await loadModule();

    await expect(captureLead('ana@example.com', { name: 'Ana' })).resolves.toBeUndefined();
  });
});
