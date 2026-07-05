/*
 * Schemas compartidos (zod) - Contratos de datos de SPECS §4
 * Se usan en la frontera de entrada (request) Y de salida del LLM (guardrail
 * anti-alucinación: carreras y arquetipos validados contra enums cerrados).
 */

import { z } from 'zod';
import { ACADEMIC_YEARS, WORKING_STATUSES, VIBES, DIMENSIONS, CAREER_IDS, ARCHETYPES } from '../domain/types';

export const UserContextSchema = z.object({
  year: z.enum(ACADEMIC_YEARS),
  works: z.enum(WORKING_STATUSES),
  vibe: z.enum(VIBES)
});

export const DecisionSchema = z.object({
  scenarioId: z.string().min(1),
  choiceId: z.string().min(1),
  choiceLabel: z.string().min(1).max(200),
  // Zod 4: partialRecord — un record con enum exigiría las 6 dimensiones presentes
  weights: z.partialRecord(z.enum(DIMENSIONS), z.number().min(0).max(5)),
  elapsedMs: z.number().int().min(0)
});

export const ProfileRequestSchema = z.object({
  context: UserContextSchema,
  decisions: z.array(DecisionSchema).min(1).max(10)
});

const ARCHETYPE_VALUES = Object.values(ARCHETYPES) as [string, ...string[]];

export const ProfileResponseSchema = z.object({
  archetype: z.enum(ARCHETYPE_VALUES),
  why: z.string().min(20),
  primaryCareer: z.enum(CAREER_IDS),
  altCareer: z.enum(CAREER_IDS),
  realityCheck: z.string().min(20),
  yourReality: z.string().nullable()
});

/* Envelope de /api/profile: el cliente distingue LLM de fallback para instrumentar profile_fallback */
export const ProfileEnvelopeSchema = z.object({
  profile: ProfileResponseSchema,
  source: z.enum(['llm', 'fallback'])
});

export const EmailRequestSchema = z.object({
  name: z.string().min(2).max(100),
  email: z.email().max(254),
  consent: z.literal(true),
  profile: ProfileResponseSchema.optional(),
  context: UserContextSchema.optional(),
  decisions: z.array(DecisionSchema).optional()
});

export type ProfileRequest = z.infer<typeof ProfileRequestSchema>;
export type ProfileEnvelope = z.infer<typeof ProfileEnvelopeSchema>;
