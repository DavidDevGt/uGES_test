# AI_USAGE.md — Documentación del uso de IA

> Formato comprometido en `foundation/PLAN.md` §7:
> herramienta → actividad → qué se delegó → cómo se validó.

## Herramientas y modelos

| Herramienta / modelo                                                               | Rol                                                                                                                     |
| ---------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| **Claude Code** con **Claude Fable 5**                                             | Modelo principal de desarrollo: scaffold, reparación, refactors, tests, revisión de production-readiness, documentación |
| **Claude Sonnet 5** y **Claude Haiku 4.5** (vía Claude Code)                       | Tareas ligeras: búsquedas en el código, ediciones menores, verificaciones puntuales                                     |
| **LLM en runtime** — gpt-4o-mini (OpenAI) · gemma vía Ollama Cloud · qwen vía Groq | Generación del perfil personalizado por sesión, dentro de la herramienta                                                |

## Tabla de uso

| Herramienta                                           | Actividad                                                                      | Qué se delegó                                                                             | Cómo se validó                                                                                                                               |
| ----------------------------------------------------- | ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Claude Code                                           | Scaffold inicial del proyecto (arquitectura por capas, componentes, endpoints) | Generación del esqueleto de código dirigida por SPECS.md                                  | ⚠️ Insuficiente en la primera iteración: el scaffold tenía clases sin implementar, imports rotos y bugs lógicos. Ver "Lección 1" abajo.      |
| Claude Code                                           | Reparación integral del scaffold                                               | Implementación de servicios faltantes, corrección de bugs, guardrails LLM, suite de tests | `tsc --noEmit`, ESLint, unit + contract tests (vitest), E2E Playwright del flujo crítico, build de producción                                |
| LLM en runtime (gpt-4o-mini / gemma vía Ollama Cloud) | Generación del perfil personalizado por sesión                                 | Redacción del perfil citando decisiones literales del usuario                             | Schema zod cerrado (carreras y arquetipos enum), 1 retry con el error, fallback determinístico probado sin API key                           |
| Claude Code                                           | Diagnóstico del guardrail LLM (ver "Lección 2")                                | Reproducción de la llamada real al proveedor y análisis de la salida cruda                | Llamada directa a la API con el prompt real, inspección del contenido devuelto, fix verificado end-to-end contra el endpoint (`source: llm`) |
| Claude Code                                           | Revisión de production-readiness                                               | Auditoría del repo actuando como Senior: puertas de calidad, seguridad, privacidad        | `lint`/`typecheck`/`test`/`build` ejecutados; halló bloqueadores reales (lead no persistido, lint en rojo, sin CI, timeout > corte Netlify)  |
| Claude Code                                           | Refactor + features de producción                                              | Extracción de `llm-providers`/`email-template`, presupuesto global de 9s, cadena Groq     | Puertas verdes; complejidad/tamaño bajo límites de ESLint; presupuesto acotado por `REQUEST_DEADLINE_MS`                                     |
| Claude Code                                           | Persistencia de leads (PostHog) + consentimiento legal                         | Captura server-side del lead y copy de consentimiento (menores + medición de aperturas)   | Unit tests con mock de `posthog-node`; divulgación verificada en tests del template; revisión manual del texto legal                         |
| Claude Code                                           | Tests de las features nuevas                                                   | Suites de `llm-providers` (mock fetch), `email-template` (anti-XSS), `posthog-server`     | 78/78 tests verdes, cobertura 96.59% (umbral 80%)                                                                                            |
| Claude Code                                           | Configuración final del repo                                                   | LICENSE, Prettier/EditorConfig/nvmrc, workflow de CI, README, CONTRIBUTING                | `format:check` + pipeline de CI (format → lint → typecheck → test → build → e2e); `netlify.toml` validado arrancando el dev server           |

## Decisiones NO delegadas a la IA

- Definición del problema, matriz de alternativas y umbrales de éxito (`foundation/IDEA.md`).
- Diseño pedagógico de los 8 escenarios: qué mide cada opción y sus pesos (la IA propuso borradores de copy; la selección de ejes y pesos es criterio propio).
- Arquitectura del prompt del perfil y sus prohibiciones (no inventar carreras, no prometer salarios, no tono de horóscopo).
- Criterios de replanteo y plan de validación con usuarios (`foundation/PLAN.md` §5).

## Validación del output de IA

- **Código generado**: typecheck estricto, lint con límites de complejidad, revisión manual de cada capa contra SPECS.md.
- **Flujo crítico**: test E2E Playwright (landing → 5 escenarios → perfil → email → share) que corre sin API keys usando el fallback.
- **Salida del LLM**: validación zod contra enums cerrados en el servidor + contract tests con fixtures adversariales (carrera inexistente, arquetipo inventado, JSON malformado).
- **Tono y copy**: validados en la primera ronda con usuarios reales (n=6, 14–20 años, 5 de julio de 2026): 6/6 de acuerdo con su perfil y varios descubrieron algo de sí mismos que no sabían. Detalle en `foundation/PLAN.md` §5.

## Lección documentada 1 (ownership): el código de IA se valida con ejecución

La primera generación de código por IA **compilaba en apariencia pero no funcionaba**:
interfaces sin implementación, imports de módulos inexistentes, un `reduce` invertido
que devolvía la dimensión _más débil_ como arquetipo. Ninguno de los comandos de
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

## Lección documentada 3 (config): la configuración generada por IA también se ejecuta

Durante el cierre para producción, la IA generó un `netlify.toml` con una clave
`functions.timeout = 10` para "alinear" el presupuesto al corte de 10s de Netlify.
El archivo _parecía_ correcto, pero esa clave no existe en el esquema de Netlify
(el timeout de funciones síncronas es fijo por plan, no se configura por toml): el
`pnpm dev` falló al arrancar con un error de validación de `@netlify/config`.

La corrección movió el alineamiento a donde de verdad vive —el presupuesto interno
`REQUEST_DEADLINE_MS = 9s` en `src/pages/api/profile.ts`— y dejó el toml solo con
config válida y la restricción documentada. Misma conclusión que la Lección 1,
extendida a infra: el YAML/TOML/config generado por IA se valida ejecutándolo
(arrancar el servidor, correr el pipeline), no leyéndolo.
