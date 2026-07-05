/*
 * Contract Tests - Schemas zod (SPECS §8)
 * Fixtures de respuestas LLM válidas e inválidas, incluyendo casos
 * adversariales: carrera fuera del catálogo, arquetipo inventado, campos rotos.
 */

import { describe, it, expect } from 'vitest';
import { ProfileResponseSchema, ProfileRequestSchema, EmailRequestSchema } from '../../src/lib/schemas';

const validProfile = {
  archetype: 'Analista de Datos',
  why: 'Cuando decidiste "Reviso los logs en silencio", mostraste pensamiento analítico aplicado a problemas.',
  primaryCareer: 'sistemas',
  altCareer: 'industrial',
  realityCheck: 'El primer año es intensivo pero factible. Cálculo y Física son el pilar del inicio.',
  yourReality: null
};

describe('ProfileResponseSchema (guardrail de salida del LLM)', () => {
  it('accepts a valid LLM response', () => {
    expect(ProfileResponseSchema.safeParse(validProfile).success).toBe(true);
  });

  it('rejects a career outside the closed catalog (anti-alucinación)', () => {
    const result = ProfileResponseSchema.safeParse({ ...validProfile, primaryCareer: 'astrofisica' });
    expect(result.success).toBe(false);
  });

  it('rejects an invented archetype outside the closed set', () => {
    const result = ProfileResponseSchema.safeParse({ ...validProfile, archetype: 'Gurú del Código' });
    expect(result.success).toBe(false);
  });

  it('rejects malformed responses with missing fields', () => {
    const result = ProfileResponseSchema.safeParse({ archetype: 'Analista de Datos' });
    expect(result.success).toBe(false);
  });

  it('rejects a why statement too short to cite decisions', () => {
    const result = ProfileResponseSchema.safeParse({ ...validProfile, why: 'ok' });
    expect(result.success).toBe(false);
  });
});

describe('ProfileRequestSchema (frontera de entrada)', () => {
  const validRequest = {
    context: { year: 'estudiando', works: 'si', vibe: 'construir' },
    decisions: [
      {
        scenarioId: 'sys-outage',
        choiceId: 'isolate',
        choiceLabel: 'Propongo aislar el módulo que falla',
        weights: { debugger: 3 },
        elapsedMs: 4200
      }
    ]
  };

  it('accepts a valid request', () => {
    expect(ProfileRequestSchema.safeParse(validRequest).success).toBe(true);
  });

  it('rejects requests without decisions', () => {
    expect(ProfileRequestSchema.safeParse({ ...validRequest, decisions: [] }).success).toBe(false);
  });

  it('rejects weights on unknown dimensions', () => {
    const bad = {
      ...validRequest,
      decisions: [{ ...validRequest.decisions[0], weights: { hacker: 3 } }]
    };
    expect(ProfileRequestSchema.safeParse(bad).success).toBe(false);
  });

  it('rejects an invalid user context', () => {
    const bad = { ...validRequest, context: { year: 'invalid', works: 'maybe', vibe: 'fun' } };
    expect(ProfileRequestSchema.safeParse(bad).success).toBe(false);
  });
});

describe('EmailRequestSchema', () => {
  it('requires explicit consent', () => {
    expect(EmailRequestSchema.safeParse({ name: 'José', email: 'a@b.com', consent: false }).success).toBe(false);
    expect(EmailRequestSchema.safeParse({ name: 'José', email: 'a@b.com', consent: true }).success).toBe(true);
  });

  it('rejects invalid emails', () => {
    expect(EmailRequestSchema.safeParse({ name: 'José', email: 'not-an-email', consent: true }).success).toBe(false);
  });

  it('requires a name', () => {
    expect(EmailRequestSchema.safeParse({ email: 'a@b.com', consent: true }).success).toBe(false);
    expect(EmailRequestSchema.safeParse({ name: 'José', email: 'a@b.com', consent: true }).success).toBe(true);
  });
});
