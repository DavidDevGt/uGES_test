/*
 * Profile Generator - Application Service
 * Fallback determinístico del perfil (SPECS §2 S7): si el LLM falla o excede
 * el timeout, este generador por reglas garantiza que el flujo nunca se rompe.
 */

import type { UserContext, Decision, Career, ProfileResponse, CareerId, Dimension } from '../domain/types';
import { ARCHETYPES } from '../domain/types';
import { WeightCalculator } from './services';
import { formatModalities } from '../lib/modalities';

const CAREER_SIGNALS: Record<string, CareerId> = {
  sistema: 'sistemas',
  script: 'sistemas',
  login: 'sistemas',
  electrónica: 'electronica',
  sensor: 'electronica',
  circuito: 'electronica',
  mecatrónica: 'mecatronica',
  robot: 'mecatronica',
  actuador: 'mecatronica',
  producción: 'industrial',
  proceso: 'industrial',
  proveedor: 'industrial',
  química: 'quimica',
  limpio: 'quimica',
  insumo: 'quimica',
  laboratorio: 'quimica',
  obra: 'construccion',
  construcción: 'construccion',
  cronograma: 'construccion',
  grieta: 'construccion',
  columna: 'construccion',
  red: 'telecom',
  topología: 'telecom',
  torre: 'telecom',
  señal: 'telecom',
  presupuesto: 'administrativa',
  turnos: 'administrativa'
};

const DIMENSION_CAREERS: Record<Dimension, CareerId[]> = {
  builder: ['mecatronica', 'sistemas'],
  debugger: ['sistemas', 'telecom'],
  optimizer: ['industrial', 'administrativa'],
  designer: ['construccion', 'mecatronica'],
  leader: ['administrativa', 'industrial'],
  analyst: ['sistemas', 'industrial']
};

const weightCalculator = new WeightCalculator();

export class ProfileGenerator {
  static generate(context: UserContext, decisions: Decision[], careerCatalog: Career[]): ProfileResponse {
    const topDimension = weightCalculator.getTopDimension(decisions);
    const { primary, alt } = this.selectCareers(decisions, topDimension, careerCatalog);

    return {
      archetype: ARCHETYPES[topDimension],
      why: this.buildWhyStatement(decisions),
      primaryCareer: primary,
      altCareer: alt,
      realityCheck: this.buildRealityCheck(),
      yourReality: this.buildRealityNote(context, primary, careerCatalog)
    };
  }

  private static selectCareers(
    decisions: Decision[],
    topDimension: Dimension,
    careerCatalog: Career[]
  ): { primary: CareerId; alt: CareerId } {
    const validIds = new Set(careerCatalog.map(c => c.id));
    const candidates = [...this.extractSignals(decisions), ...DIMENSION_CAREERS[topDimension]].filter(id =>
      validIds.has(id)
    );

    const unique = [...new Set(candidates)];
    const primary = unique[0] ?? 'sistemas';
    const alt = unique.find(id => id !== primary) ?? (primary === 'industrial' ? 'sistemas' : 'industrial');

    return { primary, alt };
  }

  /* Señales textuales: las palabras de las decisiones literales apuntan a carreras concretas */
  private static extractSignals(decisions: Decision[]): CareerId[] {
    const found = new Set<CareerId>();

    for (const decision of decisions) {
      const lower = decision.choiceLabel.toLowerCase();
      for (const [keyword, careerId] of Object.entries(CAREER_SIGNALS)) {
        if (lower.includes(keyword)) {
          found.add(careerId);
        }
      }
    }

    return [...found];
  }

  private static buildWhyStatement(decisions: Decision[]): string {
    const quoted = decisions
      .slice(0, 2)
      .map(d => `"${d.choiceLabel}"`)
      .join(' y ');
    return `Cuando decidiste ${quoted}, demostraste inclinaciones que apuntan a este arquetipo. Cada elección revela cómo abordas los problemas de ingeniería.`;
  }

  private static buildRealityCheck(): string {
    return 'El primer año de ingeniería es intensivo pero factible. Cursos como Cálculo, Física y Programación son el pilar; si mantienes constancia, mejoras rápido.';
  }

  /* Capa socioeconómica (SPECS §2 S8.5): solo si el usuario indicó que trabaja */
  private static buildRealityNote(context: UserContext, primary: CareerId, careerCatalog: Career[]): string | null {
    if (context.works !== 'si') return null;

    const career = careerCatalog.find(c => c.id === primary);
    const modalities = career ? formatModalities(career.modalities) : 'nocturna / sabatina / virtual';
    return `Trabajas mientras estudias: busca modalidades compatibles con tu horario. Esta carrera ofrece: ${modalities}.`;
  }
}
