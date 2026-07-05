/*
 * Email API Endpoint
 * Valida email + consentimiento explícito, renderiza el reporte desde el
 * perfil (escapando todo contenido dinámico) y verifica la respuesta del
 * proveedor. El email nunca se registra completo en logs (PII de menores).
 */

import type { APIRoute } from 'astro';
import { RESEND_API_KEY, EMAIL_FROM } from 'astro:env/server';
import { randomUUID } from 'crypto';
import type { ProfileResponse, UserContext, Decision } from '../../domain/types';
import { EmailRequestSchema } from '../../lib/schemas';
import { createRateLimiter } from '../../lib/rate-limit';
import { maskEmail } from '../../lib/validation';
import { JsonFileCareerRepository, JsonFileScenarioRepository } from '../../infrastructure/repositories';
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

async function renderReportHtml(
  name: string,
  profile?: ProfileResponse,
  context?: UserContext,
  decisions?: Decision[]
): Promise<string> {
  if (!profile) {
    return emailTemplate(name, '', '', [], '', null, undefined, undefined, undefined);
  }

  const careers = await careerRepository.getAll();
  const scenarios = await new JsonFileScenarioRepository().getAll();
  const trackingToken = randomUUID();
  const getCareerData = (id: string) => careers.find(c => c.id === id);
  const getScenario = (id: string) => scenarios.find(s => s.id === id);

  // Resumen de decisiones con nombres de escenarios
  const decisionsSummary = decisions?.map(d => {
    const scenario = getScenario(d.scenarioId);
    return {
      scenarioTitle: scenario?.title ?? 'Escenario desconocido',
      choice: d.choiceLabel
    };
  }) ?? [];

  return emailTemplate(
    name,
    profile.archetype,
    profile.why,
    [
      {
        id: profile.primaryCareer,
        name: getCareerData(profile.primaryCareer)?.name ?? profile.primaryCareer,
        url: getCareerData(profile.primaryCareer)?.url ?? '',
        faculty: getCareerData(profile.primaryCareer)?.faculty ?? '',
        modalities: getCareerData(profile.primaryCareer)?.modalities ?? [],
        isPrimary: true
      },
      {
        id: profile.altCareer,
        name: getCareerData(profile.altCareer)?.name ?? profile.altCareer,
        url: getCareerData(profile.altCareer)?.url ?? '',
        faculty: getCareerData(profile.altCareer)?.faculty ?? '',
        modalities: getCareerData(profile.altCareer)?.modalities ?? [],
        isPrimary: false
      }
    ],
    profile.realityCheck,
    profile.yourReality ?? null,
    context,
    decisionsSummary,
    trackingToken
  );
}

function emailTemplate(
  name: string,
  archetype: string,
  why: string,
  careers: { id: string; name: string; url: string; faculty: string; modalities: string[]; isPrimary: boolean }[],
  realityCheck: string,
  yourReality: string | null,
  context?: { year: string; works: string; vibe: string },
  decisionsSummary?: { scenarioTitle: string; choice: string }[],
  trackingToken?: string
): string {
  const primaryCareer = careers[0];
  const altCareer = careers[1];
  const trackingPixel = trackingToken ? `<img src="https://tracker.orientacionvocacional.edu.gt/p?t=${trackingToken}" width="1" height="1" alt="" style="display:none;" />` : '';

  const modalitiesHtml = (modalities: string[]) => {
    const labels: Record<string, string> = {
      presencial: '📍 Presencial',
      presencial_matutina: '📍 Presencial matutina',
      presencial_vespertina: '📍 Presencial vespertina',
      presencial_matutina_primeros_anios: '📍 Presencial matutina (primeros años)',
      presencial_vespertina_ciclos_avanzados: '📍 Presencial vespertina (ciclos avanzados)',
      hibrida_vespertina: '🔄 Híbrida vespertina',
      virtual_vespertina: '💻 Virtual vespertina',
      virtual: '💻 Virtual',
      remoto: '🏠 Remoto',
      flexible: '⏱️ Flexible'
    };
    return modalities.map(m => labels[m] ?? m).join(' · ');
  };

  const contextualRecommendation = (() => {
    if (!context) return '';
    const recommendations: Record<string, string> = {};

    // Recomendación por modalidad y situación laboral
    if (context.works === 'si') {
      const primaryWorkFriendly = primaryCareer.modalities?.[0]?.includes('virtual') || primaryCareer.modalities?.[0]?.includes('remoto') || primaryCareer.modalities?.[0]?.includes('hibrida');
      const recommendation = primaryWorkFriendly
        ? `Tu carrera principal tiene opciones vespertinas/virtuales/remotas: ${modalitiesHtml(primaryCareer.modalities)}`
        : `Trabajarás mientras estudias: ${modalitiesHtml(primaryCareer.modalities)} son tus opciones disponibles`;
      recommendations.work = recommendation;
    } else if (context.works === 'nose') {
      recommendations.work = 'Tienes opciones tanto si decides trabajar como si no: pregunta por todas las modalidades disponibles en admisiones';
    }

    // Recomendación por año académico
    if (context.year === 'graduado') {
      recommendations.year = 'Como ya graduado, puedes especializar o cambiar de ingeniería en tiempo parcial';
    }

    // Recomendación por vibe
    if (context.vibe === 'construir') {
      recommendations.vibe = 'Tu perfil constructor sugiere que disfrutes proyectos de implementación y prototipado desde el primer año';
    } else if (context.vibe === 'misterios') {
      recommendations.vibe = 'Tu enfoque investigador te alinea con laboratorios y proyectos de investigación aplicada';
    } else if (context.vibe === 'caos') {
      recommendations.vibe = 'Tu capacidad para organizar sistemas complejos es un activo clave en cualquier empresa de ingeniería';
    } else if (context.vibe === 'tecnologia') {
      recommendations.vibe = 'Tu interés en tecnología te posiciona bien en startups, empresas de innovación y equipos de R&D';
    }

    return Object.values(recommendations).filter(r => r).join('. ');
  })();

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

    <!-- Saludo personalizado -->
    <div style="padding: 32px 32px 0; background: #ffffff;">
      <div style="font-size: 18px; font-weight: 600; color: #1a1a1a; margin-bottom: 8px;">
        Hola ${escapeHtml(name.split(' ')[0])},
      </div>
      <p style="color: #666; font-size: 14px; line-height: 1.6; margin: 0;">
        Tu análisis está listo. Basado en cómo abordaste los 5 escenarios de ingeniería, aquí está tu perfil:
      </p>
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
        <div style="font-size: 12px; color: #888; margin-bottom: 8px;">
          ${escapeHtml(primaryCareer.faculty)}
        </div>
        <div style="font-size: 11px; color: #aaa; margin-bottom: 12px;">
          ${modalitiesHtml(primaryCareer.modalities)}
        </div>
        <div style="font-size: 13px; color: #666; margin-bottom: 16px;">
          Mejor alineada con tus decisiones y aptitudes
        </div>
        ${primaryCareer.url ? `
        <a href="${primaryCareer.url}?utm_source=email&utm_medium=profile&utm_campaign=${trackingToken}" style="display: inline-block; background: #7c3aed; color: white; padding: 8px 20px; border-radius: 5px; font-size: 12px; font-weight: 600; text-decoration: none;">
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
        <div style="font-size: 12px; color: #888; margin-bottom: 8px;">
          ${escapeHtml(altCareer.faculty)}
        </div>
        <div style="font-size: 11px; color: #aaa; margin-bottom: 12px;">
          ${modalitiesHtml(altCareer.modalities)}
        </div>
        <div style="font-size: 13px; color: #666; margin-bottom: 16px;">
          Complementaria a tu perfil, también viable
        </div>
        ${altCareer.url ? `
        <a href="${altCareer.url}?utm_source=email&utm_medium=profile&utm_campaign=${trackingToken}" style="display: inline-block; background: #9ca3af; color: white; padding: 8px 20px; border-radius: 5px; font-size: 12px; font-weight: 600; text-decoration: none;">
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

    ${
      contextualRecommendation
        ? `
    <!-- Recomendaciones Contextuales -->
    <div style="padding: 32px; background: linear-gradient(135deg, #f0f9ff 0%, #f0fdf4 100%); border-left: 5px solid #0ea5e9; margin: 32px; border-radius: 8px;">
      <div style="font-size: 13px; font-weight: 700; color: #0369a1; letter-spacing: 0.05em; text-transform: uppercase; margin-bottom: 12px;">
        ✨ Pensado para tu situación
      </div>
      <div style="font-size: 14px; color: #1a1a1a; line-height: 1.7;">
        ${escapeHtml(contextualRecommendation)}
      </div>
    </div>
    `
        : ''
    }

    <!-- Disclaimer -->
    <div style="padding: 32px; text-align: center; border-top: 1px solid #f0f0f0; background: #fafafa;">
      <div style="font-size: 12px; color: #999; line-height: 1.6;">
        <em>⚠️ Esto es orientación para explorar, no un examen ni un diagnóstico.</em>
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

  ${trackingPixel}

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
    const html = await renderReportHtml(parsed.data.name, parsed.data.profile, parsed.data.context, parsed.data.decisions);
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
