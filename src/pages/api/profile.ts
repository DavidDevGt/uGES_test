/*
 * Profile API Endpoint
 * Guardrails (SPECS §5.2, en orden): zod del request → LLM → zod de la salida
 * contra enums cerrados → 1 retry con el error → fallback determinístico.
 * El flujo nunca se rompe: siempre responde un ProfileResponse válido.
 */

import type { APIRoute } from 'astro';
import { OPENAI_API_KEY, OLLAMA_API_KEY, GROQ_API_KEY } from 'astro:env/server';
import { z } from 'zod';
import type { Career, Decision, UserContext, ProfileResponse } from '../../domain/types';
import { ARCHETYPES, DIMENSIONS } from '../../domain/types';
import { ProfileRequestSchema, ProfileResponseSchema } from '../../lib/schemas';
import { createRateLimiter } from '../../lib/rate-limit';
import { extractJson } from '../../lib/validation';
import { formatModalities } from '../../lib/modalities';
import { callLlm, type ChatMessage, type LlmProvider } from '../../lib/llm-providers';
import { ProfileGenerator } from '../../application/profile-generator';
import { WeightCalculator } from '../../application/services';
import { JsonFileCareerRepository } from '../../infrastructure/repositories';
import { logger } from '../../infrastructure/logger';

/* Presupuesto de tiempo alineado al corte de Netlify (10s en el plan gratuito).
 * REQUEST_DEADLINE_MS acota TODA la cadena de proveedores + retries; cada intento
 * usa min(timeout configurado, presupuesto restante) para que siempre quede
 * margen y el fallback determinístico responda antes de que la plataforma corte.
 * Si se despliega en un plan con más tiempo, subir estos valores y functions.timeout
 * en netlify.toml de forma coherente. */
const REQUEST_DEADLINE_MS = 9_000;
const FIRST_ATTEMPT_TIMEOUT_MS = 7_000;
const RETRY_TIMEOUT_MS = 2_000;
const MIN_ATTEMPT_MS = 500;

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

function formatIssues(error: z.ZodError): string {
  return error.issues.map(i => `${i.path.join('.')}: ${i.message}`).join('; ');
}

/* Timeout efectivo: nunca más que el presupuesto restante hasta el deadline global */
function timeoutFor(configuredMs: number, deadline: number): number {
  return Math.min(configuredMs, deadline - Date.now());
}

/* Un intento contra el LLM con logging homogéneo; respeta el presupuesto restante */
async function attempt(
  apiKey: string,
  messages: ChatMessage[],
  configuredMs: number,
  deadline: number,
  provider: LlmProvider,
  label: string
): Promise<string> {
  const timeout = timeoutFor(configuredMs, deadline);
  if (timeout < MIN_ATTEMPT_MS) throw new Error('Time budget exhausted before LLM call');

  try {
    logger.info(`LLM: ${label} attempt starting`, { provider, timeout });
    const raw = await callLlm(apiKey, messages, timeout, provider);
    logger.info(`LLM: ${label} attempt succeeded`, { rawLength: raw.length });
    return raw;
  } catch (err) {
    logger.error(`LLM: ${label} attempt failed`, {
      error: err instanceof Error ? err.message.slice(0, 200) : String(err).slice(0, 200)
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
  provider: LlmProvider,
  deadline: number
): Promise<ProfileResponse> {
  const messages: ChatMessage[] = [
    { role: 'system', content: buildSystemPrompt(careers) },
    { role: 'user', content: buildUserPrompt(context, decisions) }
  ];

  const first = await attempt(apiKey, messages, FIRST_ATTEMPT_TIMEOUT_MS, deadline, provider, 'first');
  const firstParsed = ProfileResponseSchema.safeParse(extractJson(first));
  if (firstParsed.success) return firstParsed.data;

  logger.warn('LLM: schema validation failed, retrying', {
    issueCount: firstParsed.error.issues.length,
    issues: formatIssues(firstParsed.error).slice(0, 300)
  });

  const retryMessages: ChatMessage[] = [
    ...messages,
    { role: 'assistant', content: first },
    { role: 'user', content: `Tu respuesta no cumplió el schema: ${formatIssues(firstParsed.error)}. Respondé SOLO el JSON corregido.` }
  ];

  const retry = await attempt(apiKey, retryMessages, RETRY_TIMEOUT_MS, deadline, provider, 'retry');
  const retryParsed = ProfileResponseSchema.safeParse(extractJson(retry));
  if (retryParsed.success) return retryParsed.data;

  logger.error('LLM: schema validation failed on retry too', {
    issueCount: retryParsed.error.issues.length,
    issues: formatIssues(retryParsed.error).slice(0, 300)
  });
  throw new Error('LLM output failed schema validation after retry');
}

/* Cadena de proveedores: Ollama (u OpenAI) primero, Groq como fallback secundario.
 * Solo si TODOS fallan se recurre al perfil determinístico. */
function resolveProviders(): { name: LlmProvider; apiKey: string }[] {
  const providers: { name: LlmProvider; apiKey: string }[] = [];
  if (OLLAMA_API_KEY) providers.push({ name: 'ollama', apiKey: OLLAMA_API_KEY });
  else if (OPENAI_API_KEY) providers.push({ name: 'openai', apiKey: OPENAI_API_KEY });
  if (GROQ_API_KEY) providers.push({ name: 'groq', apiKey: GROQ_API_KEY });
  return providers;
}

async function runProviderChain(
  providers: { name: LlmProvider; apiKey: string }[],
  context: UserContext,
  decisions: Decision[],
  careers: Career[]
): Promise<ProfileResponse | null> {
  const startTime = Date.now();
  const deadline = startTime + REQUEST_DEADLINE_MS;

  for (const { name: provider, apiKey } of providers) {
    try {
      logger.info('Profile generation attempt starting', {
        provider,
        decisionCount: decisions.length,
        context: { year: context.year, works: context.works, vibe: context.vibe }
      });
      const profile = await generateWithLlm(apiKey, context, decisions, careers, provider, deadline);
      logger.info('Profile generated via LLM', {
        decisionCount: decisions.length,
        provider,
        elapsed: Date.now() - startTime,
        archetype: profile.archetype
      });
      return profile;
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

  return null;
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
  if (!body) return json({ error: 'Invalid JSON body' }, 400);

  const parsed = ProfileRequestSchema.safeParse(body);
  if (!parsed.success) {
    logger.warn('Profile request validation failed', { issues: parsed.error.issues.length });
    return json({ error: 'Invalid request' }, 400);
  }

  const { context, decisions } = parsed.data;
  const careers = await careerRepository.getAll();
  const providers = resolveProviders();

  if (providers.length === 0) {
    // Modo sin LLM es una configuración válida (demo/CI): fallback directo, sin error
    logger.info('No LLM API key configured, using deterministic profile');
    return json({ profile: ProfileGenerator.generate(context, decisions, careers), source: 'fallback' });
  }

  const profile = await runProviderChain(providers, context, decisions, careers);
  if (profile) return json({ profile, source: 'llm' });

  logger.error('All LLM providers failed, using deterministic fallback', {
    providersTried: providers.map(p => p.name),
    decisionCount: decisions.length
  });
  const fallback = ProfileGenerator.generate(context, decisions, careers);
  logger.info('Deterministic fallback generated', { archetype: fallback.archetype });
  return json({ profile: fallback, source: 'fallback' });
};
