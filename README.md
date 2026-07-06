<div align="center">

# 🎓 Tu Primer Día como Ingenier@

**Simulador vocacional adaptativo de ingeniería — un _lead magnet_ que convierte 5 decisiones en un perfil personalizado.**

El aspirante vive 5 escenarios reales de ingeniería, sus decisiones alimentan un perfil generado por IA
(con guardrails anti-alucinación), y recibe su reporte por correo. Todo el flujo funciona incluso sin IA.

### 🚀 [Pruébalo en vivo → primer-dia-ing.netlify.app](https://primer-dia-ing.netlify.app/)

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
![Node](https://img.shields.io/badge/node-%E2%89%A5%2022.13-339933?logo=node.js&logoColor=white)
![Astro](https://img.shields.io/badge/Astro-7-BC52EE?logo=astro&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-4-06B6D4?logo=tailwindcss&logoColor=white)
![Zod](https://img.shields.io/badge/Zod-4-3E67B1?logo=zod&logoColor=white)
![Tests](https://img.shields.io/badge/tests-78%20passing-success?logo=vitest&logoColor=white)
![Coverage](https://img.shields.io/badge/coverage-96%25-success)

[Demo en vivo](https://primer-dia-ing.netlify.app/) · [Características](#-características) · [Quick start](#-quick-start) · [Arquitectura](#️-arquitectura) · [Testing](#-testing) · [Deploy](#-cicd--deploy)

</div>

---

## ✨ Características

- 🧭 **Selección adaptativa** — los escenarios se eligen según las inclinaciones que el usuario va revelando (no un cuestionario fijo).
- 🤖 **Perfil por IA con guardrails** — el LLM redacta el perfil citando decisiones literales; la salida se valida contra **enums cerrados** (carreras y arquetipos), no puede alucinar.
- 🔗 **Cadena de proveedores LLM** — Ollama Cloud (u OpenAI) → Groq → **fallback determinístico** por reglas. El flujo _nunca_ se rompe.
- 📧 **Reporte por correo** — email HTML personalizado vía Resend, con todo el contenido dinámico escapado (anti-XSS).
- 📈 **Funnel + captura de leads** — analítica de embudo y persistencia del lead en PostHog (server-side).
- 🔒 **Seguridad de serie** — env vars tipadas (`astro:env`), rate limiting por IP, security headers, timeouts con presupuesto acotado.
- 🎬 **UX pulida** — View Transitions entre pasos con degradación elegante y `prefers-reduced-motion`.
- ♿ **Rebranding en un bloque** — paleta semántica en OKLCH vía `@theme`; los componentes nunca usan un hue literal.

## 🧰 Stack

**Astro 7** (SSR) · **React 19** (isla) · **Tailwind 4** (CSS-first) · **Zod 4** · **pnpm** · Deploy en **Netlify**. Requiere **Node ≥ 22.13**.

## 🚀 Quick Start

```bash
# 1. Instalar dependencias (Node ≥ 22.13 — ver .nvmrc; pnpm vía corepack)
pnpm install

# 2. (Opcional) configurar claves — la app corre sin ellas en modo fallback
cp .env.example .env

# 3. Levantar el dev server → http://localhost:4321
pnpm dev
```

| Script                   | Qué hace                                            |
| ------------------------ | --------------------------------------------------- |
| `pnpm dev`               | Dev server (http://localhost:4321)                  |
| `pnpm build`             | Build de producción (adapter Netlify)               |
| `pnpm test:unit`         | Unit + contract tests (vitest)                      |
| `pnpm test:e2e`          | E2E del flujo crítico (Playwright)                  |
| `pnpm lint`              | ESLint (flat config, límites de complejidad/tamaño) |
| `pnpm format` / `:check` | Prettier (escribe / verifica)                       |
| `pnpm typecheck`         | `astro sync && tsc --noEmit`                        |

## 🏗️ Arquitectura

Arquitectura por capas: el dominio no depende de nada, la lógica pura vive en `lib`/`application`, y los endpoints solo orquestan.

```
content/              # Escenarios y catálogo de carreras (el contenido es dato, no código)
src/
├── domain/           # Entidades y enums cerrados del negocio (sin dependencias)
├── application/      # Servicios y casos de uso (selección adaptativa, perfil, funnel)
├── infrastructure/   # Repositorios, logger
├── lib/              # Schemas zod, validación, rate limiting, proveedores LLM,
│                     #   template de email, captura de leads (PostHog)
├── components/       # UI (React island); el Simulator es el composition root
└── pages/            # Landing (Astro) y API endpoints serverless
```

| Capa               | Responsabilidad                                                                 |
| ------------------ | ------------------------------------------------------------------------------- |
| **Domain**         | Tipos puros + enums cerrados (carreras, dimensiones, arquetipos) — única verdad |
| **Application**    | Servicios con puertos, lógica determinística testeable                          |
| **Infrastructure** | Implementaciones concretas (repositorios JSON, logger)                          |
| **Lib**            | Contratos zod usados en la frontera de entrada **y** de salida del LLM          |
| **UI**             | Componentes presentacionales; `Simulator` es el composition root                |

### 🔄 Flujo del perfil (SPECS §5)

```
POST /api/profile
  └─ valida request (zod)
       └─ cadena LLM: Ollama/OpenAI → Groq        (catálogo cerrado inyectado)
            └─ valida salida vs. schema cerrado    (anti-alucinación)
                 └─ 1 retry con el error
                      └─ fallback determinístico    ← el flujo nunca se rompe
```

Toda la cadena está acotada por un presupuesto global (`REQUEST_DEADLINE_MS = 9s`) por debajo del corte de Netlify.
Si la red o el endpoint fallan, el cliente genera el mismo fallback localmente.

### 📥 Captura de leads

`POST /api/email` valida email + consentimiento explícito, **persiste el lead en PostHog** (server-side:
`distinctId = email`, `$set` con nombre/arquetipo/carreras) y envía el reporte vía Resend. La captura no
depende del envío y es no-op sin clave de PostHog.

## ⚙️ Variables de entorno

Todas son **opcionales**: sin claves, la experiencia completa funciona con el fallback determinístico.

```bash
# LLM — cadena de proveedores
OPENAI_API_KEY=         # OpenAI (gpt-4o-mini)
OLLAMA_API_KEY=         # Ollama Cloud (prioridad sobre OpenAI si ambas están presentes)
OLLAMA_MODEL=           # default: gemma4:cloud
OLLAMA_BASE_URL=        # default: https://api.ollama.ai/api
GROQ_API_KEY=           # fallback secundario antes del determinístico
GROQ_MODEL=             # default: qwen/qwen3.6-27b

# Email & Analytics
RESEND_API_KEY=         # envío del reporte por email
EMAIL_FROM=             # remitente verificado en Resend (default: onboarding@resend.dev)
PUBLIC_POSTHOG_KEY=     # funnel + captura de leads (sin clave → todo no-op)
PUBLIC_POSTHOG_HOST=    # default: https://us.i.posthog.com
```

> Orden de la cadena LLM: **Ollama** (u OpenAI si no hay Ollama) → **Groq** → **fallback determinístico**.
> Ver [.env.example](.env.example) para el archivo de referencia completo.

## 🧪 Testing

- **Unit** (vitest) — selección adaptativa, cálculo de pesos, generador de perfil, proveedores LLM (mock de `fetch`), template de email (anti-XSS + divulgación legal), captura de leads (mock de `posthog-node`).
- **Contract** (vitest + zod) — fixtures LLM válidas/adversariales (carrera inexistente, arquetipo inventado, JSON malformado).
- **E2E** (Playwright, viewport móvil) — flujo crítico completo: landing → 5 escenarios → perfil → email → share, corriendo **sin API keys** con el fallback.
- **Cobertura** — umbral mínimo 80% (branches/functions/lines/statements) sobre `application`/`lib`/`domain`.

## 📦 CI/CD & Deploy

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) corre en cada push/PR a `main`:

- **quality** — `format:check` → `lint` → `typecheck` → `test:unit` → `build`
- **e2e** — Playwright (Chromium) sobre el flujo crítico; sube el reporte como artefacto

Deploy en **Netlify** (SSR vía `@astrojs/netlify`) — producción: [primer-dia-ing.netlify.app](https://primer-dia-ing.netlify.app/) — config en [`netlify.toml`](netlify.toml). El timeout de la función es
fijo por plan (10s en el gratuito) y **no** se configura por toml; el presupuesto interno de 9s en `/api/profile`
garantiza responder antes del corte.

## 🧭 Decisiones documentadas (trade-offs v1)

- **Sin streaming del perfil** — la respuesta es JSON validado contra schema; validar un stream parcial rompe el guardrail anti-alucinación. Mitigación: timeouts cortos (7s + retry 2s) dentro de un presupuesto global de 9s.
- **Rate limit en memoria** — best-effort por instancia serverless (protege del vector real: ráfagas). Productización → Redis/Upstash.
- **URLs del catálogo de carreras** — verificadas contra el catálogo oficial de galileo.edu (`url_verified` en [content/careers.json](content/careers.json)). Algunas modalidades quedan marcadas `modalities_verified: false` a la espera de confirmación oficial.

Más contexto: investigación y fundamentación (resumen 1–2 págs) en [`foundation/INVESTIGACION-RESUMEN.md`](foundation/INVESTIGACION-RESUMEN.md) — detalle en [`foundation/IDEA.md`](foundation/IDEA.md) · uso de IA en [`AI_USAGE.md`](AI_USAGE.md) · las 12 leyes de UX en [`foundation/UX_LAWS.md`](foundation/UX_LAWS.md).

## 🤝 Contributing

Las contribuciones son bienvenidas. Lee la [**guía de contribución**](CONTRIBUTING.md) para el flujo de trabajo y las puertas de calidad.

## 📄 License

[MIT](LICENSE) © David ([@DavidDevGt](https://github.com/DavidDevGt))
