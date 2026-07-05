# Tu Primer Día de Ingeniería

Adaptive engineering career simulator — lead magnet tool for prospective students.
Fundamentación, specs y plan de ejecución en [foundation/](foundation/).
Diseño UI regido por las 12 leyes de UX documentadas en [foundation/UX_LAWS.md](foundation/UX_LAWS.md).

Stack: **Astro 7 + React 19 (isla) + Tailwind 4 (CSS-first) + Zod 4**. Deploy target: Netlify (SSR).
Requiere Node ≥ 22.12 (`engines` en package.json).

Estándares web aplicados: variables de entorno tipadas con `astro:env` (schema en
`astro.config.mjs`), `AbortSignal.timeout()` para timeouts de fetch, View Transitions
API entre pasos (progressive enhancement + `prefers-reduced-motion`), security headers
(`public/_headers`).

Sistema visual (Tailwind 4 CSS-first, `src/styles/global.css`): paleta **semántica**
en OKLCH (`brand`/`success`/`warn` vía `@theme` — rebrandear = editar ese bloque),
composiciones reutilizables como `@utility` (`focus-ring`, `pressable`), y tipografía
con `text-balance`/`text-pretty`. Los componentes nunca usan un hue literal.

## Architecture

```
content/              # Escenarios y catálogo de carreras (el contenido es dato, no código)
src/
├── domain/           # Entidades y enums cerrados del negocio (sin dependencias)
├── application/      # Servicios y casos de uso (selección adaptativa, perfil, funnel)
├── infrastructure/   # Repositorios, logger
├── lib/              # Schemas zod compartidos, validación, rate limiting
├── components/       # UI components (React island)
└── pages/            # Landing (Astro) y API endpoints serverless
```

### Layer Responsibilities

- **Domain**: Tipos puros + enums cerrados (carreras, dimensiones, arquetipos) — fuente única de verdad
- **Application**: Servicios con interfaces (ports), lógica determinística testeable
- **Infrastructure**: Implementaciones concretas (repositorios JSON, logger)
- **Lib**: Contratos zod usados en la frontera de entrada Y de salida del LLM
- **UI**: Componentes presentacionales; el `Simulator` es el composition root

### Flujo del perfil (SPECS §5)

`POST /api/profile` valida el request (zod) → llama al LLM con el catálogo cerrado
inyectado → valida la salida contra el schema cerrado (anti-alucinación) → 1 retry
con el error → **fallback determinístico** por reglas. Si la red o el endpoint
fallan, el cliente genera el mismo fallback localmente: el flujo nunca se rompe.

## Development

```bash
pnpm install
pnpm dev           # Start development server (http://localhost:4321)
pnpm test:unit     # Unit + contract tests (vitest)
pnpm test:e2e      # E2E del flujo crítico (playwright; requiere pnpm exec playwright install chromium)
pnpm lint          # ESLint (flat config)
pnpm typecheck     # astro sync && tsc --noEmit
pnpm build         # Build de producción (adapter Netlify)
```

Package manager: **pnpm** (versión fijada en `packageManager`). Los build scripts
nativos aprobados se declaran en `pnpm-workspace.yaml` (`allowBuilds`).

## Environment Variables

```bash
# LLM Profile Generation (choose one provider)
OPENAI_API_KEY=         # Optional: usar OpenAI (gpt-4o-mini)
OLLAMA_API_KEY=         # Optional: usar Ollama Cloud (prioridad sobre OpenAI si ambas están presentes)
OLLAMA_MODEL=           # Optional: modelo Ollama (default: gemma4:cloud)
OLLAMA_BASE_URL=        # Optional: base URL de Ollama Cloud (default: https://api.ollama.ai/api)

# Email & Analytics (optional)
RESEND_API_KEY=         # Optional: envío del reporte por email
EMAIL_FROM=             # Optional: remitente verificado en Resend (default: onboarding@resend.dev)
PUBLIC_POSTHOG_KEY=     # Optional: analítica de funnel (sin clave → tracking no-op)
```

**Notas:**
- Si configuras `OLLAMA_API_KEY`, se usa Ollama Cloud (tiene prioridad sobre OpenAI)
- Sin ninguna LLM key, la experiencia completa funciona con fallback determinístico
- El E2E en CI corre sin claves, validando el flujo con fallback

## Testing Strategy

- **Unit** (vitest): selección adaptativa, cálculo de pesos, generador de perfil
- **Contract** (vitest + zod): fixtures LLM válidas/adversariales; contenido JSON contra el contrato del motor
- **E2E** (playwright, viewport móvil): flujo crítico completo landing → share

## Decisiones documentadas (trade-offs v1)

- **Sin streaming del perfil**: la respuesta es JSON validado contra schema; validar
  un stream parcial impide el guardrail anti-alucinación. Mitigación: timeouts cortos
  (7s + retry 4s) dentro del presupuesto de 10s de Netlify Functions.
- **Rate limit en memoria**: best-effort por instancia serverless (protege del vector
  real: ráfagas). Productización → Redis/Upstash.
- **URLs del catálogo de carreras**: placeholder — verificar contra el catálogo
  oficial vigente antes del deploy (SPECS §5.3).

## License

MIT
