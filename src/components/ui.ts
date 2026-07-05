/*
 * Design tokens de UI - clases compartidas (Tailwind 4)
 * Los colores son SEMÁNTICOS (brand/success/warn, definidos en global.css),
 * y las composiciones focus-ring/pressable son @utility de CSS.
 * Consistencia visual (Ley de Estética-Usabilidad) + targets táctiles ≥44px
 * (Ley de Fitts) + focus visible y reduced-motion en un solo lugar.
 */

/* CTA primario: el único elemento sólido de cada pantalla (Efecto Von Restorff) */
export const BTN_PRIMARY =
  'w-full min-h-12 px-6 py-3 bg-brand-600 text-white rounded-xl font-semibold shadow-xs hover:bg-brand-700 disabled:opacity-50 disabled:pointer-events-none pressable focus-ring';

export const BTN_SECONDARY =
  'min-h-11 px-6 py-2.5 bg-white text-gray-700 border border-gray-300 rounded-xl font-medium hover:border-brand-400 hover:text-brand-700 pressable focus-ring';

/* Tarjeta contenedora: región común que agrupa contenido relacionado (Gestalt) */
export const CARD = 'bg-white rounded-2xl p-6 shadow-xs border border-gray-100';

/* Opción tipo tarjeta de los escenarios: target táctil grande, feedback inmediato (Doherty) */
export const CHOICE_BUTTON =
  'w-full min-h-14 p-4 text-left rounded-xl border-2 border-gray-200 bg-white hover:border-brand-400 hover:bg-brand-50 pressable focus-ring';

/* Chip de selección: estado elegido inconfundible */
export const CHIP_BASE = 'min-h-11 px-5 py-2.5 rounded-full border-2 font-medium pressable focus-ring';
export const CHIP_SELECTED = 'bg-brand-600 text-white border-brand-600 shadow-md';
export const CHIP_UNSELECTED = 'bg-white text-gray-700 border-gray-300 hover:border-brand-400';

export const INPUT =
  'w-full min-h-12 px-4 py-3 text-base border border-gray-300 rounded-xl focus:ring-2 focus:ring-brand-500 focus:border-transparent disabled:opacity-50';
