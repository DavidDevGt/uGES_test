/*
 * LLM Providers - Infrastructure
 * Adaptadores de los proveedores soportados (OpenAI, Groq, Ollama Cloud)
 * detrás de una única función callLlm. OpenAI y Groq comparten el contrato
 * chat-completions; Ollama usa su propio formato con JSON Schema forzado.
 */

import { z } from 'zod';
import { OLLAMA_MODEL, OLLAMA_BASE_URL, GROQ_MODEL } from 'astro:env/server';
import { ProfileResponseSchema } from './schemas';
import { logger } from '../infrastructure/logger';

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export type LlmProvider = 'openai' | 'ollama' | 'groq';

function isTimeoutMessage(msg: string): boolean {
  return msg.includes('timeout') || msg.includes('aborted');
}

function requireContent(content: unknown): string {
  if (typeof content !== 'string' || !content) {
    throw new Error('LLM response has no content');
  }
  return content;
}

async function readErrorDetail(response: Response): Promise<string> {
  const text = await response.text().catch(() => 'unknown');
  return text.slice(0, 200);
}

function logFailure(provider: LlmProvider, startTime: number, err: unknown): void {
  const errorMsg = err instanceof Error ? err.message : String(err);
  logger.error('LLM call failed', {
    provider,
    elapsed: Date.now() - startTime,
    error: errorMsg.slice(0, 300),
    isTimeout: isTimeoutMessage(errorMsg)
  });
}

interface ChatCompletionsOptions {
  provider: LlmProvider;
  url: string;
  apiKey: string;
  model: string;
  messages: ChatMessage[];
  timeoutMs: number;
  extraBody?: Record<string, unknown>;
}

/* OpenAI y Groq: mismo contrato /chat/completions con response_format json_object */
async function callChatCompletions(opts: ChatCompletionsOptions): Promise<string> {
  const { provider, url, apiKey, model, messages, timeoutMs, extraBody } = opts;
  const startTime = Date.now();

  logger.info('LLM call starting', { provider, model, timeout: timeoutMs, messageCount: messages.length });

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        messages,
        response_format: { type: 'json_object' },
        max_tokens: 500,
        temperature: 0.7,
        ...extraBody
      }),
      signal: AbortSignal.timeout(timeoutMs)
    });

    const elapsed = Date.now() - startTime;
    if (!response.ok) {
      const detail = await readErrorDetail(response);
      logger.error('LLM API error', { provider, status: response.status, elapsed, detail });
      throw new Error(`${provider} API responded ${response.status}: ${detail}`);
    }

    const data = await response.json();
    const content = requireContent(data.choices?.[0]?.message?.content);
    logger.info('LLM call succeeded', { provider, elapsed, contentLength: content.length });
    return content;
  } catch (err) {
    logFailure(provider, startTime, err);
    throw err;
  }
}

function callOpenAiLlm(apiKey: string, messages: ChatMessage[], timeoutMs: number): Promise<string> {
  return callChatCompletions({
    provider: 'openai',
    url: 'https://api.openai.com/v1/chat/completions',
    apiKey,
    model: 'gpt-4o-mini',
    messages,
    timeoutMs
  });
}

function callGroqLlm(apiKey: string, messages: ChatMessage[], timeoutMs: number): Promise<string> {
  return callChatCompletions({
    provider: 'groq',
    url: 'https://api.groq.com/openai/v1/chat/completions',
    apiKey,
    model: GROQ_MODEL || 'qwen/qwen3.6-27b',
    messages,
    timeoutMs,
    extraBody: { reasoning_effort: 'none' }
  });
}

/* Ollama Cloud: contrato propio /chat con format = JSON Schema (guardrail extra) */
async function callOllamaLlm(apiKey: string, messages: ChatMessage[], timeoutMs: number): Promise<string> {
  const baseUrl = OLLAMA_BASE_URL || 'https://api.ollama.ai/api';
  const model = OLLAMA_MODEL || 'gemma4:cloud';
  const url = `${baseUrl}/chat`;
  const startTime = Date.now();

  logger.info('Ollama LLM call starting', { url, model, timeout: timeoutMs, messageCount: messages.length });

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, messages, stream: false, format: z.toJSONSchema(ProfileResponseSchema) }),
      signal: AbortSignal.timeout(timeoutMs)
    });

    const elapsed = Date.now() - startTime;
    if (!response.ok) {
      const detail = await readErrorDetail(response);
      logger.error('Ollama API error', { status: response.status, elapsed, detail });
      throw new Error(`Ollama API responded ${response.status}: ${detail}`);
    }

    const data = await response.json();
    const content = requireContent(data.message?.content);
    logger.info('Ollama LLM call succeeded', { elapsed, contentLength: content.length });
    return content;
  } catch (err) {
    logFailure('ollama', startTime, err);
    throw err;
  }
}

export function callLlm(apiKey: string, messages: ChatMessage[], timeoutMs: number, provider: LlmProvider): Promise<string> {
  if (provider === 'ollama') return callOllamaLlm(apiKey, messages, timeoutMs);
  if (provider === 'groq') return callGroqLlm(apiKey, messages, timeoutMs);
  return callOpenAiLlm(apiKey, messages, timeoutMs);
}
