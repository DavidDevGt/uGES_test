/*
 * Etiquetas legibles para los valores de modalidad de `content/careers.json`
 * (ej. "presencial_matutina" → "Presencial matutina"). Compartido entre el
 * frontend (ProfileScreen) y el template de email.
 */

const MODALITY_LABELS: Record<string, string> = {
  presencial: 'Presencial',
  presencial_matutina: 'Presencial matutina',
  presencial_vespertina: 'Presencial vespertina',
  presencial_matutina_primeros_anios: 'Presencial matutina (primeros años)',
  presencial_vespertina_ciclos_avanzados: 'Presencial vespertina (ciclos avanzados)',
  hibrida_vespertina: 'Híbrida vespertina',
  virtual_vespertina: 'Virtual vespertina',
  virtual: 'Virtual',
  remoto: 'Remoto',
  flexible: 'Flexible'
};

export function formatModality(modality: string): string {
  return MODALITY_LABELS[modality] ?? modality;
}

export function formatModalities(modalities: string[], separator = ' / '): string {
  return modalities.map(formatModality).join(separator);
}
