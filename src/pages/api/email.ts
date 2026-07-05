/*
 * Email API Endpoint
 * Valida email + consentimiento explícito, renderiza el reporte desde el
 * perfil (escapando todo contenido dinámico) y verifica la respuesta del
 * proveedor. El email nunca se registra completo en logs (PII de menores).
 */

import type { APIRoute } from 'astro';
import { RESEND_API_KEY, EMAIL_FROM } from 'astro:env/server';
import type { ProfileResponse } from '../../domain/types';
import { EmailRequestSchema } from '../../lib/schemas';
import { createRateLimiter } from '../../lib/rate-limit';
import { maskEmail } from '../../lib/validation';
import { JsonFileCareerRepository } from '../../infrastructure/repositories';
import { logger } from '../../infrastructure/logger';

const rateLimiter = createRateLimiter(5, 60 * 60 * 1000); // 5 envíos/h por IP
const careerRepository = new JsonFileCareerRepository();
const DEFAULT_FROM = 'Tu Primer Día <onboarding@resend.dev>';

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' }
  });
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function renderReportHtml(profile?: ProfileResponse): Promise<string> {
  if (!profile) {
    return '<h1>Tu reporte de ingeniería</h1><p>Gracias por completar el simulador. Pronto recibirás tu perfil detallado.</p>';
  }

  const careers = await careerRepository.getAll();
  const careerName = (id: string): string => careers.find(c => c.id === id)?.name ?? id;

  const sections = [
    `<h1>Tu perfil: ${escapeHtml(profile.archetype)}</h1>`,
    `<p>${escapeHtml(profile.why)}</p>`,
    `<h2>Tus carreras match</h2>`,
    `<ul><li><strong>${escapeHtml(careerName(profile.primaryCareer))}</strong></li><li>${escapeHtml(careerName(profile.altCareer))}</li></ul>`,
    `<h2>Reality check</h2><p>${escapeHtml(profile.realityCheck)}</p>`
  ];

  if (profile.yourReality) {
    sections.push(`<h2>Tu realidad</h2><p>${escapeHtml(profile.yourReality)}</p>`);
  }

  sections.push('<p style="color:#666;font-size:12px">Esto es orientación para explorar, no un examen ni un diagnóstico.</p>');
  return sections.join('\n');
}

async function sendViaResend(apiKey: string, to: string, html: string): Promise<boolean> {
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      from: EMAIL_FROM || DEFAULT_FROM,
      to: [to],
      subject: 'Tu perfil de ingeniería - Tu Primer Día',
      html
    })
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    logger.error('Resend rejected the email', { status: response.status, detail: detail.slice(0, 200) });
    return false;
  }
  return true;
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
    logger.warn('Email rate limit exceeded', { client: clientKey });
    return json({ error: 'Rate limit exceeded' }, 429);
  }

  const body = await request.json().catch(() => null);
  if (!body) {
    return json({ error: 'Invalid JSON body' }, 400);
  }

  const parsed = EmailRequestSchema.safeParse(body);
  if (!parsed.success) {
    logger.warn('Email validation failed', { issues: parsed.error.issues.length });
    return json({ error: 'Invalid email format' }, 400);
  }

  const sanitizedEmail = parsed.data.email.trim().toLowerCase();
  logger.info('Email submitted for delivery', { email: maskEmail(sanitizedEmail) });

  if (!RESEND_API_KEY) {
    // Sin proveedor configurado: se registra el lead igual (PostHog) y se reconoce
    return json({ success: true, queued: false });
  }

  try {
    const html = await renderReportHtml(parsed.data.profile);
    const sent = await sendViaResend(RESEND_API_KEY, sanitizedEmail, html);
    if (!sent) {
      return json({ error: 'Failed to send email' }, 502);
    }

    logger.info('Email sent successfully', { email: maskEmail(sanitizedEmail) });
    return json({ success: true });
  } catch (err) {
    logger.error('Email delivery failed', err);
    return json({ error: 'Failed to send email' }, 500);
  }
};
