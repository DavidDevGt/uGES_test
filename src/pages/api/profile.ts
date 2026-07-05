/*
 * Profile API Endpoint
 * Guardrails (SPECS §5.2, en orden): zod del request → LLM → zod de la salida
 * contra enums cerrados → 1 retry con el error → fallback determinístico.
 * El flujo nunca se rompe: siempre responde un ProfileResponse válido.
 */

import type { APIRoute } from 'astro';
import { OPENAI_API_KEY, OLLAMA_API_KEY, OLLAMA_MODEL, OLLAMA_BASE_URL } from 'astro:env/server';
import { z } from 'zod';
import type { Career, Decision, UserContext, ProfileResponse } from '../../domain/types';
import { ARCHETYPES, DIMENSIONS } from '../../domain/types';
import { ProfileRequestSchema, ProfileResponseSchema } from '../../lib/schemas';
import { createRateLimiter } from '../../lib/rate-limit';
import { extractJson } from '../../lib/validation';
import { ProfileGenerator } from '../../application/profile-generator';
import { WeightCalculator } from '../../application/services';
import { JsonFileCareerRepository } from '../../infrastructure/repositories';
import { logger } from '../../infrastructure/logger';

/* Presupuesto de tiempo: las functions de Netlify cortan a los 10s por defecto.
 * 1er intento 7s + retry 4s deja margen para responder el fallback a tiempo. */
const FIRST_ATTEMPT_TIMEOUT_MS = 7_000;
const RETRY_TIMEOUT_MS = 4_000;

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
    .map(c => `- ${c.id}: ${c.name} (${c.duration}, modalidades: ${c.modalities.join('/')})`)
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

async function callLlm(apiKey: string, messages: ChatMessage[], timeoutMs: number, provider: 'openai' | 'ollama'): Promise<string> {
  if (provider === 'ollama') {
    return callOllamaLlm(apiKey, messages, timeoutMs);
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

async function callOllamaLlm(apiKey: string, messages: ChatMessage[], timeoutMs: number): Promise<string> {
  const baseUrl = OLLAMA_BASE_URL || 'https://api.ollama.ai/api';
  const model = OLLAMA_MODEL || 'gemma4:cloud';

  const response = await fetch(`${baseUrl}/chat`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model,
      messages,
      stream: false,
      // Structured outputs: el schema zod convertido restringe la forma Y los
      // enums (arquetipos/carreras) en el decoder — no solo "algún JSON"
      format: z.toJSONSchema(ProfileResponseSchema)
    }),
    signal: AbortSignal.timeout(timeoutMs)
  });

  if (!response.ok) {
    throw new Error(`Ollama API responded ${response.status}`);
  }

  const data = await response.json();
  const content = data.message?.content;
  if (typeof content !== 'string' || !content) {
    throw new Error('Ollama response has no content');
  }
  return content;
}

/* Salida del LLM → zod contra el schema cerrado; falla → 1 retry con el error en el prompt (SPECS §5.2.2) */
async function generateWithLlm(
  apiKey: string,
  context: UserContext,
  decisions: Decision[],
  careers: Career[],
  provider: 'openai' | 'ollama'
): Promise<ProfileResponse> {
  const messages: ChatMessage[] = [
    { role: 'system', content: buildSystemPrompt(careers) },
    { role: 'user', content: buildUserPrompt(context, decisions) }
  ];

  const raw = await callLlm(apiKey, messages, FIRST_ATTEMPT_TIMEOUT_MS, provider);
  let result = ProfileResponseSchema.safeParse(extractJson(raw));
  if (result.success) return result.data;

  logger.warn('LLM output failed schema, retrying', { issues: result.error.issues.length });
  const retryMessages: ChatMessage[] = [
    ...messages,
    { role: 'assistant', content: raw },
    {
      role: 'user',
      content: `Tu respuesta no cumplió el schema: ${formatIssues(result.error)}. Respondé SOLO el JSON corregido.`
    }
  ];

  const rawRetry = await callLlm(apiKey, retryMessages, RETRY_TIMEOUT_MS, provider);
  result = ProfileResponseSchema.safeParse(extractJson(rawRetry));
  if (result.success) return result.data;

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

  // Detectar qué proveedor usar: Ollama primero, luego OpenAI
  const hasOllamaKey = !!OLLAMA_API_KEY;
  const hasOpenAIKey = !!OPENAI_API_KEY;

  if (!hasOllamaKey && !hasOpenAIKey) {
    // Modo sin LLM es una configuración válida (demo/CI): fallback directo, sin error
    logger.info('No LLM API key configured, using deterministic profile');
    return json({ profile: ProfileGenerator.generate(context, decisions, careers), source: 'fallback' });
  }

  try {
    const provider = hasOllamaKey ? 'ollama' : 'openai';
    const apiKey = hasOllamaKey ? (OLLAMA_API_KEY as string) : (OPENAI_API_KEY as string);
    const profile = await generateWithLlm(apiKey, context, decisions, careers, provider);
    logger.info('Profile generated via LLM', { decisionCount: decisions.length, provider });
    return json({ profile, source: 'llm' });
  } catch (err) {
    logger.error('LLM generation failed, using deterministic fallback', err);
    const profile = ProfileGenerator.generate(context, decisions, careers);
    return json({ profile, source: 'fallback' });
  }
};
