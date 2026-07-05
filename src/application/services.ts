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
  construir: ['robot-parts', 'automation-call', 'mecatronica-jam', 'construccion-crack'],
  misterios: ['data-mystery', 'sys-outage', 'sistemas-security', 'quimica-leak'],
  caos: ['factory-waste', 'site-budget', 'administrativa-overtime', 'industrial-supplier'],
  tecnologia: ['net-down', 'data-mystery', 'telecom-tower', 'electronica-signal']
};

export class ScenarioSelector implements ScenarioSelectorPort {
  /* Selección inicial: ancla un escenario afín al vibe declarado (elegido al azar
   * entre los candidatos del vibe para variar la apertura entre sesiones), completa
   * el resto en orden estable. Solo el ancla rota; la adaptatividad de selectNext
   * sigue siendo 100% determinística (SPECS §2). */
  select(context: UserContext, pool: string[], count = 5): string[] {
    const result: string[] = [];
    const anchors = this.shuffle(VIBE_ANCHORS[context.vibe] ?? []);

    for (const id of anchors) {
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

  private shuffle<T>(items: T[]): T[] {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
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
