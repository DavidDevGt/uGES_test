/*
 * Unit Tests - Validation Library
 * Implements: Test-First, Boundary Testing, Edge Cases
 */

import { describe, it, expect } from 'vitest';
import { validateEmailFormat, sanitizeEmail, validateAndSanitizeEmail, validateUserContext, extractJson } from '../../src/lib/validation';

describe('validateEmailFormat', () => {
  it('returns true for valid emails', () => {
    expect(validateEmailFormat('test@example.com')).toBe(true);
    expect(validateEmailFormat('user.name+tag@domain.co')).toBe(true);
  });

  it('returns false for invalid emails', () => {
    expect(validateEmailFormat('')).toBe(false);
    expect(validateEmailFormat('not-an-email')).toBe(false);
    expect(validateEmailFormat('@domain.com')).toBe(false);
    expect(validateEmailFormat('user@')).toBe(false);
  });

  it('returns false for emails exceeding max length', () => {
    const longEmail = 'a'.repeat(250) + '@example.com';
    expect(validateEmailFormat(longEmail)).toBe(false);
  });
});

describe('sanitizeEmail', () => {
  it('trims and lowercases email', () => {
    expect(sanitizeEmail('  TEST@EXAMPLE.COM  ')).toBe('test@example.com');
  });
});

describe('validateAndSanitizeEmail', () => {
  it('returns valid=true for valid emails', () => {
    const result = validateAndSanitizeEmail('TEST@EXAMPLE.COM');
    expect(result.valid).toBe(true);
    expect(result.sanitized).toBe('test@example.com');
  });

  it('returns error for empty input', () => {
    const result = validateAndSanitizeEmail('');
    expect(result.valid).toBe(false);
    expect(result.error).toBe('Email required');
  });

  it('returns error for non-string input', () => {
    const result = validateAndSanitizeEmail(123 as unknown as string);
    expect(result.valid).toBe(false);
    expect(result.error).toBe('Email must be string');
  });

  it('returns error for emails over the max length', () => {
    const result = validateAndSanitizeEmail('a'.repeat(250) + '@example.com');
    expect(result.valid).toBe(false);
    expect(result.error).toBe('Email too long');
  });

  it('returns error for malformed emails after sanitizing', () => {
    const result = validateAndSanitizeEmail('  no-arroba  ');
    expect(result.valid).toBe(false);
    expect(result.error).toBe('Invalid email format');
  });
});

describe('extractJson', () => {
  it('parses raw JSON directly', () => {
    expect(extractJson('{"a":1}')).toEqual({ a: 1 });
  });

  it('extracts JSON wrapped in markdown fences (gemma vía Ollama)', () => {
    const fenced = '```json\n{"archetype":"Analista de Datos","why":"..."}\n```';
    expect(extractJson(fenced)).toEqual({ archetype: 'Analista de Datos', why: '...' });
  });

  it('extracts JSON surrounded by extra prose', () => {
    expect(extractJson('Claro, aquí está:\n{"a":1}\nEspero que sirva.')).toEqual({ a: 1 });
  });

  it('returns null for content without a JSON object', () => {
    expect(extractJson('no hay json aquí')).toBeNull();
    expect(extractJson('```json\n{rotísimo\n```')).toBeNull();
  });
});

describe('validateUserContext', () => {
  it('returns valid for correct context', () => {
    const result = validateUserContext({ year: 'estudiando', works: 'si', vibe: 'construir' });
    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it('returns errors for invalid context', () => {
    const result = validateUserContext({ year: 'invalid', works: 'maybe', vibe: 'fun' });
    expect(result.valid).toBe(false);
    expect(result.errors).toHaveLength(3);
  });
});
