# Contributing

Gracias por contribuir. Esta guía resume el flujo de trabajo y las puertas de calidad.

## Requisitos

- **Node** ≥ 22.12 (ver [.nvmrc](.nvmrc): `nvm use`)
- **pnpm** (versión fijada en `packageManager`): `corepack enable`

```bash
pnpm install
cp .env.example .env   # opcional: la app corre sin claves (modo fallback)
pnpm dev
```

## Puertas de calidad (deben pasar antes del PR)

El pipeline de [CI](.github/workflows/ci.yml) las ejecuta en cada push/PR a `main`.
Córrelas en local antes de abrir el PR:

```bash
pnpm format:check   # Prettier (usa pnpm format para autofix)
pnpm lint           # ESLint (flat config)
pnpm typecheck      # astro sync && tsc --noEmit
pnpm test:unit      # Vitest (cobertura mínima 80%)
pnpm build          # Build de producción
pnpm test:e2e       # Playwright (requiere: pnpm exec playwright install chromium)
```

## Convenciones

- **Estilo**: Prettier + ESLint son la fuente de verdad. No pelees con el formatter.
- **Límites de ESLint**: funciones ≤ 60 líneas, complejidad ≤ 10, archivos ≤ 300 líneas.
  Si los rozas, extrae helpers en vez de subir el límite.
- **Arquitectura por capas** (ver [README](README.md#architecture)): `domain` no importa
  nada; `lib`/`application` contienen la lógica pura testeable; los endpoints orquestan.
- **Enums cerrados**: carreras, dimensiones y arquetipos viven en `src/domain/types.ts`
  como única fuente de verdad; el LLM se valida contra ellos (no inventar valores).
- **Datos vs. código**: escenarios y catálogo de carreras son JSON en `content/`.
- **PII**: nunca registrar el email completo en logs (usar `maskEmail`).

## Commits y PRs

- Mensajes en formato convencional (`feat:`, `fix:`, `refactor:`, `test:`, `docs:`…).
- Un PR = un cambio coherente, con tests para la lógica nueva.
- Describe el trade-off si tomas una decisión no obvia.

## Tests

- Lógica pura (`application`/`lib`/`domain`) → unit tests (vitest).
- UI y endpoints → E2E (Playwright).
- Integraciones externas (LLM, PostHog) → mock del cliente/`fetch` en el unit test.
