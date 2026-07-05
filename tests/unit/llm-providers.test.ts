/*
 * Unit Tests - LLM providers
 * Verifica el ruteo por proveedor, la forma del request (contratos OpenAI/Groq
 * vs. Ollama) y el manejo de errores (HTTP no-ok y contenido vacío).
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { callLlm, type ChatMessage } from '../../src/lib/llm-providers';

const messages: ChatMessage[] = [
  { role: 'system', content: 'system prompt' },
  { role: 'user', content: 'user prompt' }
];

function chatCompletionResponse(content: string) {
  return {
    ok: true,
    status: 200,
    headers: { get: () => 'application/json' },
    json: async () => ({ choices: [{ message: { content } }] }),
    text: async () => ''
  };
}

function ollamaResponse(content: string) {
  return {
    ok: true,
    status: 200,
    headers: { get: () => 'application/json' },
    json: async () => ({ message: { content } }),
    text: async () => ''
  };
}

function errorResponse(status: number, body = 'boom') {
  return {
    ok: false,
    status,
    headers: { get: () => 'text/plain' },
    json: async () => ({}),
    text: async () => body
  };
}

let fetchMock: ReturnType<typeof vi.fn>;

function lastRequest(): { url: string; body: Record<string, unknown>; headers: Record<string, string> } {
  const [url, init] = fetchMock.mock.calls[fetchMock.mock.calls.length - 1];
  return { url, body: JSON.parse(init.body), headers: init.headers };
}

describe('callLlm', () => {
  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('routes to OpenAI with the chat-completions contract', async () => {
    fetchMock.mockResolvedValue(chatCompletionResponse('hola-openai'));

    const result = await callLlm('sk-key', messages, 5000, 'openai');

    expect(result).toBe('hola-openai');
    const req = lastRequest();
    expect(req.url).toBe('https://api.openai.com/v1/chat/completions');
    expect(req.body.model).toBe('gpt-4o-mini');
    expect(req.body.response_format).toEqual({ type: 'json_object' });
    expect(req.headers.Authorization).toBe('Bearer sk-key');
  });

  it('routes to Groq with reasoning_effort and the default model', async () => {
    fetchMock.mockResolvedValue(chatCompletionResponse('hola-groq'));

    const result = await callLlm('gsk-key', messages, 5000, 'groq');

    expect(result).toBe('hola-groq');
    const req = lastRequest();
    expect(req.url).toBe('https://api.groq.com/openai/v1/chat/completions');
    expect(req.body.reasoning_effort).toBe('none');
    expect(req.body.model).toBe('qwen/qwen3.6-27b');
  });

  it('routes to Ollama with its own /chat contract and JSON schema format', async () => {
    fetchMock.mockResolvedValue(ollamaResponse('hola-ollama'));

    const result = await callLlm('oll-key', messages, 5000, 'ollama');

    expect(result).toBe('hola-ollama');
    const req = lastRequest();
    expect(req.url).toBe('https://api.ollama.ai/api/chat');
    expect(req.body.stream).toBe(false);
    expect(req.body.format).toBeTypeOf('object'); // JSON Schema forzado
  });

  it('throws when the provider responds non-ok', async () => {
    fetchMock.mockResolvedValue(errorResponse(500, 'server error'));
    await expect(callLlm('sk-key', messages, 5000, 'openai')).rejects.toThrow(/openai API responded 500/);
  });

  it('throws when the response has no content', async () => {
    fetchMock.mockResolvedValue(chatCompletionResponse(''));
    await expect(callLlm('sk-key', messages, 5000, 'openai')).rejects.toThrow(/no content/);
  });

  it('throws when an Ollama response is malformed', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      headers: { get: () => 'application/json' },
      json: async () => ({ notMessage: true }),
      text: async () => ''
    });
    await expect(callLlm('oll-key', messages, 5000, 'ollama')).rejects.toThrow(/no content/);
  });
});
