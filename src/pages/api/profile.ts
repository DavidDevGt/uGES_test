/*
 * Profile API Endpoint
 * Guardrails (SPECS §5.2, en orden): zod del request → LLM → zod de la salida
 * contra enums cerrados → 1 retry con el error → fallback determinístico.
 * El flujo nunca se rompe: siempre responde un ProfileResponse válido.
 */

import type { APIRoute } from 'astro';
import { OPENAI_API_KEY, OLLAMA_API_KEY, OLLAMA_MODEL, OLLAMA_BASE_URL, GROQ_API_KEY, GROQ_MODEL } from 'astro:env/server';
import { z } from 'zod';
import type { Career, Decision, UserContext, ProfileResponse } from '../../domain/types';
import { ARCHETYPES, DIMENSIONS } from '../../domain/types';
import { ProfileRequestSchema, ProfileResponseSchema } from '../../lib/schemas';
import { createRateLimiter } from '../../lib/rate-limit';
import { extractJson } from '../../lib/validation';
import { formatModalities } from '../../lib/modalities';
import { ProfileGenerator } from '../../application/profile-generator';
import { WeightCalculator } from '../../application/services';
import { JsonFileCareerRepository } from '../../infrastructure/repositories';
import { logger } from '../../infrastructure/logger';

/* Presupuesto de tiempo: las functions de Netlify cortan a los 10s por defecto
 * en el plan gratuito (hasta 26s en planes pagos). Con Ollama Cloud tardando
 * más de lo esperado, subimos el presupuesto; si el despliegue corre en el
 * tier gratuito de Netlify, ajustar netlify.toml (functions.timeout) o bajar
 * estos valores para no exceder el corte de la plataforma. */
const FIRST_ATTEMPT_TIMEOUT_MS = 15_000;
const RETRY_TIMEOUT_MS = 8_000;

const rateLimiter = createRateLimiter(10, 60 * 60 * 1000); // 10 req/h por IP (SPECS §5.2.5)
const careerRepository = new JsonFileCareerRepository();
const weightCalculator = new WeightCalculator();

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' }
  });
}

function buildSystemPrompt(careers: Career[]): string {
  const catalog = careers
    .map(c => `- ${c.id}: ${c.name} (${c.duration}, modalidades: ${formatModalities(c.modalities, '/')})`)
    .join('\n');
  const archetypes = Object.values(ARCHETYPES).join(' | ');

  return [
    'Eres un orientador vocacional honesto, cercano y profesional. Español latinoamericano neutro, tuteo (tú); nunca uses voseo (vos/tenés/podés).',
    'Respondé SOLO un objeto JSON válido con esta forma exacta:',
    '{"archetype": string, "why": string, "primaryCareer": string, "altCareer": string, "realityCheck": string, "yourReality": string | null}',
    `- archetype: exactamente uno de: ${archetypes}`,
    `- primaryCareer y altCareer: exactamente uno de estos ids (distintos entre sí):\n${catalog}`,
    '- why: 2-3 frases que citen al menos 2 decisiones TEXTUALES del usuario y las conecten con la carrera. Nunca inventes una decisión que no tomó.',
    '- realityCheck: 2 frases honestas sobre qué le va a costar y cómo es el primer año. Tono honesto, no desalentador.',
    '- yourReality: si el usuario trabaja, modalidades compatibles y una nota de empleabilidad local; si no trabaja, null.',
    'Prohibido: inventar carreras, prometer salarios exactos, tono de horóscopo, sonar a diagnóstico.'
  ].join('\n');
}

function buildUserPrompt(context: UserContext, decisions: Decision[]): string {
  const weights = weightCalculator.calculate(decisions);
  const vector = DIMENSIONS.map(d => `${d}=${weights[d]}`).join(', ');
  const literal = decisions.map((d, i) => `${i + 1}. "${d.choiceLabel}"`).join('\n');

  return [
    `Contexto: año=${context.year}, trabaja=${context.works}, interés=${context.vibe}.`,
    `Vector de dimensiones: ${vector}.`,
    `Decisiones literales del usuario:\n${literal}`
  ].join('\n');
}

interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

type LlmProvider = 'openai' | 'ollama' | 'groq';

async function callLlm(apiKey: string, messages: ChatMessage[], timeoutMs: number, provider: LlmProvider): Promise<string> {
  if (provider === 'ollama') {
    return callOllamaLlm(apiKey, messages, timeoutMs);
  }
  if (provider === 'groq') {
    return callGroqLlm(apiKey, messages, timeoutMs);
  }
  return callOpenAiLlm(apiKey, messages, timeoutMs);
}

async function callOpenAiLlm(apiKey: string, messages: ChatMessage[], timeoutMs: number): Promise<string> {
  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      messages,
      response_format: { type: 'json_object' },
      max_tokens: 500,
      temperature: 0.7
    }),
    signal: AbortSignal.timeout(timeoutMs)
  });

  if (!response.ok) {
    throw new Error(`OpenAI API responded ${response.status}`);
  }

  const data = await response.json();
  const content = data.choices?.[0]?.message?.content;
  if (typeof content !== 'string' || !content) {
    throw new Error('OpenAI response has no content');
  }
  return content;
}

/* Groq: API compatible con el formato OpenAI chat completions. Fallback
 * secundario cuando Ollama Cloud falla/tarda, antes de caer al determinístico. */
async function callGroqLlm(apiKey: string, messages: ChatMessage[], timeoutMs: number): Promise<string> {
  const model = GROQ_MODEL || 'qwen/qwen3.6-27b';
  const startTime = Date.now();

  logger.info('Groq LLM call starting', { model, timeout: timeoutMs, messageCount: messages.length });

  try {
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model,
        messages,
        response_format: { type: 'json_object' },
        max_tokens: 500,
        temperature: 0.7,
        reasoning_effort: 'none'
      }),
      signal: AbortSignal.timeout(timeoutMs)
    });

    const elapsed = Date.now() - startTime;

    if (!response.ok) {
      const errorText = await response.text().catch(() => 'unknown');
      logger.error('Groq API error', { status: response.status, elapsed, detail: errorText.slice(0, 200) });
      throw new Error(`Groq API responded ${response.status}: ${errorText.slice(0, 200)}`);
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;
    if (typeof content !== 'string' || !content) {
      throw new Error('Groq response has no content');
    }

    logger.info('Groq LLM call succeeded', { elapsed, contentLength: content.length });
    return content;
  } catch (err) {
    const elapsed = Date.now() - startTime;
    const errorMsg = err instanceof Error ? err.message : String(err);
    logger.error('Groq LLM call failed', {
      elapsed,
      error: errorMsg.slice(0, 300),
      isTimeout: errorMsg.includes('timeout') || errorMsg.includes('aborted')
    });
    throw err;
  }
}

async function callOllamaLlm(apiKey: string, messages: ChatMessage[], timeoutMs: number): Promise<string> {
  const baseUrl = OLLAMA_BASE_URL || 'https://api.ollama.ai/api';
  const model = OLLAMA_MODEL || 'gemma4:cloud';
  const url = `${baseUrl}/chat`;
  const startTime = Date.now();

  logger.info('Ollama LLM call starting', {
    url,
    model,
    timeout: timeoutMs,
    messageCount: messages.length
  });

  let response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model,
        messages,
        stream: false,
        format: z.toJSONSchema(ProfileResponseSchema)
      }),
      signal: AbortSignal.timeout(timeoutMs)
    });

    const elapsed = Date.now() - startTime;
    logger.info('Ollama response received', {
      status: response.status,
      elapsed,
      contentType: response.headers.get('content-type')
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => 'unknown');
      throw new Error(`Ollama API responded ${response.status}: ${errorText.slice(0, 200)}`);
    }

    const data = await response.json();
    const content = data.message?.content;

    if (typeof content !== 'string' || !content) {
      logger.warn('Ollama response malformed', {
        hasMessage: !!data.message,
        contentType: typeof content,
        contentLength: content?.length ?? 0
      });
      throw new Error(`Ollama response has no content: ${JSON.stringify(data).slice(0, 200)}`);
    }

    logger.info('Ollama LLM call succeeded', {
      elapsed: Date.now() - startTime,
      contentLength: content.length
    });

    return content;
  } catch (err) {
    const elapsed = Date.now() - startTime;
    const errorMsg = err instanceof Error ? err.message : String(err);

    logger.error('Ollama LLM call failed', {
      elapsed,
      error: errorMsg.slice(0, 300),
      isTimeout: errorMsg.includes('timeout') || errorMsg.includes('aborted')
    });

    throw err;
  }
}

/* Salida del LLM → zod contra el schema cerrado; falla → 1 retry con el error en el prompt (SPECS §5.2.2) */
async function generateWithLlm(
  apiKey: string,
  context: UserContext,
  decisions: Decision[],
  careers: Career[],
  provider: LlmProvider
): Promise<ProfileResponse> {
  const messages: ChatMessage[] = [
    { role: 'system', content: buildSystemPrompt(careers) },
    { role: 'user', content: buildUserPrompt(context, decisions) }
  ];

  let raw: string;
  try {
    logger.info('LLM: first attempt starting', { provider, timeout: FIRST_ATTEMPT_TIMEOUT_MS });
    raw = await callLlm(apiKey, messages, FIRST_ATTEMPT_TIMEOUT_MS, provider);
    logger.info('LLM: first attempt succeeded', { rawLength: raw.length });
  } catch (err) {
    logger.error('LLM: first attempt failed', {
      error: err instanceof Error ? err.message.slice(0, 200) : String(err).slice(0, 200)
    });
    throw err;
  }

  let result = ProfileResponseSchema.safeParse(extractJson(raw));
  if (result.success) {
    logger.info('LLM: schema validation passed on first attempt');
    return result.data;
  }

  logger.warn('LLM: schema validation failed, retrying', {
    issueCount: result.error.issues.length,
    issues: formatIssues(result.error).slice(0, 300)
  });

  const retryMessages: ChatMessage[] = [
    ...messages,
    { role: 'assistant', content: raw },
    {
      role: 'user',
      content: `Tu respuesta no cumplió el schema: ${formatIssues(result.error)}. Respondé SOLO el JSON corregido.`
    }
  ];

  let rawRetry: string;
  try {
    logger.info('LLM: retry attempt starting', { provider, timeout: RETRY_TIMEOUT_MS });
    rawRetry = await callLlm(apiKey, retryMessages, RETRY_TIMEOUT_MS, provider);
    logger.info('LLM: retry attempt succeeded', { rawLength: rawRetry.length });
  } catch (err) {
    logger.error('LLM: retry attempt failed', {
      error: err instanceof Error ? err.message.slice(0, 200) : String(err).slice(0, 200)
    });
    throw err;
  }

  result = ProfileResponseSchema.safeParse(extractJson(rawRetry));
  if (result.success) {
    logger.info('LLM: schema validation passed on retry');
    return result.data;
  }

  logger.error('LLM: schema validation failed on retry too', {
    issueCount: result.error.issues.length,
    issues: formatIssues(result.error).slice(0, 300)
  });
  throw new Error('LLM output failed schema validation after retry');
}

function formatIssues(error: z.ZodError): string {
  return error.issues.map(i => `${i.path.join('.')}: ${i.message}`).join('; ');
}

function getClientKey(request: Request, clientAddress: () => string): string {
  try {
    return clientAddress();
  } catch {
    return request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
  }
}

export const POST: APIRoute = async ({ request, clientAddress }) => {
  const clientKey = getClientKey(request, () => clientAddress);

  if (!rateLimiter.check(clientKey)) {
    logger.warn('Rate limit exceeded', { client: clientKey });
    return json({ error: 'Rate limit exceeded' }, 429);
  }

  const body = await request.json().catch(() => null);
  if (!body) {
    return json({ error: 'Invalid JSON body' }, 400);
  }

  const parsed = ProfileRequestSchema.safeParse(body);
  if (!parsed.success) {
    logger.warn('Profile request validation failed', { issues: parsed.error.issues.length });
    return json({ error: 'Invalid request' }, 400);
  }

  const { context, decisions } = parsed.data;
  const careers = await careerRepository.getAll();

  // Cadena de proveedores: Ollama (o OpenAI si no hay Ollama) primero,
  // Groq como fallback secundario si el primero falla, y solo si ambos
  // fallan se usa el perfil determinístico.
  const hasOllamaKey = !!OLLAMA_API_KEY;
  const hasOpenAIKey = !!OPENAI_API_KEY;
  const hasGroqKey = !!GROQ_API_KEY;

  const providers: { name: LlmProvider; apiKey: string }[] = [];
  if (hasOllamaKey) providers.push({ name: 'ollama', apiKey: OLLAMA_API_KEY as string });
  else if (hasOpenAIKey) providers.push({ name: 'openai', apiKey: OPENAI_API_KEY as string });
  if (hasGroqKey) providers.push({ name: 'groq', apiKey: GROQ_API_KEY as string });

  if (providers.length === 0) {
    // Modo sin LLM es una configuración válida (demo/CI): fallback directo, sin error
    logger.info('No LLM API key configured, using deterministic profile');
    return json({ profile: ProfileGenerator.generate(context, decisions, careers), source: 'fallback' });
  }

  const startTime = Date.now();

  for (const { name: provider, apiKey } of providers) {
    try {
      logger.info('Profile generation attempt starting', {
        provider,
        decisionCount: decisions.length,
        context: { year: context.year, works: context.works, vibe: context.vibe }
      });

      const profile = await generateWithLlm(apiKey, context, decisions, careers, provider);
      const elapsed = Date.now() - startTime;

      logger.info('Profile generated via LLM', { decisionCount: decisions.length, provider, elapsed, archetype: profile.archetype });
      return json({ profile, source: 'llm' });
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      logger.error('Provider failed, trying next in chain', {
        provider,
        elapsed: Date.now() - startTime,
        error: errorMsg.slice(0, 300),
        isTimeout: errorMsg.includes('timeout') || errorMsg.includes('aborted')
      });
    }
  }

  logger.error('All LLM providers failed, using deterministic fallback', {
    elapsed: Date.now() - startTime,
    providersTried: providers.map(p => p.name),
    decisionCount: decisions.length
  });

  const profile = ProfileGenerator.generate(context, decisions, careers);
  logger.info('Deterministic fallback generated', { archetype: profile.archetype, elapsed: Date.now() - startTime });
  return json({ profile, source: 'fallback' });
};
