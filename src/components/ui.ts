/*
 * Design tokens de UI - clases compartidas (Tailwind 4)
 * Identidad Universidad Galileo: NEGRO CARBÓN (ink) como color de acción,
 * DORADO (brand) como acento. Colores SEMÁNTICOS definidos en global.css;
 * los componentes nunca usan un hue literal.
 * Consistencia visual (Ley de Estética-Usabilidad) + targets táctiles ≥44px
 * (Ley de Fitts) + focus visible y reduced-motion en un solo lugar.
 */

/* CTA primario: carbón sólido — el único elemento de acción sólido de cada
 * pantalla (Efecto Von Restorff). Hover afina a un carbón más cálido. */
export const BTN_PRIMARY =
  'w-full min-h-12 px-6 py-3.5 bg-ink-900 text-white rounded-xl font-semibold tracking-tight shadow-sm hover:bg-ink-800 disabled:opacity-40 disabled:pointer-events-none pressable focus-ring';

export const BTN_SECONDARY =
  'min-h-11 px-6 py-2.5 bg-white text-ink-700 border border-ink-200 rounded-xl font-medium hover:border-brand-400 hover:text-brand-700 pressable focus-ring';

/* Tarjeta contenedora: región común que agrupa contenido relacionado (Gestalt) */
export const CARD = 'bg-white rounded-2xl p-6 shadow-sm ring-1 ring-ink-100';

/* Opción tipo tarjeta de los escenarios: target táctil grande, feedback
 * inmediato (Doherty). Hover revela el acento dorado de la marca. */
export const CHOICE_BUTTON =
  'group w-full min-h-14 p-4 text-left rounded-xl border-2 border-ink-100 bg-white hover:border-brand-400 hover:bg-brand-50 pressable focus-ring';

/* Chip de selección: elegido = dorado sólido con texto carbón (inconfundible) */
export const CHIP_BASE = 'min-h-11 px-5 py-2.5 rounded-full border-2 font-medium pressable focus-ring';
export const CHIP_SELECTED = 'bg-brand-400 text-ink-900 border-brand-400 shadow-sm';
export const CHIP_UNSELECTED = 'bg-white text-ink-600 border-ink-200 hover:border-brand-400 hover:text-brand-700';

export const INPUT =
  'w-full min-h-12 px-4 py-3 text-base border border-ink-200 rounded-xl focus:ring-2 focus:ring-brand-500 focus:border-transparent disabled:opacity-50';
