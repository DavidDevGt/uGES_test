/*
 * Unit Tests - Scenario Selector & Weight Calculator
 */

import { describe, it, expect } from 'vitest';
import { ScenarioSelector, WeightCalculator } from '../../src/application/services';
import type { UserContext, Decision, Scenario } from '../../src/domain/types';

const context: UserContext = { year: 'estudiando', works: 'no', vibe: 'construir' };

describe('ScenarioSelector', () => {
  const selector = new ScenarioSelector();

  it('selects scenarios based on vibe preference', () => {
    const pool = ['sys-outage', 'factory-waste', 'robot-parts', 'green-chem', 'site-budget', 'net-down', 'data-mystery', 'automation-call'];
    const result = selector.select(context, pool, 5);

    expect(result.length).toBe(5);
    expect(result).toContain('robot-parts');
  });

  it('returns unique scenarios', () => {
    const pool = ['a', 'b', 'c', 'd', 'e'];
    const result = selector.select(context, pool, 5);
    const unique = [...new Set(result)];

    expect(unique.length).toBe(result.length);
  });

  it('never returns more scenarios than the pool has', () => {
    const result = selector.select(context, ['a', 'b'], 5);
    expect(result.length).toBe(2);
  });

  it('selects the next scenario with highest affinity to the dominant dimension', () => {
    const builderScenario: Scenario = {
      id: 'heavy-builder',
      title: '',
      situation: '',
      choices: [{ id: 'x', label: 'x', weights: { builder: 3 }, consequence: '' }]
    };
    const analystScenario: Scenario = {
      id: 'heavy-analyst',
      title: '',
      situation: '',
      choices: [{ id: 'y', label: 'y', weights: { analyst: 3 }, consequence: '' }]
    };

    const weights = new WeightCalculator().calculate([
      { scenarioId: 'a', choiceId: 'x', choiceLabel: 'A', weights: { builder: 3 }, elapsedMs: 100 }
    ]);

    const next = selector.selectNext(weights, [analystScenario, builderScenario]);
    expect(next?.id).toBe('heavy-builder');
  });

  it('uses secondary dimensions to differentiate scenarios tied on the dominant one', () => {
    // Ambos escenarios puntúan igual en builder (dominante); el vector completo decide
    const builderLeader: Scenario = {
      id: 'builder-leader',
      title: '',
      situation: '',
      choices: [{ id: 'x', label: 'x', weights: { builder: 2, leader: 2 }, consequence: '' }]
    };
    const builderAnalyst: Scenario = {
      id: 'builder-analyst',
      title: '',
      situation: '',
      choices: [{ id: 'y', label: 'y', weights: { builder: 2, analyst: 2 }, consequence: '' }]
    };

    const weights = new WeightCalculator().calculate([
      { scenarioId: 'a', choiceId: 'x', choiceLabel: 'A', weights: { builder: 3, analyst: 1 }, elapsedMs: 100 }
    ]);

    const next = selector.selectNext(weights, [builderLeader, builderAnalyst]);
    expect(next?.id).toBe('builder-analyst');
  });

  it('returns null when no scenarios remain', () => {
    const weights = new WeightCalculator().calculate([]);
    expect(selector.selectNext(weights, [])).toBeNull();
  });

  it('breaks affinity ties keeping the first remaining scenario', () => {
    const a: Scenario = { id: 'a', title: '', situation: '', choices: [] };
    const b: Scenario = { id: 'b', title: '', situation: '', choices: [] };

    const weights = new WeightCalculator().calculate([]);
    expect(selector.selectNext(weights, [a, b])?.id).toBe('a');
  });
});

describe('WeightCalculator', () => {
  const calc = new WeightCalculator();

  it('calculates dimension weights correctly', () => {
    const decisions: Decision[] = [
      { scenarioId: 'a', choiceId: 'x', choiceLabel: 'A', weights: { builder: 2, debugger: 1 }, elapsedMs: 100 },
      { scenarioId: 'b', choiceId: 'y', choiceLabel: 'B', weights: { builder: 1 }, elapsedMs: 100 }
    ];

    const weights = calc.calculate(decisions);

    expect(weights.builder).toBe(3);
    expect(weights.debugger).toBe(1);
    expect(weights.optimizer).toBe(0);
  });

  it('returns zeroed weights for empty decisions', () => {
    const weights = calc.calculate([]);
    expect(weights.builder).toBe(0);
  });

  it('returns the dimension with the HIGHEST accumulated weight', () => {
    const decisions: Decision[] = [
      { scenarioId: 'a', choiceId: 'x', choiceLabel: 'A', weights: { analyst: 5, builder: 1 }, elapsedMs: 100 },
      { scenarioId: 'b', choiceId: 'y', choiceLabel: 'B', weights: { analyst: 2, leader: 3 }, elapsedMs: 100 }
    ];

    expect(calc.getTopDimension(decisions)).toBe('analyst');
  });

  it('ignores unknown dimensions and undefined weights defensively', () => {
    const dirty = [
      {
        scenarioId: 'a',
        choiceId: 'x',
        choiceLabel: 'A',
        weights: { builder: 2, hacker: 9, debugger: undefined } as Decision['weights'],
        elapsedMs: 100
      }
    ];

    const weights = calc.calculate(dirty);
    expect(weights.builder).toBe(2);
    expect(weights.debugger).toBe(0);
    expect('hacker' in weights).toBe(false);
  });
});
