# PLAN.md — Plan de ejecución E2E

> Presupuesto total: **6–10 horas** de dedicación en **4–5 días** calendario.
> Principio rector: **el proceso documentado vale tanto como la herramienta.** Se evalúa el ciclo completo (investigar → decidir → construir → medir → validar → defender), no solo el código.

---

## 0. Mapa: modelo mental E2E del brief → artefactos de este repo

| Paso del brief                   | Artefacto que lo cubre                                 | Estado |
| -------------------------------- | ------------------------------------------------------ | ------ |
| 1. Investigar al usuario         | `IDEA.md` §2 (hallazgos con fuentes)                   | ✅     |
| 2. Problema + hipótesis de valor | `IDEA.md` §1, §3 (hipótesis verificable con umbrales)  | ✅     |
| 3. Fundamentar la decisión       | `IDEA.md` §4 (matriz de alternativas + evidencia)      | ✅     |
| 4. Diseñar la solución           | `SPECS.md` (specs funcionales y técnicas)              | ✅     |
| 5. Construir con IA              | Código dirigido por `SPECS.md` + `AI_USAGE.md`         | ⬜     |
| 6. Métricas de éxito             | Este documento §4 + instrumentación en `SPECS.md` §7   | ✅     |
| 7. Validación                    | Este documento §5 (protocolo + criterios de replanteo) | ⬜     |
| 8. Ownership                     | Presentación §6 + defensa técnica                      | ⬜     |

---

## 1. Presupuesto de horas (target: 9h)

| Fase                                     | Horas | Salida                                                   |
| ---------------------------------------- | ----- | -------------------------------------------------------- |
| F0 · Investigación y fundamentación      | 1.5h  | `IDEA.md` (hecho)                                        |
| F1 · Especificación                      | 1.0h  | `SPECS.md` (hecho) — dirige la generación de código      |
| F2 · Construcción núcleo (flujo crítico) | 3.0h  | Simulador funcional: escenarios → perfil IA → gate email |
| F3 · Pulido + share card + analítica     | 1.5h  | PostHog integrado, share card, copy final                |
| F4 · Validación con usuarios             | 1.0h  | 5–8 sesiones, hallazgos, 1–2 iteraciones documentadas    |
| F5 · Deploy + QA + documentación de IA   | 0.5h  | URL en producción, test E2E Playwright, `AI_USAGE.md`    |
| F6 · Presentación ejecutiva              | 0.5h  | Deck 10–15 min                                           |

**Regla de corte de scope:** si F2 excede 3.5h → recortar de 6 a 4 escenarios y eliminar animaciones. El flujo crítico completo (inicio → perfil → lead) es innegociable; todo lo demás es prescindible.

---

## 2. Cronograma sugerido (5 días)

- **Día 1:** F0 + F1 (cerrado). Congelar specs — cambios posteriores solo por hallazgos de validación.
- **Día 2:** F2. Al final del día: flujo crítico funcionando en local con datos reales.
- **Día 3:** F3 + deploy temprano a producción (validar con la URL real, no con localhost).
- **Día 4:** F4 (validación con usuarios) + iteración sobre hallazgos.
- **Día 5:** F5 + F6. Ensayo de la presentación en voz alta, 2 veces, con cronómetro.

---

## 3. Entregables (checklist del brief)

- [ ] **Herramienta desplegada** — URL pública, utilizable end-to-end sin registro previo.
- [x] **Documento de investigación y fundamentación (1–2 págs)** — `INVESTIGACION-RESUMEN.md` (formato del entregable); detalle completo en `IDEA.md`.
- [ ] **Definición de métricas** — §4 de este documento + eventos en `SPECS.md` §7.
- [x] **Plan de validación** — §5 de este documento, ejecutado: primera ronda con 6 usuarios reales (resultados en §5).
- [ ] **Documentación del uso de IA** — `AI_USAGE.md` (formato en §7).
- [ ] **Presentación ejecutiva 10–15 min** — audiencia no técnica (guion en §6).

---

## 4. Métricas de éxito

### Funnel instrumentado (PostHog)

```
landing_view → sim_start → scenario_completed(n) → sim_complete
→ email_submitted → share_clicked → cta_carrera_clicked
```

| Métrica                  | Definición (denominador explícito)             | Target         | Benchmark de referencia                                                     |
| ------------------------ | ---------------------------------------------- | -------------- | --------------------------------------------------------------------------- |
| Tasa de inicio           | sim_start / landing_view                       | ≥ 40%          | Mide el hook de la propuesta                                                |
| **Tasa de finalización** | sim_complete / sim_start                       | **≥ 55%**      | 65% promedio de la industria (Interact)                                     |
| **Conversión a lead**    | email_submitted / sim_complete                 | **≥ 25%**      | 40.1% industria; target conservador: tráfico frío, mercado local, sin marca |
| Tiempo a primer valor    | mediana inicio → perfil visible                | < 4 min        | Regla mobile Gen Z                                                          |
| Tasa de compartido       | share_clicked / sim_complete                   | ≥ 10%          | Loop viral                                                                  |
| **Métrica de negocio**   | cta_carrera_clicked / email_submitted          | ≥ 30%          | Intención real de inscripción                                               |
| Drop-off por escenario   | abandono en scenario_n / llegadas a scenario_n | < 12% por paso | Detecta el escenario roto                                                   |

**Nota de rigor:** un quiz "al 40%" y una landing "al 6.6%" miden eventos con denominadores distintos; cada métrica aquí declara el suyo para evitar comparaciones inválidas.

### Cómo se obtiene la información

- **Cuantitativa:** PostHog (eventos + funnels + session replays, tier gratuito).
- **Cualitativa:** session replays + sesiones moderadas de validación (§5).
- **Calidad del lead:** cada respuesta del simulador se adjunta al lead (zero-party data) → admisiones puede segmentar el seguimiento.

---

## 5. Plan de validación

### Protocolo

- **Con quién:** 5–8 estudiantes de 4to/5to bachillerato o diversificado (16–19 años, perfil exacto del usuario objetivo).
- **Formato:** sesión moderada de 15 min, en su teléfono, con la URL de producción. Tarea sin guía: _"Encontraste esto en Instagram. Usalo como lo usarías normalmente."_
- **Qué se observa:**
  1. ¿Entiende qué hacer en < 10 segundos? (claridad del hook)
  2. ¿En qué escenario duda, se aburre o abandona? (drop-off cualitativo)
  3. Al ver su perfil: ¿dice "esto es sobre mí" o "esto es genérico"? (calidad de la personalización)
  4. Pregunta clave: **"¿Le mandarías esto a un amigo que no sabe qué estudiar?"** (proxy de valor real)
  5. ¿Deja su correo sin que se le pida? (fricción del gate)

### Criterios de replanteo (qué hago si los resultados no acompañan)

| Señal                              | Diagnóstico                             | Acción                                                                   |
| ---------------------------------- | --------------------------------------- | ------------------------------------------------------------------------ |
| Finalización < 40%                 | Escenarios largos o confusos            | Recortar a 4 escenarios, simplificar copy                                |
| Finalización buena pero lead < 15% | Valor percibido del reporte es bajo     | Rediseñar la oferta del gate (mostrar preview del reporte)               |
| Perfiles se sienten "genéricos"    | Prompt con poca señal de las decisiones | Iterar prompt: citar decisiones textuales del usuario en el perfil       |
| "No entendí para qué sirve"        | Hook débil                              | Reescribir landing con el beneficio en la primera línea                  |
| Todo falla                         | Hipótesis de formato equivocada         | Pivot documentado a la alternativa #2 (calculadora ROI) con lo aprendido |

**Compromiso de evidencia:** documentar ≥ 1 iteración real derivada de la validación (antes/después + efecto observado). Llegar a la presentación con "lo probé con N estudiantes, esto falló, esto cambié" es la demostración de ownership más fuerte posible.

### Resultados — primera ronda ejecutada (5 de julio de 2026, n=6)

Sesiones informales con 6 personas de 14–20 años (muestra por conveniencia: amistades), cada una completando el flujo en producción desde su teléfono.

**Hallazgos:**

1. **La adaptatividad discrimina de verdad:** los perfiles resultantes fueron distintos entre usuarios — salieron _Analista de Datos_, _Depurador de Problemas_ y _Optimizador de Procesos_, entre otros. La herramienta no le dice lo mismo a todos.
2. **Percepción de acierto: 6 de 6.** Todos los participantes estuvieron de acuerdo con el perfil que recibieron ("esto es sobre mí", el criterio #3 del protocolo).
3. **Valor genuino más allá del acierto:** varios participantes descubrieron algo de sí mismos que no sabían — el resultado no solo confirmó, reveló. Es la señal más fuerte de que el valor inmediato existe.
4. No se observaron bloqueos de uso ni abandonos durante las sesiones.

**Limitaciones honestas de esta ronda:** muestra por conveniencia (amistades → posible sesgo de cortesía), rango etario más amplio que el objetivo (14–20 vs. 16–19), y no mide conversión a lead en frío (llegaron por invitación, no por descubrimiento orgánico). Ninguna señal activó los criterios de replanteo, por lo que no hubo iteración derivada aún.

**Siguiente ronda:** repetir el protocolo con 5–8 estudiantes de 4to/5to bachillerato **desconocidos** (reclutados vía centros educativos o redes), aplicar la pregunta clave («¿se lo mandarías a un amigo?») de forma sistemática y contrastar contra el funnel real de PostHog.

---

## 6. Presentación ejecutiva (10–15 min, audiencia no técnica)

1. **El problema con números (3 min):** deserción regional 21–33% en primer año; "percepción equivocada de la carrera" como causa; cada aspirante mal alineado = adquisición perdida + deserción. → _"El problema no es atraer clics; es atraer al estudiante correcto."_
2. **La decisión (3 min):** matriz de alternativas en una slide; benchmark 40.1% quiz vs 6.6% landing en otra. Por qué IA en runtime (adaptativos: 47.3%).
3. **Demo en vivo (4 min):** el momento emocional. Flujo completo en el teléfono, terminando en el perfil generado + share card.
4. **Cómo sé que funciona (4 min):** funnel con datos reales de las pruebas + criterios de replanteo. Cierre: _"No construí un quiz; construí un sistema medible para convertir indecisión en inscripciones — y estos son los datos que lo prueban o lo refutan."_

### Preguntas probables (preparar respuesta de 30s cada una)

- _¿Por qué no un chatbot?_ → carga cognitiva: el aspirante no sabe qué preguntar; el simulador lo guía.
- _¿Y si la IA recomienda mal?_ → guardrails: lista cerrada de carreras, validación de schema, tono de orientación (no diagnóstico), disclaimer visible.
- _¿Cuánto cuesta operarlo?_ → costo por sesión calculado en `SPECS.md` §8 (dar el número exacto).
- _¿Cómo escala a otras facultades?_ → los escenarios son contenido (JSON); la arquitectura es agnóstica al dominio.
- _¿Privacidad de menores?_ → solo email opcional post-valor, sin datos sensibles, aviso simple de uso de datos.

---

## 7. AI_USAGE.md — estructura comprometida

Formato: tabla `herramienta → actividad → qué se delegó → cómo se validó`, más dos secciones fijas:

- **Decisiones NO delegadas a la IA:** definición del problema, matriz de alternativas, diseño pedagógico de los escenarios, arquitectura del prompt de perfiles, criterios de éxito y de replanteo.
- **Validación del output de IA:** revisión de código (legibilidad, seguridad, sin dependencias innecesarias), test E2E Playwright del flujo crítico, schema validation de las respuestas del LLM, casos adversariales (respuestas trolls/incoherentes), revisión de tono con usuarios reales.

> Esta sección es el examen real del puesto (dirigir/validar código generado por IA es requisito indispensable de la posición): debe demostrar guardrails de producción, no solo uso de herramientas.

---

## 8. Riesgos

| Riesgo                                        | Prob. | Mitigación                                                                                            |
| --------------------------------------------- | ----- | ----------------------------------------------------------------------------------------------------- |
| Scope creep en F2                             | Alta  | Regla de corte (§1); specs congeladas el día 1                                                        |
| Latencia/costo del LLM degrada la experiencia | Media | Streaming del perfil + modelo económico + fallback determinístico (perfil por reglas si la API falla) |
| No conseguir estudiantes para validar         | Media | Reclutar día 1-2 (contactos, conocidos con hijos en diversificado); plan B: 3 sesiones remotas        |
| Perfil IA genérico                            | Media | Prompt inyecta decisiones textuales del usuario; iterar en F4                                         |
| Caída del proveedor LLM el día de la demo     | Baja  | Fallback por reglas + video de respaldo de 60s                                                        |
