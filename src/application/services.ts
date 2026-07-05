/*
 * Application: Services and Use Cases
 * Implements: Single Responsibility, Dependency Inversion
 */

import type { UserContext, Decision, Dimension, Scenario, Vibe } from '../domain/types';
import { DIMENSIONS } from '../domain/types';

export interface ScenarioSelectorPort {
  select(context: UserContext, pool: string[], count?: number): string[];
  selectNext(weights: Record<Dimension, number>, remaining: Scenario[]): Scenario | null;
}

export interface WeightCalculatorPort {
  calculate(decisions: Decision[]): Record<Dimension, number>;
  getTopDimension(decisions: Decision[]): Dimension;
}

/*
 * Selección adaptativa determinística (SPECS §2 S2-S6): reglas, no LLM →
 * latencia cero y costo cero entre pantallas. El LLM se reserva para el perfil.
 */
const VIBE_ANCHORS: Record<Vibe, string[]> = {
  construir: ['robot-parts', 'automation-call'],
  misterios: ['data-mystery', 'sys-outage'],
  caos: ['factory-waste', 'site-budget'],
  tecnologia: ['net-down', 'data-mystery']
};

export class ScenarioSelector implements ScenarioSelectorPort {
  /* Selección inicial: ancla los escenarios afines al vibe declarado, completa en orden estable */
  select(context: UserContext, pool: string[], count = 5): string[] {
    const result: string[] = [];

    for (const id of VIBE_ANCHORS[context.vibe] ?? []) {
      if (pool.includes(id) && !result.includes(id) && result.length < count) {
        result.push(id);
      }
    }

    for (const id of pool) {
      if (!result.includes(id) && result.length < count) {
        result.push(id);
      }
    }

    return result;
  }

  /* Siguiente escenario: el de mayor afinidad con el vector COMPLETO de
   * inclinaciones (producto punto), no solo la dimensión dominante — las
   * dimensiones secundarias diferencian rutas que antes convergían */
  selectNext(weights: Record<Dimension, number>, remaining: Scenario[]): Scenario | null {
    if (remaining.length === 0) return null;

    let best = remaining[0];
    let bestScore = -Infinity;

    for (const scenario of remaining) {
      const score = DIMENSIONS.reduce((sum, dim) => sum + weights[dim] * this.affinity(scenario, dim), 0);
      if (score > bestScore) {
        best = scenario;
        bestScore = score;
      }
    }

    return best;
  }

  /* Afinidad escenario↔dimensión derivada de los pesos del contenido: el contenido es dato, no código */
  private affinity(scenario: Scenario, dimension: Dimension): number {
    return scenario.choices.reduce((sum, choice) => sum + (choice.weights[dimension] ?? 0), 0);
  }
}

export class WeightCalculator implements WeightCalculatorPort {
  calculate(decisions: Decision[]): Record<Dimension, number> {
    const totals = Object.fromEntries(DIMENSIONS.map(d => [d, 0])) as Record<Dimension, number>;

    for (const decision of decisions) {
      for (const [dim, weight] of Object.entries(decision.weights ?? {})) {
        if ((DIMENSIONS as readonly string[]).includes(dim)) {
          totals[dim as Dimension] += weight ?? 0;
        }
      }
    }

    return totals;
  }

  getTopDimension(decisions: Decision[]): Dimension {
    const totals = this.calculate(decisions);
    return DIMENSIONS.reduce((best, dim) => (totals[dim] > totals[best] ? dim : best), DIMENSIONS[0]);
  }
}
