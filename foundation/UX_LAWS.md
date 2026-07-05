# UX_LAWS.md — Las 12 leyes de UX/UI aplicadas

> Mapeo ley → decisión de diseño → dónde vive en el código.
> Cada aplicación es verificable: o está en un archivo concreto o está en el E2E.

| # | Ley | Aplicación concreta | Dónde |
|---|---|---|---|
| 1 | **Jakob** — los usuarios esperan las convenciones que ya conocen | Formulario de email 100% estándar (input + checkbox + botón submit), links azules subrayables, progreso arriba, CTA abajo | `EmailGate.tsx`, `ProfileScreen.tsx` |
| 2 | **Fitts** — targets grandes y cercanos se alcanzan más rápido | Todos los targets táctiles ≥44px (chips), ≥48px (botones/input), ≥56px (opciones de escenario); CTAs full-width en móvil | `src/components/ui.ts` (tokens `BTN_*`, `CHIP_*`, `CHOICE_BUTTON`, `INPUT`) |
| 3 | **Hick** — más opciones = decisión más lenta | Una pregunta por pantalla en escenarios, máximo 3 opciones por decisión, un solo campo en el gate, cero menús | `ScenarioScreen.tsx`, `EmailGate.tsx`, contenido en `scenarios.json` |
| 4 | **Miller** — la memoria de trabajo maneja ~7±2 chunks | Información en chunks: hora como badge + titular + situación; promesa del reporte en 3 bullets; perfil en secciones separadas | `ScenarioScreen.tsx` (`ScenarioHeader`), `EmailGate.tsx` (`EmailGateHeader`), `ProfileScreen.tsx` |
| 5 | **Postel** — sé liberal con lo que aceptás, estricto con lo que emitís | El email acepta mayúsculas/espacios y se valida ya saneado; se emite siempre normalizado (trim + lowercase); `inputMode`/`autoCapitalize` configurados | `EmailGate.tsx` (`handleSubmit`), `lib/validation.ts` (`sanitizeEmail`) |
| 6 | **Peak-End** — se recuerda el pico y el final | Pico: revelación del arquetipo con animación pop-in. Final: pantalla de cierre celebratoria con card visual. Además cada decisión cierra con consecuencia positiva, nunca castigo | `ProfileScreen.tsx` (reveal), `ShareScreen.tsx`, `ScenarioScreen.tsx` (`ConsequencePanel`) |
| 7 | **Estética-Usabilidad** — lo atractivo se percibe más usable | Sistema visual consistente centralizado en tokens: paleta azul única, tarjetas redondeadas, tipografía con jerarquía, micro-animaciones con `prefers-reduced-motion` respetado | `src/components/ui.ts`, `src/styles/global.css` (@theme de Tailwind 4) |
| 8 | **Von Restorff** — lo distinto se recuerda | Un solo elemento resaltado por pantalla: el CTA primario es el único botón sólido; la carrera match principal es la única tarjeta con borde azul y badge; la share card es el único elemento oscuro del flujo | `ui.ts` (`BTN_PRIMARY`), `ProfileScreen.tsx` (`CareerItem highlight`), `ShareScreen.tsx` |
| 9 | **Tesler** — la complejidad no desaparece, alguien la absorbe | El sistema absorbe la complejidad: defaults preseleccionados (empezar = 1 tap), selección adaptativa de escenarios automática, perfil generado sin configurar nada | `ContextScreen.tsx` (defaults), `application/services.ts` (`ScenarioSelector`) |
| 10 | **Doherty** — respuesta < 400ms mantiene el engagement | Feedback inmediato en cada interacción (estados hover/active instantáneos); la espera del perfil tiene spinner + micro-copy rotativo cada 1.6s; timeouts cortos del LLM (7s+4s) con fallback | `ProfileScreen.tsx` (`LoadingState`), `ui.ts` (estados `PRESSABLE`), `api/profile.ts` |
| 11 | **Zeigarnik** — las tareas incompletas piden cerrarse | Barra de progreso "Paso X de 5" siempre visible con avance animado: la historia empezada genera tensión de completarla (+20% finalización, SPECS §2) | `ScenarioScreen.tsx` (`ProgressBar`) |
| 12 | **Posición Serial** — se recuerda lo primero y lo último | El arquetipo abre el perfil (primero) y el CTA lo cierra (último); la carrera principal va antes que la alternativa; el flujo abre con el hook y cierra con el pico social (compartir) | `ProfileScreen.tsx`, `Simulator.tsx` (orden de steps) |

## Principios transversales (bonus)

- **Gestalt: Región Común / Proximidad** — cada pregunta del contexto vive en su propia tarjeta; las opciones de escenario se agrupan con espaciado consistente (`ContextScreen.tsx` `SelectorGroup`, `ui.ts` `CARD`).
- **Accesibilidad como base**: `aria-pressed` en chips, `role="progressbar"` con valores, `aria-live` en la espera, `focus-visible` en todo elemento interactivo, `motion-reduce` en toda animación.
- **View Transitions API** — los cambios de paso usan `document.startViewTransition` como progressive enhancement (crossfade nativo del navegador), con fallback directo si no hay soporte o el usuario prefiere movimiento reducido (`Simulator.tsx` `withStepTransition`).
