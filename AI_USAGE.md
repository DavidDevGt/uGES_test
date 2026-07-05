# AI_USAGE.md — Documentación del uso de IA

> Formato comprometido en `foundation/PLAN.md` §7:
> herramienta → actividad → qué se delegó → cómo se validó.

## Tabla de uso

| Herramienta | Actividad | Qué se delegó | Cómo se validó |
|---|---|---|---|
| Claude Code | Scaffold inicial del proyecto (arquitectura por capas, componentes, endpoints) | Generación del esqueleto de código dirigida por SPECS.md | ⚠️ Insuficiente en la primera iteración: el scaffold tenía clases sin implementar, imports rotos y bugs lógicos. Ver "Lección" abajo. |
| Claude Code | Reparación integral del scaffold | Implementación de servicios faltantes, corrección de bugs, guardrails LLM, suite de tests | `tsc --noEmit`, ESLint, unit + contract tests (vitest), E2E Playwright del flujo crítico, build de producción |
| LLM en runtime (gpt-4o-mini) | Generación del perfil personalizado por sesión | Redacción del perfil citando decisiones literales del usuario | Schema zod cerrado (carreras y arquetipos enum), 1 retry con el error, fallback determinístico probado sin API key |

## Decisiones NO delegadas a la IA

- Definición del problema, matriz de alternativas y umbrales de éxito (`foundation/IDEA.md`).
- Diseño pedagógico de los 8 escenarios: qué mide cada opción y sus pesos (la IA propuso borradores de copy; la selección de ejes y pesos es criterio propio).
- Arquitectura del prompt del perfil y sus prohibiciones (no inventar carreras, no prometer salarios, no tono de horóscopo).
- Criterios de replanteo y plan de validación con usuarios (`foundation/PLAN.md` §5).

## Validación del output de IA

- **Código generado**: typecheck estricto, lint con límites de complejidad, revisión manual de cada capa contra SPECS.md.
- **Flujo crítico**: test E2E Playwright (landing → 5 escenarios → perfil → email → share) que corre sin API keys usando el fallback.
- **Salida del LLM**: validación zod contra enums cerrados en el servidor + contract tests con fixtures adversariales (carrera inexistente, arquetipo inventado, JSON malformado).
- **Tono y copy**: pendiente de revisión con usuarios reales (F4 del plan).

## Lección documentada (ownership)

La primera generación de código por IA **compilaba en apariencia pero no funcionaba**:
interfaces sin implementación, imports de módulos inexistentes, un `reduce` invertido
que devolvía la dimensión *más débil* como arquetipo. Ninguno de los comandos de
`package.json` corría. La conclusión operativa: el output de IA se valida con
ejecución (typecheck + tests + build + E2E), nunca con lectura. Ese ciclo de
validación quedó automatizado en los scripts del repo.
