# IDEA.md — Tu Primer Día de Ingeniería

> **Lead Magnet Tool para captación de estudiantes de ingeniería (pregrado)**
> Prueba Técnica E2E — Ingeniero de Software Senior (IA)
> Autor: David Vargas · Repo: `uGES_test`

---

## 1. El problema

Las universidades compiten por aspirantes que llegan a su primer contacto con **dos inquietudes dominantes que el marketing tradicional no resuelve**:

1. **"¿Esta carrera es realmente para mí?"** — El aspirante no sabe qué _hace_ un ingeniero en el día a día. Elige por percepción, no por experiencia.
2. **"¿Es viable para mi realidad económica?"** — En Guatemala, una parte importante de los estudiantes trabaja mientras estudia; la decisión de carrera es también una decisión financiera y de horario.

El costo del error es doble y medible:

- **Para el estudiante:** elegir mal implica perder tiempo, dinero y motivación.
- **Para la universidad:** la deserción de primer año en América Latina ronda el **21–33%** (Colombia 31%, Chile 21%, Perú 33%; Behr, 2020 vía Rev. Hacedor 2023). Entre sus determinantes documentados: problemas financieros, bajo rendimiento y **elección equivocada de la carrera** — un estudio incluido en la revisión sistemática 2020–2024 reporta que el **51.2%** de los estudiantes desertores dijo haber elegido la profesión equivocada (Quincho Apumayta et al., 2024). Cada aspirante mal alineado es costo de adquisición perdido + deserción futura.

**Oportunidad:** una herramienta que ataque la "percepción equivocada de la carrera" _antes_ de la inscripción no solo capta leads — capta leads **mejor calificados** y con menor riesgo de deserción. Es una herramienta de marketing y de retención al mismo tiempo.

---

## 2. Perfil del usuario objetivo

**"El aspirante indeciso guatemalteco"** — 16 a 19 años, cursando 4to/5to bachillerato o diversificado (o recién graduado), primer acercamiento con la universidad.

| Dimensión                                    | Evidencia                                                                                                                                                                                                                                                                                  |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Decisión socioeconómica primero**          | Estudio con 180 estudiantes de primer ingreso en universidad privada de Guatemala: factores socioeconómicos son los más influyentes (34%), seguidos de tecnológicos (33%) y académicos (23%) (Coronado Murga, Ciencia Latina 2025).                                                        |
| **Probablemente trabajará mientras estudia** | La propia oferta universitaria guatemalteca lo confirma: existen modalidades vespertinas, virtuales, sabatinas y flexibles precisamente para quien trabaja (verificable en los catálogos oficiales; p. ej., las modalidades por carrera de Universidad Galileo en `content/careers.json`). |
| **Escéptico del marketing pulido**           | Solo 35% de la Gen Z inicia su búsqueda con una institución en mente; 85% cruza información en múltiples fuentes; 90% usa más de una plataforma para decidir (State of College Search 2025). Detectan lo falso: la honestidad convierte más que la promesa.                                |
| **Mobile-first, formato corto**              | Descubre por TikTok/Instagram/Google desde el teléfono. Cualquier experiencia > 5 minutos o desktop-first pierde a la mayoría.                                                                                                                                                             |
| **Responde a interactividad**                | El contenido interactivo genera decisiones de compra/inscripción con mucho más peso que el estático; las historias y experiencias reales resuenan más que campañas institucionales (E-Expectations 2025, Eduventures 2024).                                                                |

---

## 3. Hipótesis de valor (verificable)

> **Si** un aspirante indeciso _experimenta_ problemas de ingeniería mediante micro-escenarios de decisión y recibe un **perfil personalizado generado por IA** que conecta _sus decisiones específicas_ con una carrera y una modalidad concreta de la universidad,
> **entonces** ≥ 55% de quienes inicien completarán el flujo y ≥ 25% de quienes completen dejarán su contacto,
> **porque** la personalización genuina resuelve sus dos inquietudes reales (percepción equivocada de la carrera + viabilidad económica) mejor que cualquier contenido estático.

Cada umbral tiene benchmark detrás (ver §5).

---

## 4. Alternativas consideradas y decisión

| Alternativa                                                         | Análisis                                                                                                                                                                                                                      | Veredicto      |
| ------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- |
| **Test vocacional clásico** (10 preguntas → 4 resultados enlatados) | Es un formulario disfrazado — justo lo que el brief excluye. Resultados genéricos, cero diferenciación, es lo que propondrá la mayoría.                                                                                       | ❌             |
| **Calculadora de ROI / salarios**                                   | Ataca el factor socioeconómico (34%) pero ignora el vocacional. Fría, no compartible, no genera vínculo emocional.                                                                                                            | ❌             |
| **Chatbot de admisiones**                                           | Requiere que el usuario sepa qué preguntar (carga cognitiva alta). Categoría saturada; difícil demostrar valor en el primer uso.                                                                                              | ❌             |
| **Tour virtual / juego 3D**                                         | Alto costo de producción para 6–10h. No personaliza ni captura datos de decisión.                                                                                                                                             | ❌             |
| **Simulador conversacional adaptativo de escenarios** ✅            | Combina lo vocacional (vivir la carrera) y lo socioeconómico (modalidad/horario). Formato quiz-interactivo: la clase con mejor conversión documentada. IA en _runtime_ (adaptación + perfil generado), no solo en desarrollo. | ✅ **Elegida** |

### Por qué el formato gana — evidencia de conversión

- Conversión promedio inicio→lead de quizzes interactivos: **40.1%**; inicio→finalización: **65%** (Interact, base de 80M+ leads). La landing page mediana convierte al **6.6%** (Unbounce, 41,000 páginas). _Nota metodológica: los denominadores difieren — se detalla en las métricas para comparar con rigor._
- Lead magnets interactivos convierten **2.4×** más que PDFs estáticos (Digital Applied, benchmarks 2026; en línea con el clásico 2× de Demand Metric para contenido interactivo) — la razón por la que el brief los excluye.
- Quizzes **adaptativos con IA** (preguntas que cambian según respuestas previas): conversión promedio **47.3%** (ScoreApp, 22,000 funnels). → Justifica que la IA opere en runtime.
- Tácticas con efecto medido: CTA personalizado según respuestas (**202%** mejor que el genérico; HubSpot, análisis de 330,000 CTAs), barra de progreso visible, una pregunta por pantalla, gate de email _después_ de mostrar un resumen del valor.

---

## 5. La solución: "Tu Primer Día de Ingeniería"

Un **simulador narrativo adaptativo** (web, mobile-first, < 4 minutos) donde el aspirante es el **protagonista de una sola historia continua: su primer día de práctica** en un grupo corporativo guatemalteco ficticio, con una ingeniera mentora recurrente (Andrea), un reloj que avanza como barra de progreso y **una consecuencia visible después de cada decisión**. No son viñetas sueltas ni preguntas de quiz: cada decisión cierra con _qué pasó gracias a lo que elegiste_ — la sensación de **"me sentí capaz"** es el producto emocional real de la herramienta. _(Racional: la propia investigación de §2 indica que para Gen Z las historias y experiencias reales resuenan más que los formatos institucionales.)_

> **Universidad objetivo:** Universidad Galileo (Guatemala). El catálogo cerrado de
> carreras (`content/careers.json`) y las señales de cada escenario mapean a su oferta
> real de ingenierías (FISICC, FACTI, IRE, FABIQ, FICON). La identidad visual de la
> herramienta (negro carbón + dorado) replica la de la universidad.

Beats del día (5 mostrados de un pool de 8, extraídos de problemas de las ingenierías de Galileo):

- **3:07 a.m. — cold open:** ayer te agregaron al chat del equipo; el sistema del banco está caído y nadie en el país puede pagar con tarjeta. ¿Hablás o te quedás callado? _(Sistemas)_
- **9:00 a.m.:** la planta desperdicia el 12% del material y la auditoría llega hoy _(Industrial)_
- **10:30 a.m.:** el equipo de robótica que patrocina la empresa te pide ayuda: el presupuesto alcanza para sensores precisos o para más actuadores, no ambos _(Mecatrónica / Electrónica)_
- **1:30 p.m.:** un insumo del proceso puede ser más limpio o más barato, no ambos — y te preguntan a vos _(Química / Sostenibilidad)_
- **3:00 p.m.:** la obra de la nueva sede perdió la mitad del presupuesto y el plazo sigue intacto _(Construcción)_

Ninguna opción es "correcta": cada una revela una inclinación, y su consecuencia (1–2 líneas pre-escritas) muestra un resultado interesante distinto — nunca un castigo. Inmersión con latencia cero y costo LLM cero.

**El motor adapta** el siguiente beat según las decisiones previas (reglas determinísticas: latencia y costo cero) y, al final, **la IA genera un perfil único** (no enlatado) que:

1. Recomienda 1–2 ingenierías concretas del catálogo real de la universidad, **citando las decisiones específicas** del usuario — y los momentos del día en que las tomó — como justificación.
2. Incluye un **reality check honesto**: qué le va a costar, cómo es el primer año — la honestidad es la estrategia de conversión con Gen Z.
3. Añade la **capa socioeconómica**: salidas laborales en Guatemala y match con modalidad (nocturna / sabatina / virtual) si indicó que trabaja.
4. Muestra el **resumen gratis**; el reporte completo comparativo llega **por correo** → captura del lead con el valor ya entregado (cero fricción previa, como exige el brief).
5. Genera una **share card** visual del perfil → loop viral incorporado.

### Doble argumento de negocio

1. **Captación:** leads con datos de intención reales (zero-party data: cada decisión es señal para segmentar el seguimiento de admisiones).
2. **Retención:** expectativas alineadas antes de inscribirse = menor riesgo de deserción de primer año. Nadie más va a articular este segundo valor.

---

## 6. Restricciones aceptadas (scope honesto)

- **No es un instrumento psicométrico.** Es orientación exploratoria; el copy lo declara. La IA solo puede recomendar carreras de una lista cerrada (guardrail anti-alucinación).
- **6–10 horas de construcción** → prototipo funcional desplegado, no producto final. El plan (PLAN.md) prioriza el flujo crítico completo sobre features secundarias.
- **Presupuesto de inferencia:** costo por sesión estimado y documentado en SPECS.md; modelo económico por defecto con fallback.

---

## 7. Fuentes

1. Coronado Murga, O. R. (2025). _Factores que influyen en la elección de la carrera universitaria_. Ciencia Latina Revista Científica Multidisciplinar. (n=180, universidad privada, Guatemala)
2. Escalante, Medina & Vásquez (2023). _La deserción universitaria: un problema no resuelto en el Perú_. Rev. Hacedor 7(1). (datos regionales de deserción, Behr 2020)
3. Quincho Apumayta, R. et al. (2024). _University Dropout: A Systematic Review of the Main Determinant Factors (2020–2024)_. PMC11561383. (elección equivocada de la profesión: 51.2% de desertores; factores financieros y de rendimiento)
4. Interact (2026). _Quiz Conversion Rate Report_. (40.1% inicio→lead; 65% inicio→fin; 80M+ leads)
5. Unbounce (2024–2025). _Conversion Benchmark Report_. (landing page mediana: 6.6%)
6. ScoreApp (2026). _Global quiz funnel benchmark_ (22,000 funnels; adaptativos IA: 47.3%)
7. Manaferra (2025). _State of College Search — Gen Z_. (35% / 85% / 90%)
8. Ruffalo Noel Levitz (2025). _E-Expectations Trend Report_; Eduventures (2024). _Student Sentiment Report_.
9. Digital Applied (2026). _Lead Magnet Conversion Benchmarks_. (interactivo 2.4× vs. PDF estático); Demand Metric. _Interactive Content study_ (2× vs. contenido pasivo)
10. HubSpot. _Análisis de 330,000 CTAs_. (CTA personalizado: 202% mejor que el genérico)
