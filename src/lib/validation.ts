/*
 * Validation Library - Pure Functions
 * Reusa los enums de dominio: una sola fuente de verdad para valores válidos.
 */

import { ACADEMIC_YEARS, WORKING_STATUSES, VIBES } from '../domain/types';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_EMAIL_LENGTH = 254;

export function validateEmailFormat(email: string): boolean {
  if (!email || typeof email !== 'string') return false;
  if (email.length > MAX_EMAIL_LENGTH) return false;
  return EMAIL_REGEX.test(email);
}

export function sanitizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/* Para logs: nunca registrar el email completo (PII de usuario potencialmente menor) */
export function maskEmail(email: string): string {
  const [user, domain] = email.split('@');
  if (!user || !domain) return '***';
  return `${user.slice(0, 1)}***@${domain}`;
}

export function validateAndSanitizeEmail(email: string): { valid: boolean; sanitized?: string; error?: string } {
  if (!email) return { valid: false, error: 'Email required' };
  if (typeof email !== 'string') return { valid: false, error: 'Email must be string' };
  if (email.length > MAX_EMAIL_LENGTH) return { valid: false, error: 'Email too long' };

  const sanitized = sanitizeEmail(email);
  if (!EMAIL_REGEX.test(sanitized)) return { valid: false, error: 'Invalid email format' };

  return { valid: true, sanitized };
}

export function validateUserContext(context: { year: string; works: string; vibe: string }): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  if (!(ACADEMIC_YEARS as readonly string[]).includes(context.year)) errors.push('Año académico inválido');
  if (!(WORKING_STATUSES as readonly string[]).includes(context.works)) errors.push('Estado laboral inválido');
  if (!(VIBES as readonly string[]).includes(context.vibe)) errors.push('Interés inválido');

  return { valid: errors.length === 0, errors };
}
