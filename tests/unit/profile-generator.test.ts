/*
 * Unit Tests - Profile Generator (fallback determinístico)
 * El fallback es la garantía de que el flujo nunca se rompe (SPECS §2 S7).
 */

import { describe, it, expect } from 'vitest';
import { ProfileGenerator } from '../../src/application/profile-generator';
import { ProfileResponseSchema } from '../../src/lib/schemas';
import { ARCHETYPES, CAREER_IDS } from '../../src/domain/types';
import type { UserContext, Decision, Career } from '../../src/domain/types';
import careersRaw from '../../content/careers.json';

const catalog = careersRaw as Career[];

const baseContext: UserContext = { year: 'estudiando', works: 'no', vibe: 'construir' };

function decision(label: string, weights: Decision['weights']): Decision {
  return { scenarioId: 's', choiceId: 'c', choiceLabel: label, weights, elapsedMs: 1000 };
}

describe('ProfileGenerator', () => {
  it('assigns the archetype of the dominant dimension', () => {
    const decisions = [
      decision('Analizo los datos', { analyst: 3 }),
      decision('Cruzo los reportes', { analyst: 2, builder: 1 })
    ];

    const profile = ProfileGenerator.generate(baseContext, decisions, catalog);
    expect(profile.archetype).toBe(ARCHETYPES.analyst);
  });

  it('produces output that satisfies the closed ProfileResponse schema', () => {
    const decisions = [decision('Escribo un script esa misma noche', { builder: 3 })];
    const profile = ProfileGenerator.generate(baseContext, decisions, catalog);

    expect(() => ProfileResponseSchema.parse(profile)).not.toThrow();
  });

  it('recommends two distinct careers from the closed catalog', () => {
    const decisions = [decision('Reviso el sistema del banco', { debugger: 2 })];
    const profile = ProfileGenerator.generate(baseContext, decisions, catalog);

    expect(CAREER_IDS).toContain(profile.primaryCareer);
    expect(CAREER_IDS).toContain(profile.altCareer);
    expect(profile.primaryCareer).not.toBe(profile.altCareer);
  });

  it('cites literal user decisions in the why statement', () => {
    const decisions = [
      decision('Propongo aislar el módulo que falla', { debugger: 3 }),
      decision('Reviso los logs en silencio', { analyst: 3 })
    ];

    const profile = ProfileGenerator.generate(baseContext, decisions, catalog);
    expect(profile.why).toContain('Propongo aislar el módulo que falla');
    expect(profile.why).toContain('Reviso los logs en silencio');
  });

  it('includes yourReality only when the user works', () => {
    const decisions = [decision('Organizo la llamada', { leader: 3 })];

    const working = ProfileGenerator.generate({ ...baseContext, works: 'si' }, decisions, catalog);
    const notWorking = ProfileGenerator.generate({ ...baseContext, works: 'no' }, decisions, catalog);

    expect(working.yourReality).not.toBeNull();
    expect(notWorking.yourReality).toBeNull();
  });

  it('extracts career signals from decision labels', () => {
    const decisions = [decision('El robot esquiva obstáculos con más actuadores', { builder: 3 })];
    const profile = ProfileGenerator.generate(baseContext, decisions, catalog);

    expect(profile.primaryCareer).toBe('mecatronica');
  });

  it('falls back to safe defaults when the catalog is empty', () => {
    const decisions = [decision('Decido algo sin señal', { builder: 1 })];
    const profile = ProfileGenerator.generate({ ...baseContext, works: 'si' }, decisions, []);

    expect(profile.primaryCareer).toBe('sistemas');
    expect(profile.altCareer).toBe('industrial');
    // Sin carrera en catálogo, la nota socioeconómica usa modalidades genéricas
    expect(profile.yourReality).toContain('nocturna');
  });

  it('never recommends the same career twice even with a single-career catalog', () => {
    const onlyIndustrial = catalog.filter(c => c.id === 'industrial');
    const decisions = [decision('Mapeo el proceso de producción', { optimizer: 3 })];
    const profile = ProfileGenerator.generate(baseContext, decisions, onlyIndustrial);

    expect(profile.primaryCareer).toBe('industrial');
    expect(profile.altCareer).toBe('sistemas');
  });
});
