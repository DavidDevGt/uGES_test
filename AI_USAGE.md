# AI_USAGE.md — Documentación del uso de IA

> Formato comprometido en `foundation/PLAN.md` §7:
> herramienta → actividad → qué se delegó → cómo se validó.

## Tabla de uso

| Herramienta | Actividad | Qué se delegó | Cómo se validó |
|---|---|---|---|
| Claude Code | Scaffold inicial del proyecto (arquitectura por capas, componentes, endpoints) | Generación del esqueleto de código dirigida por SPECS.md | ⚠️ Insuficiente en la primera iteración: el scaffold tenía clases sin implementar, imports rotos y bugs lógicos. Ver "Lección 1" abajo. |
| Claude Code | Reparación integral del scaffold | Implementación de servicios faltantes, corrección de bugs, guardrails LLM, suite de tests | `tsc --noEmit`, ESLint, unit + contract tests (vitest), E2E Playwright del flujo crítico, build de producción |
| LLM en runtime (gpt-4o-mini / gemma vía Ollama Cloud) | Generación del perfil personalizado por sesión | Redacción del perfil citando decisiones literales del usuario | Schema zod cerrado (carreras y arquetipos enum), 1 retry con el error, fallback determinístico probado sin API key |
| Claude Code | Diagnóstico del guardrail LLM (ver "Lección 2") | Reproducción de la llamada real al proveedor y análisis de la salida cruda | Llamada directa a la API con el prompt real, inspección del contenido devuelto, fix verificado end-to-end contra el endpoint (`source: llm`) |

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

## Lección documentada 1 (ownership): el código de IA se valida con ejecución

La primera generación de código por IA **compilaba en apariencia pero no funcionaba**:
interfaces sin implementación, imports de módulos inexistentes, un `reduce` invertido
que devolvía la dimensión *más débil* como arquetipo. Ninguno de los comandos de
`package.json` corría. La conclusión operativa: el output de IA se valida con
ejecución (typecheck + tests + build + E2E), nunca con lectura. Ese ciclo de
validación quedó automatizado en los scripts del repo.

## Lección documentada 2 (guardrails): el output del LLM en runtime tampoco se confía

Con Ollama Cloud (`gemma4:cloud`), el modelo devolvía el JSON del perfil **envuelto
en fences de markdown** (` ```json ... ``` `) aunque se le pidió JSON puro con
`format: 'json'` — y comprobamos que también ignora el parámetro `format` cuando
se le pasa un JSON Schema estructurado. El `JSON.parse` fallaba, el retry repetía
el mismo vicio y el 100% de las sesiones caía al fallback determinístico: el flujo
nunca se rompió (el guardrail funcionó), pero el valor diferencial del producto
(perfil personalizado por IA) estaba silenciosamente apagado.

Resolución en capas, porque ninguna instrucción al modelo es garantía:

1. **Extracción tolerante** (`extractJson` en `src/lib/validation.ts`): parse
   directo y, si falla, extraer el objeto entre la primera `{` y la última `}`.
   Cubre fences y prosa alrededor, para cualquier proveedor.
2. **Validación zod contra enums cerrados** + 1 retry con el error → fallback
   (ya existía; es lo que evitó que el bug rompiera la experiencia).
3. **JSON Schema en `format`** (`z.toJSONSchema` del contrato): se envía igual —
   hoy gemma lo ignora, pero restringe el decoder en modelos que sí lo soportan.

Conclusión operativa: la salida de un LLM se trata como entrada de usuario hostil
— se extrae, se valida contra contrato y se degrada con gracia. Y la métrica
`profile_fallback` existe exactamente para detectar esto en producción: un
fallback que "funciona" en silencio es un bug invisible sin instrumentación.
