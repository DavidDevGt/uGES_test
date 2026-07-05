# SPECS.md — Especificaciones funcionales y técnicas

> **Metodología: spec-driven development.** Este documento es la fuente de verdad que dirige la generación de código asistida por IA. El código que contradiga estas specs se rechaza en revisión. Cambios a las specs → PR sobre este archivo primero, código después.
>
> Proyecto: **Tu Primer Día de Ingeniería** — simulador conversacional adaptativo (lead magnet).

---

## 1. Objetivo del sistema

Entregar a un aspirante de 16–19 años, en **menos de 4 minutos y desde su teléfono**, una experiencia de decisión sobre problemas de ingeniería que culmina en un **perfil personalizado generado por LLM**, capturando el lead **después** de entregar valor.

**No-objetivos (v1):** cuentas de usuario, panel de administración, multi-idioma, test psicométrico validado, CMS de escenarios.

---

## 2. Recorrido del usuario (funcional)

```
[S0 Landing] → [S1 Contexto] → [S2..S6 Escenarios ×5] → [S7 Generando…]
→ [S8 Perfil (resumen)] → [S9 Gate email → reporte completo] → [S10 Share]
```

### S0 · Landing

- **Hook en una línea:** "Analiza 5 problemas de ingeniería y descubre cuál se adapta mejor a ti." Subtítulo: "4 minutos · gratis · sin registro".
- Un solo CTA: `Empezar`. Sin menú, sin distracciones. Emite `landing_view`; CTA emite `sim_start`.
- **RNF:** LCP < 2.5s en 4G; diseño mobile-first (360px base).

### S1 · Contexto (1 pantalla, 3 taps máximo)

Tres selecciones rápidas tipo chip (no formulario, sin texto libre):

1. "¿En qué año vas?" → 4to / 5to / graduado / otro
2. "¿Trabajás o vas a trabajar mientras estudiás?" → sí / no / no sé
3. "¿Qué te llama más hoy?" → construir cosas / resolver misterios / organizar el caos / crear tecnología

- Salida: `UserContext` que condiciona la selección de escenarios y la capa socioeconómica del perfil.

### S2–S6 · Escenarios (núcleo)

- **5 escenarios**, uno por pantalla, con **barra de progreso** siempre visible (efecto medido: +20% finalización).
- Anatomía de un escenario: narrativa de 2–3 líneas en segunda persona + situación de decisión + **3 opciones de acción** (ninguna "correcta"; cada una revela una inclinación).
- **Adaptatividad (regla determinística, no LLM):** el motor selecciona el siguiente escenario del pool según las inclinaciones acumuladas — si el usuario puntúa alto en `builder`, el escenario 4 profundiza en hardware vs. software; si puntúa alto en `optimizer`, profundiza en procesos vs. logística. Pool total: **8 escenarios**, se muestran 5.
  - _Racional:_ adaptar con reglas mantiene latencia cero y costo cero entre pantallas; el LLM se reserva para donde aporta valor único (el perfil). Los quizzes adaptativos convierten mejor (47.3% benchmark ScoreApp) — la adaptación es requisito, el mecanismo es decisión de ingeniería.
- Cada respuesta emite `scenario_completed` con `{scenario_id, choice_id, elapsed_ms}`.

#### Pool de escenarios (contenido v1)

| ID                | Situación                                                                | Ejes que mide                   | Carrera(s) señal          |
| ----------------- | ------------------------------------------------------------------------ | ------------------------------- | ------------------------- |
| `sys-outage`      | Sistema de un banco caído a las 3 a.m.; el equipo entra en pánico        | análisis bajo presión, sistemas | Sistemas                  |
| `factory-waste`   | Línea de producción desperdicia 12% de material                          | optimización, procesos          | Industrial                |
| `robot-parts`     | Presupuesto limitado para sensores/actuadores de un robot de competencia | hardware, trade-offs            | Mecatrónica / Electrónica |
| `green-chem`      | Proceso químico: más limpio o más barato, no ambos                       | ética, sostenibilidad, química  | Química                   |
| `site-budget`     | Obra con presupuesto recortado a la mitad, plazo intacto                 | gestión, estructura             | Construcción              |
| `net-down`        | Conectar 3 sedes con caída intermitente de red                           | redes, telecom                  | Telecomunicaciones        |
| `data-mystery`    | Las ventas caen y nadie sabe por qué; hay datos crudos                   | datos, hipótesis                | Sistemas / Industrial     |
| `automation-call` | Tarea manual de 6 horas semanales de un equipo                           | automatización, criterio        | Sistemas / Mecatrónica    |

- Cada opción de cada escenario tiene **pesos** hacia un vector de 6 dimensiones: `{builder, debugger, optimizer, designer, leader, analyst}`. Los pesos viven en `content/scenarios.json` — el contenido es dato, no código (escalabilidad a otras facultades = editar JSON).

### S7 · Generación del perfil

- Pantalla de espera con micro-copy rotativo ("Analizando tus decisiones…"). **Streaming** del texto del perfil en cuanto llegan los primeros tokens.
- **RNF:** primer token < 3s p95; perfil completo < 12s p95. Si la API falla o excede 15s → **fallback determinístico** (plantilla por reglas usando el vector de dimensiones) con mensaje transparente. El flujo nunca se rompe.

### S8 · Perfil (el momento de valor)

Estructura fija del resultado (el LLM llena, no inventa la estructura):

1. **Titular de arquetipo** — p. ej. "Perfil: Constructor de Sistemas" (de un set cerrado de 6).
2. **Por qué** — 2–3 frases que **citan decisiones concretas del usuario** ("Cuando el sistema del banco cayó, elegiste aislar el problema antes que reiniciar todo: eso es pensamiento de ingeniero de sistemas").
3. **Tu carrera match** — 1 principal + 1 alternativa, **solo del catálogo cerrado** (§5.3).
4. **Reality check honesto** — 2 frases: qué le va a costar, cómo es el primer año.
5. **Tu realidad** — si `works=true`: modalidades compatibles (nocturna/sabatina/virtual) + nota de empleabilidad local.
6. CTA primario: `Recibí tu reporte completo` (→ S9). CTA secundario: `Conocer la carrera` (emite `cta_carrera_clicked`, link a la página oficial de la carrera).

### S9 · Gate de email

- **Después** del valor, nunca antes. Un solo campo (email); cada campo extra reduce conversión 40–60%.
- Promesa concreta: "Tu reporte completo: comparativa de tus 2 carreras, plan de primer año y costos/modalidades — en tu correo en 1 minuto."
- Checkbox simple de consentimiento (usuario potencialmente menor: solo email, ningún otro dato personal). Emite `email_submitted`.
- v1 del "reporte": el mismo perfil extendido renderizado a email (Resend, tier gratuito). No PDF.

### S10 · Share card

- Imagen 1080×1920 (formato story) generada client-side (canvas/`html-to-image`): arquetipo + 1 línea del perfil + URL corta. Botón nativo `navigator.share` con fallback a descarga. Emite `share_clicked`.

---

## 3. Arquitectura

```
┌──────────────────────────────────────────────┐
│  Frontend: Astro + isla React (simulador)     │
│  Tailwind · mobile-first · estado en memoria  │
└──────────────┬───────────────────────────────┘
               │ POST /api/profile  (JSON)
┌──────────────▼───────────────────────────────┐
│  Serverless function (Netlify/Vercel, TS)     │
│  1. valida input (zod)                        │
│  2. arma prompt (system + decisiones)         │
│  3. llama LLM con streaming                   │
│  4. valida output (zod) → stream al cliente   │
│  5. fallback por reglas si falla/timeout      │
└──────────────┬───────────────────────────────┘
               │
        LLM API (modelo económico)      PostHog (eventos)
               │                        Resend (email reporte)
```

**Decisiones y racional:**

- **Astro + isla React:** contenido estático rapidísimo (landing) + interactividad aislada donde se necesita. Stack ya dominado → menos riesgo en presupuesto de 6–10h.
- **TypeScript end-to-end** (alineado al stack valorado en la posición). Validación con `zod` en frontera de entrada Y de salida del LLM.
- **Sin base de datos en v1:** los leads viven en PostHog (evento con email) + Resend. Un Postgres aquí sería sobre-ingeniería para un prototipo; se documenta como paso de productización.
- **Estado del simulador en memoria** (React state). Sin localStorage: sesión corta (< 4 min), la persistencia no aporta.

---

## 4. Contratos de datos

```ts
// UserContext (S1)
type UserContext = {
  year: '4to' | '5to' | 'grad' | 'otro';
  works: 'si' | 'no' | 'nose';
  vibe: 'construir' | 'misterios' | 'caos' | 'tecnologia';
};

// Decisión por escenario
type Decision = {
  scenarioId: string;
  choiceId: string;
  choiceLabel: string; // texto literal — el prompt lo cita
  weights: Partial<Record<Dim, number>>;
  elapsedMs: number;
};

type Dim = 'builder' | 'debugger' | 'optimizer' | 'designer' | 'leader' | 'analyst';

// POST /api/profile — request
type ProfileRequest = { context: UserContext; decisions: Decision[] };

// POST /api/profile — response (schema que el LLM DEBE cumplir)
type ProfileResponse = {
  archetype: string; // uno de 6 valores cerrados
  why: string; // 2–3 frases, cita ≥2 decisiones literales
  primaryCareer: CareerId; // enum cerrado — ver §5.3
  altCareer: CareerId;
  realityCheck: string; // 2 frases, tono honesto no desalentador
  yourReality: string | null; // solo si works === "si"
};
```

---

## 5. Subsistema LLM (el corazón técnico)

### 5.1 Prompt (arquitectura)

- **System prompt:** rol ("orientador vocacional honesto, cercano y profesional, español latinoamericano neutro, tuteo — sin voseo"), formato de salida **JSON estricto** según schema, prohibiciones (no inventar carreras, no prometer salarios exactos, no tono de horóscopo, no diagnóstico).
- **Contexto inyectado:** catálogo cerrado de carreras (§5.3) con 2 líneas por carrera + modalidades; vector de dimensiones calculado; **decisiones literales** del usuario (`choiceLabel`) — la materia prima de la personalización.
- **Instrucción clave de calidad:** "El campo `why` debe citar al menos 2 decisiones textuales del usuario y conectarlas con la carrera. Si no puedes conectar, elige la conexión más plausible desde los pesos — nunca inventes una decisión que no tomó."

### 5.2 Guardrails (en orden de ejecución)

1. `zod.parse` del request (entrada basura → 400).
2. Salida del LLM → `zod.parse` contra `ProfileResponse`. Falla → **1 retry** con el error en el prompt. Segunda falla → fallback determinístico.
3. `primaryCareer`/`altCareer` validados contra el **enum cerrado** — el LLM no puede recomendar nada fuera del catálogo (anti-alucinación estructural).
4. Timeout duro 15s → fallback.
5. Rate limit por IP (10 req/h) — costo bajo control.
6. Sin PII en el prompt (el email nunca toca el LLM).

### 5.3 Catálogo cerrado de carreras (contenido, `content/careers.json`)

`sistemas` · `electronica` · `mecatronica` · `telecom` · `industrial` · `administrativa` · `quimica` · `construccion` — con nombre oficial, facultad, duración, modalidades disponibles y URL oficial. _Fuente: catálogo público de ingenierías de la universidad; verificar vigencia antes del deploy._

### 5.4 Costo por sesión (preparar el número exacto)

1 llamada LLM por sesión completa. Estimación: ~1.2k tokens de entrada + ~450 de salida con un modelo económico (clase Haiku/mini) → **fracción de centavo de USD por sesión; ~$1–2 USD por cada 1,000 perfiles generados**. Calcular el número final con el pricing vigente del modelo elegido y ponerlo en la presentación. Es una respuesta que gana entrevistas.

---

## 6. Contenido y tono

- **Voz:** cercana, honesta y profesional; tuteo, sin voseo. Prohibido: "¡Descubre tu futuro!" Permitido: "Nadie nace sabiendo qué estudiar. Prueba esto."
- Los 8 escenarios y sus 24 opciones se redactan a mano (decisión NO delegada a IA — es el diseño pedagógico del producto). La IA puede proponer borradores; la selección y el ajuste de pesos son criterio propio.
- Disclaimer visible en S8: "Esto es orientación para explorar, no un examen ni un diagnóstico."

---

## 7. Instrumentación (PostHog)

| Evento                | Props                                        | Responde a                             |
| --------------------- | -------------------------------------------- | -------------------------------------- |
| `landing_view`        | `ref` (utm)                                  | tráfico y fuente                       |
| `sim_start`           | —                                            | tasa de inicio                         |
| `scenario_completed`  | `scenario_id, choice_id, elapsed_ms, step_n` | drop-off por paso, tiempos             |
| `sim_complete`        | `total_ms, archetype`                        | finalización, distribución de perfiles |
| `profile_fallback`    | `reason`                                     | salud del subsistema LLM               |
| `email_submitted`     | `archetype`                                  | conversión a lead por segmento         |
| `cta_carrera_clicked` | `career`                                     | intención de inscripción               |
| `share_clicked`       | `method`                                     | loop viral                             |

Session replays activados. Los funnels de PLAN.md §4 se construyen sobre estos eventos, sin trabajo extra.

---

## 8. Calidad y pruebas

- **E2E (Playwright), flujo crítico:** landing → 5 escenarios → perfil renderizado → email enviado. Corre en CI (GitHub Actions) contra preview deploy. _Un lead magnet caído capta cero leads: el test E2E es la métrica de disponibilidad del negocio._
- **Unit:** motor de selección adaptativa de escenarios (determinístico → trivial de testear); cálculo del vector de pesos; fallback determinístico.
- **Contract:** fixtures de respuestas LLM válidas/inválidas contra el schema `zod` (incluye casos adversariales: JSON malformado, carrera inexistente, tono fuera de lugar).
- **Manual:** matriz iPhone SE / Android gama media / desktop; 3G throttling.

---

## 9. Definition of Done (v1)

- [ ] URL pública funcional end-to-end, mobile-first, sin registro previo.
- [ ] 8 escenarios en `content/scenarios.json`, 5 mostrados adaptativamente.
- [ ] Perfil LLM con streaming + fallback determinístico probado (matar la API key y verificar).
- [ ] Los 8 eventos emitiendo a PostHog; funnel visible en dashboard.
- [ ] Email de reporte llegando (Resend) tras `email_submitted`.
- [ ] Share card generándose y compartible en móvil.
- [ ] Test E2E Playwright verde en CI.
- [ ] `AI_USAGE.md` completo; `IDEA.md` y `PLAN.md` actualizados con resultados de validación.
- [ ] Costo por sesión calculado con pricing real y documentado.
