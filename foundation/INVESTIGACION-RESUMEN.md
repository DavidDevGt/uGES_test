# Investigación y fundamentación — Resumen ejecutivo

> **Entregable:** Documento de investigación y fundamentación (1–2 páginas).
> Versión extendida, con el detalle completo de fuentes y análisis: [`IDEA.md`](IDEA.md).
> Proyecto: **Tu Primer Día como Ingenier@** — https://primer-dia-ing.netlify.app/

## 1. Perfil del usuario objetivo

**El aspirante indeciso guatemalteco:** 16–19 años, cursando 4to/5to bachillerato o diversificado (o recién graduado), en su primer acercamiento con la universidad.

- **Qué le interesa:** experiencias reales sobre discursos institucionales; descubre por TikTok/Instagram/Google, desde el teléfono.
- **Qué dudas tiene:** "¿esta carrera es realmente para mí?" — no sabe qué _hace_ un ingeniero en el día a día, elige por percepción.
- **Qué lo motiva:** sentirse capaz; ver un futuro laboral concreto y alcanzable.
- **Qué le genera incertidumbre:** la viabilidad económica y de horario — el factor socioeconómico es el que más pesa en la decisión (34%, Coronado Murga 2025), y la propia oferta local de modalidades vespertinas, virtuales y flexibles confirma que estudiar trabajando es la norma, no la excepción.

## 2. Hallazgos de la investigación

| Hallazgo                                         | Evidencia                                                                                                                                                                                         |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| La decisión de carrera es socioeconómica primero | Factores socioeconómicos pesan 34% — más que los académicos (23%) — en estudiantes de primer ingreso de universidad privada guatemalteca (Coronado Murga 2025, n=180)                             |
| Elegir mal cuesta caro a ambos lados             | Deserción de primer año en la región: 21–33% (Behr 2020); el 51.2% de los desertores reporta haber elegido la profesión equivocada (Quincho Apumayta et al. 2024, revisión sistemática 2020–2024) |
| El aspirante está genuinamente indeciso          | Solo 35% de la Gen Z inicia con una institución en mente; 85% cruza varias fuentes; 90% usa más de una plataforma (State of College Search 2025)                                                  |
| Lo interactivo convierte; lo estático no         | Quiz interactivo: 40.1% inicio→lead (Interact, 80M+ leads) vs. 6.6% de una landing mediana (Unbounce, 41,000 páginas); adaptativos con IA: 47.3% (ScoreApp, 22,000 funnels)                       |

**Puntos de dolor:** no saber qué hace un ingeniero realmente · miedo a equivocarse de carrera · duda de si podrá pagarla/compaginarla con trabajo · desconfianza del marketing pulido.

## 3. Hipótesis de valor (verificable)

> **Si** un aspirante indeciso _experimenta_ problemas reales de ingeniería mediante micro-escenarios de decisión y recibe un **perfil personalizado generado por IA** que cita _sus decisiones específicas_ y las conecta con una carrera y modalidad concreta, **entonces** ≥ 55% de quienes inicien completarán el flujo y ≥ 25% de quienes completen dejarán su contacto, **porque** la personalización genuina resuelve sus dos inquietudes reales (percepción equivocada + viabilidad económica) mejor que cualquier contenido estático.

Cada umbral tiene benchmark de industria detrás y la herramienta ya instrumenta su propia medición (funnel en PostHog — ver `PLAN.md` §4).

## 4. Alternativas consideradas

| Alternativa                               | Por qué se descartó                                                        |
| ----------------------------------------- | -------------------------------------------------------------------------- |
| Test vocacional clásico                   | Un formulario disfrazado (lo que el brief excluye); resultados enlatados   |
| Calculadora de ROI/salarios               | Ataca lo económico e ignora lo vocacional; fría, no compartible            |
| Chatbot de admisiones                     | Exige saber qué preguntar — el indeciso no lo sabe; categoría saturada     |
| Tour virtual / juego 3D                   | Producción cara para 6–10h; no personaliza ni captura señal de decisión    |
| **Simulador adaptativo de escenarios** ✅ | **Elegida** — única que cubre lo vocacional _y_ lo socioeconómico a la vez |

## 5. Justificación de la solución elegida

1. **Evidencia de conversión:** el formato quiz-interactivo es la clase con mejor conversión documentada (40.1%), y los adaptativos con IA la superan (47.3%) — justifica IA en runtime, no solo en desarrollo.
2. **Cubre ambos dolores:** vivir la carrera (5 escenarios reales de las ingenierías de Universidad Galileo) + capa socioeconómica (modalidades nocturna/sabatina/virtual si el usuario trabaja).
3. **Doble valor de negocio:** captación (cada lead llega con sus 5 decisiones adjuntas — admisiones sabe qué ofrecerle) y retención (expectativas alineadas antes de inscribirse = menor deserción de primer año).
4. **Validación temprana (5 jul 2026, n=6, 14–20 años):** perfiles diferenciados entre usuarios (Analista de Datos, Depurador de Problemas, Optimizador de Procesos), acuerdo 6/6 con el resultado, y varios descubrieron algo de sí mismos que no sabían. Detalle y limitaciones en `PLAN.md` §5.

**Criterios de decisión usados:** evidencia de conversión por formato > cobertura de los dos dolores identificados > costo/latencia de operación > viabilidad en 6–10 horas. No preferencia personal: la matriz completa con fuentes está en [`IDEA.md`](IDEA.md) §4.
