/*
 * Domain: Value Objects and Entities
 * Fuente única de verdad de los enums cerrados del negocio (SPECS §4, §5.3).
 * Sin dependencias: esta capa no importa nada.
 */

export const ACADEMIC_YEARS = ['4to', '5to', 'grad', 'otro'] as const;
export type AcademicYear = (typeof ACADEMIC_YEARS)[number];

export const WORKING_STATUSES = ['si', 'no', 'nose'] as const;
export type WorkingStatus = (typeof WORKING_STATUSES)[number];

export const VIBES = ['construir', 'misterios', 'caos', 'tecnologia'] as const;
export type Vibe = (typeof VIBES)[number];

export const DIMENSIONS = ['builder', 'debugger', 'optimizer', 'designer', 'leader', 'analyst'] as const;
export type Dimension = (typeof DIMENSIONS)[number];

/* Catálogo cerrado de carreras: el LLM no puede recomendar fuera de esta lista (SPECS §5.3) */
export const CAREER_IDS = [
  'sistemas',
  'electronica',
  'mecatronica',
  'telecom',
  'industrial',
  'administrativa',
  'sistemas_energeticos',
  'quimica',
  'construccion'
] as const;
export type CareerId = (typeof CAREER_IDS)[number];

/* Set cerrado de 6 arquetipos (SPECS §2 S8): vocabulario de dominio, no invención del LLM */
export const ARCHETYPES: Record<Dimension, string> = {
  builder: 'Constructor de Sistemas',
  debugger: 'Depurador de Problemas',
  optimizer: 'Optimizador de Procesos',
  designer: 'Diseñador de Soluciones',
  leader: 'Líder de Equipo',
  analyst: 'Analista de Datos'
};

export interface UserContext {
  year: AcademicYear;
  works: WorkingStatus;
  vibe: Vibe;
}

export interface Choice {
  id: string;
  label: string;
  weights: Partial<Record<Dimension, number>>;
  /* Consecuencia visible tras cada decisión (IDEA §5): resultado interesante, nunca castigo */
  consequence: string;
}

export interface Scenario {
  id: string;
  title: string;
  situation: string;
  choices: Choice[];
}

export interface Decision {
  scenarioId: string;
  choiceId: string;
  choiceLabel: string;
  weights: Partial<Record<Dimension, number>>;
  elapsedMs: number;
}

export interface Career {
  id: CareerId;
  name: string;
  faculty: string;
  duration: string;
  modalities: string[];
  url: string;
}

export interface ProfileResponse {
  archetype: string;
  why: string;
  primaryCareer: CareerId;
  altCareer: CareerId;
  realityCheck: string;
  yourReality: string | null;
}
