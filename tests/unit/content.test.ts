/*
 * Content Contract Tests
 * El contenido es dato, no código (SPECS §2): estos tests garantizan que el
 * JSON editable cumple el contrato que el motor espera.
 */

import { describe, it, expect } from 'vitest';
import { JsonFileScenarioRepository, JsonFileCareerRepository } from '../../src/infrastructure/repositories';
import { DIMENSIONS, CAREER_IDS } from '../../src/domain/types';

describe('scenarios.json', () => {
  const repo = new JsonFileScenarioRepository();

  it('contains the 16 scenarios of the pool (SPECS §2)', async () => {
    const scenarios = await repo.getAll();
    expect(scenarios.length).toBe(16);

    const ids = scenarios.map(s => s.id);
    expect(new Set(ids).size).toBe(16);
    expect(ids).toEqual(
      expect.arrayContaining([
        'sys-outage',
        'factory-waste',
        'robot-parts',
        'green-chem',
        'site-budget',
        'net-down',
        'data-mystery',
        'automation-call',
        'electronica-signal',
        'mecatronica-jam',
        'telecom-tower',
        'quimica-leak',
        'construccion-crack',
        'administrativa-overtime',
        'sistemas-security',
        'industrial-supplier'
      ])
    );
  });

  it('every scenario has 3 choices with valid weights and a consequence', async () => {
    const scenarios = await repo.getAll();

    for (const scenario of scenarios) {
      expect(scenario.choices.length).toBe(3);

      for (const choice of scenario.choices) {
        expect(choice.consequence.length).toBeGreaterThan(20);
        expect(Object.keys(choice.weights).length).toBeGreaterThan(0);

        for (const [dim, weight] of Object.entries(choice.weights)) {
          expect(DIMENSIONS).toContain(dim);
          expect(weight).toBeGreaterThan(0);
        }
      }
    }
  });

  it('getById resolves existing and missing ids', async () => {
    expect(await repo.getById('sys-outage')).not.toBeNull();
    expect(await repo.getById('nope')).toBeNull();
  });
});

describe('careers.json', () => {
  const repo = new JsonFileCareerRepository();

  it('matches the closed catalog exactly (SPECS §5.3)', async () => {
    const careers = await repo.getAll();
    expect(careers.map(c => c.id).sort()).toEqual([...CAREER_IDS].sort());
  });

  it('every career has name, faculty, duration, modalities and url', async () => {
    const careers = await repo.getAll();

    for (const career of careers) {
      expect(career.name.length).toBeGreaterThan(5);
      expect(career.faculty.length).toBeGreaterThan(0);
      expect(career.duration.length).toBeGreaterThan(0);
      expect(career.modalities.length).toBeGreaterThan(0);
      expect(career.url).toMatch(/^https:\/\//);
    }
  });

  it('getById resolves existing careers', async () => {
    expect((await repo.getById('sistemas'))?.name).toContain('Sistemas');
  });
});
