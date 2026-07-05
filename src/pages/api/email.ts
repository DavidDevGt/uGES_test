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
    return emailTemplate('', '', [], '', null);
  }

  const careers = await careerRepository.getAll();
  const getCareerData = (id: string) => careers.find(c => c.id === id);

  return emailTemplate(
    profile.archetype,
    profile.why,
    [
      {
        id: profile.primaryCareer,
        name: getCareerData(profile.primaryCareer)?.name ?? profile.primaryCareer,
        url: getCareerData(profile.primaryCareer)?.url ?? '',
        faculty: getCareerData(profile.primaryCareer)?.faculty ?? '',
        isPrimary: true
      },
      {
        id: profile.altCareer,
        name: getCareerData(profile.altCareer)?.name ?? profile.altCareer,
        url: getCareerData(profile.altCareer)?.url ?? '',
        faculty: getCareerData(profile.altCareer)?.faculty ?? '',
        isPrimary: false
      }
    ],
    profile.realityCheck,
    profile.yourReality ?? null
  );
}

function emailTemplate(
  archetype: string,
  why: string,
  careers: { id: string; name: string; url: string; faculty: string; isPrimary: boolean }[],
  realityCheck: string,
  yourReality: string | null
): string {
  const primaryCareer = careers[0];
  const altCareer = careers[1];

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Tu Perfil de Ingeniería</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background: linear-gradient(135deg, #f5f3ff 0%, #faf8f3 100%); color: #1a1a1a;">

  <!-- Wrapper centrador -->
  <div style="max-width: 600px; margin: 0 auto; background: #ffffff;">

    <!-- Header institucional -->
    <div style="background: linear-gradient(135deg, #181818 0%, #2d2d2d 100%); padding: 40px 24px; text-align: center; border-bottom: 4px solid #d4af37;">
      <div style="font-size: 28px; font-weight: 700; color: #ffffff; margin-bottom: 8px; letter-spacing: -0.5px;">
        Orientación Vocacional
      </div>
      <div style="font-size: 13px; color: #d4af37; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase;">
        Universidad Galileo
      </div>
    </div>

    <!-- Hero con Archetype -->
    <div style="background: linear-gradient(135deg, #7c3aed 0%, #6d28d9 100%); padding: 48px 32px; text-align: center; color: #ffffff;">
      <div style="font-size: 12px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; opacity: 0.9; margin-bottom: 12px;">
        Tu perfil
      </div>
      <div style="font-size: 32px; font-weight: 800; line-height: 1.2; margin-bottom: 16px; letter-spacing: -1px;">
        ${escapeHtml(archetype)}
      </div>
      <div style="height: 3px; width: 60px; background: #d4af37; margin: 0 auto;"></div>
    </div>

    <!-- Sección de por qué -->
    <div style="padding: 40px 32px; border-bottom: 1px solid #f0f0f0;">
      <div style="color: #666; line-height: 1.7; font-size: 15px;">
        ${escapeHtml(why)}
      </div>
    </div>

    <!-- Carreras recomendadas -->
    <div style="padding: 40px 32px;">
      <div style="font-size: 16px; font-weight: 700; color: #1a1a1a; margin-bottom: 24px; letter-spacing: -0.3px;">
        Tu carrera match
      </div>

      <!-- Carrera principal -->
      <div style="background: linear-gradient(135deg, #f5f3ff 0%, #faf8f3 100%); border-left: 5px solid #7c3aed; border-radius: 8px; padding: 24px; margin-bottom: 16px; box-shadow: 0 2px 8px rgba(124, 58, 237, 0.08);">
        <div style="display: flex; align-items: center; margin-bottom: 12px;">
          <span style="display: inline-block; background: #7c3aed; color: white; border-radius: 50%; width: 24px; height: 24px; font-size: 14px; font-weight: 700; text-align: center; line-height: 24px; margin-right: 12px;">
            1
          </span>
          <span style="font-size: 14px; color: #7c3aed; font-weight: 700; letter-spacing: 0.05em; text-transform: uppercase;">
            Principal
          </span>
        </div>
        <div style="font-size: 20px; font-weight: 700; color: #1a1a1a; margin-bottom: 4px;">
          ${escapeHtml(primaryCareer.name)}
        </div>
        <div style="font-size: 12px; color: #888; margin-bottom: 12px;">
          ${escapeHtml(primaryCareer.faculty)}
        </div>
        <div style="font-size: 13px; color: #666; margin-bottom: 16px;">
          Mejor alineada con tus decisiones y aptitudes
        </div>
        ${primaryCareer.url ? `
        <a href="${primaryCareer.url}" style="display: inline-block; background: #7c3aed; color: white; padding: 8px 20px; border-radius: 5px; font-size: 12px; font-weight: 600; text-decoration: none;">
          Conocer carrera →
        </a>
        ` : ''}
      </div>

      <!-- Carrera alternativa -->
      <div style="background: linear-gradient(135deg, #fafafa 0%, #f5f5f5 100%); border-left: 5px solid #d1d5db; border-radius: 8px; padding: 24px; box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);">
        <div style="display: flex; align-items: center; margin-bottom: 12px;">
          <span style="display: inline-block; background: #9ca3af; color: white; border-radius: 50%; width: 24px; height: 24px; font-size: 14px; font-weight: 700; text-align: center; line-height: 24px; margin-right: 12px;">
            2
          </span>
          <span style="font-size: 14px; color: #666; font-weight: 700; letter-spacing: 0.05em; text-transform: uppercase;">
            Alternativa
          </span>
        </div>
        <div style="font-size: 20px; font-weight: 700; color: #1a1a1a; margin-bottom: 4px;">
          ${escapeHtml(altCareer.name)}
        </div>
        <div style="font-size: 12px; color: #888; margin-bottom: 12px;">
          ${escapeHtml(altCareer.faculty)}
        </div>
        <div style="font-size: 13px; color: #666; margin-bottom: 16px;">
          Complementaria a tu perfil, también viable
        </div>
        ${altCareer.url ? `
        <a href="${altCareer.url}" style="display: inline-block; background: #9ca3af; color: white; padding: 8px 20px; border-radius: 5px; font-size: 12px; font-weight: 600; text-decoration: none;">
          Conocer carrera →
        </a>
        ` : ''}
      </div>
    </div>

    <!-- Reality Check -->
    <div style="padding: 40px 32px; background: #fffbf0; border-left: 5px solid #d4af37; margin: 32px; border-radius: 8px;">
      <div style="font-size: 14px; font-weight: 700; color: #92400e; letter-spacing: 0.05em; text-transform: uppercase; margin-bottom: 12px;">
        ⚡ Reality Check
      </div>
      <div style="font-size: 15px; color: #1a1a1a; line-height: 1.7;">
        ${escapeHtml(realityCheck)}
      </div>
    </div>

    ${yourReality ? `
    <!-- Tu realidad (si trabaja) -->
    <div style="padding: 40px 32px; background: #f0fdf4; border-left: 5px solid #10b981; margin: 32px; border-radius: 8px;">
      <div style="font-size: 14px; font-weight: 700; color: #065f46; letter-spacing: 0.05em; text-transform: uppercase; margin-bottom: 12px;">
        💼 Tu situación
      </div>
      <div style="font-size: 15px; color: #1a1a1a; line-height: 1.7;">
        ${escapeHtml(yourReality)}
      </div>
    </div>
    ` : ''}

    <!-- Disclaimer -->
    <div style="padding: 32px; text-align: center; border-top: 1px solid #f0f0f0; background: #fafafa;">
      <div style="font-size: 12px; color: #999; line-height: 1.6; margin-bottom: 20px;">
        <em>⚠️ Esto es orientación para explorar, no un examen ni un diagnóstico.</em>
      </div>
      <a href="https://orientacionvocacional.galileo.edu.gt" style="display: inline-block; background: #7c3aed; color: white; padding: 12px 32px; border-radius: 6px; font-size: 14px; font-weight: 600; text-decoration: none; margin-bottom: 16px; transition: background 0.2s;">
        Ver mi perfil completo
      </a>
      <div style="font-size: 11px; color: #999;">
        Accede a tu simulador completo, histórico de perfiles y recomendaciones de preparación
      </div>
    </div>

    <!-- Footer -->
    <div style="background: #181818; color: #999; padding: 32px 24px; text-align: center; border-top: 4px solid #d4af37;">
      <div style="font-size: 12px; margin-bottom: 16px; line-height: 1.6;">
        <strong style="color: #ffffff;">Universidad Galileo</strong><br>
        Herramienta de Orientación Vocacional para Ingenierías
      </div>
      <div style="font-size: 11px; color: #666; border-top: 1px solid #333; padding-top: 12px; margin-top: 12px;">
        © ${new Date().getFullYear()} · Departamento de Admisiones · No responda este email
      </div>
    </div>

  </div>

</body>
</html>`;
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
      subject: 'Tu Perfil de Ingeniería 🎓 Orientación Vocacional',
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
