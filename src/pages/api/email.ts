/*
 * Email API Endpoint
 * Valida email + consentimiento explícito, renderiza el reporte desde el
 * perfil (escapando todo contenido dinámico) y verifica la respuesta del
 * proveedor. El email nunca se registra completo en logs (PII de menores).
 */

import type { APIRoute } from 'astro';
import { RESEND_API_KEY, EMAIL_FROM } from 'astro:env/server';
import { randomUUID } from 'crypto';
import type { ProfileResponse, UserContext, Career } from '../../domain/types';
import { EmailRequestSchema } from '../../lib/schemas';
import { createRateLimiter } from '../../lib/rate-limit';
import { maskEmail } from '../../lib/validation';
import { formatModality } from '../../lib/modalities';
import { JsonFileCareerRepository } from '../../infrastructure/repositories';
import { logger } from '../../infrastructure/logger';

// ═══════════════════════════════════════════════════════════════════════════
// DOMAIN TYPES
// ═══════════════════════════════════════════════════════════════════════════

interface CareerPresentation {
  name: string;
  url: string;
  faculty: string;
  modalities: string[];
}

interface RecommendationContext {
  work?: string;
  year?: string;
  vibe?: string;
}

// ═══════════════════════════════════════════════════════════════════════════
// USE CASES
// ═══════════════════════════════════════════════════════════════════════════

class CareerContextBuilder {
  constructor(private careerRepo: JsonFileCareerRepository) {}

  async buildPresentations(primaryId: string, altId: string): Promise<[CareerPresentation, CareerPresentation] | null> {
    const careers = await this.careerRepo.getAll();
    const primary = careers.find(c => c.id === primaryId);
    const alt = careers.find(c => c.id === altId);

    if (!primary || !alt) return null;

    return [this.toPresentation(primary), this.toPresentation(alt)];
  }

  private toPresentation(career: Career): CareerPresentation {
    return {
      name: career.name,
      url: career.url,
      faculty: career.faculty,
      modalities: career.modalities
    };
  }
}

class ContextualRecommendationBuilder {
  build(context: UserContext | undefined, primary: CareerPresentation): RecommendationContext {
    if (!context) return {};

    const recommendations: RecommendationContext = {};

    if (context.works === 'si') {
      recommendations.work = this.isWorkFriendlyModality(primary.modalities)
        ? 'Tu carrera tiene opciones vespertinas/virtuales/remotas que se adaptan a trabajar'
        : 'Disponible en modalidades que permiten trabajar mientras estudias';
    } else if (context.works === 'nose') {
      recommendations.work = 'Pregunta por todas las modalidades: hay opciones para ambas situaciones';
    }

    if (context.year === 'graduado') {
      recommendations.year = 'Como graduado, puedes especializar o cambiar en tiempo parcial';
    }

    recommendations.vibe = this.getVibeRecommendation(context.vibe);

    return recommendations;
  }

  private isWorkFriendlyModality(modalities: string[]): boolean {
    const friendlyKeywords = ['virtual', 'remoto', 'hibrida', 'vespertina'];
    return modalities.some(m => friendlyKeywords.some(k => m.includes(k)));
  }

  private getVibeRecommendation(vibe: string): string | undefined {
    const vibeMap: Record<string, string> = {
      construir: 'Tu perfil constructor: enfócate en proyectos de implementación desde el primer año',
      misterios: 'Tu vibe investigadora alinea perfectamente con laboratorios y R&D',
      caos: 'Tu capacidad para organizar sistemas complejos es un activo en cualquier empresa tech',
      tecnologia: 'Tu interés en tecnología te posiciona bien en startups, innovación y equipos de investigación'
    };
    return vibeMap[vibe];
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// EMAIL RENDERING
// ═══════════════════════════════════════════════════════════════════════════

const escapeHtml = (text: string): string =>
  text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const MODALITY_ICONS: Record<string, string> = {
  presencial: '📍',
  presencial_matutina: '📍',
  presencial_vespertina: '📍',
  presencial_matutina_primeros_anios: '📍',
  presencial_vespertina_ciclos_avanzados: '📍',
  hibrida_vespertina: '🔄',
  virtual_vespertina: '💻',
  virtual: '💻',
  remoto: '🏠',
  flexible: '⏱️'
};

class ModalityPresenter {
  static render(modalities: string[]): string {
    return modalities.map(m => `${MODALITY_ICONS[m] ?? ''} ${formatModality(m)}`.trim()).join(' · ');
  }
}

class EmailTemplateRenderer {
  render(
    name: string,
    profile: ProfileResponse | undefined,
    careers: [CareerPresentation, CareerPresentation] | null,
    recommendations: RecommendationContext,
    trackingToken: string
  ): string {
    if (!profile || !careers) {
      return this.emptyStateEmail(name);
    }

    const [primary, alt] = careers;

    return `<!DOCTYPE html>
<html lang="es">
${this.head()}
<body style="${this.bodyStyles()}">

  <div style="${this.containerStyles()}">

    ${this.headerSection()}

    ${this.greetingSection(name)}

    ${this.archetypeHeroSection(profile.archetype)}

    ${this.whySection(profile.why)}

    ${this.careersSection(primary, alt, trackingToken)}

    ${this.realityCheckSection(profile.realityCheck, profile.yourReality)}

    ${recommendations.work || recommendations.vibe || recommendations.year ? this.recommendationsSection(recommendations) : ''}

    ${this.disclaimerSection()}

    ${this.footerSection()}

  </div>

  <img src="https://tracker.orientacionvocacional.edu.gt/p?t=${trackingToken}" width="1" height="1" alt="" style="display:none;" />

</body>
</html>`;
  }

  private head(): string {
    return `<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="color-scheme" content="light">
  <title>Tu Perfil de Ingeniería</title>
</head>`;
  }

  private bodyStyles(): string {
    return `margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background: linear-gradient(135deg, #f5f3ff 0%, #faf8f3 100%); color: #1a1a1a; line-height: 1.5;`;
  }

  private containerStyles(): string {
    return `max-width: 620px; margin: 0 auto; background: #ffffff; box-shadow: 0 20px 40px rgba(0,0,0,0.08);`;
  }

  private headerSection(): string {
    return `
    <div style="background: linear-gradient(135deg, #181818 0%, #2d2d2d 100%); padding: 48px 32px; text-align: center; border-bottom: 4px solid #d4af37;">
      <div style="font-size: 24px; font-weight: 800; color: #ffffff; margin-bottom: 8px; letter-spacing: -0.5px;">
        Orientación Vocacional
      </div>
      <div style="font-size: 11px; color: #d4af37; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase;">
        Universidad Galileo
      </div>
    </div>`;
  }

  private greetingSection(name: string): string {
    const firstName = escapeHtml(name.split(' ')[0]);
    return `
    <div style="padding: 40px 32px 24px; background: #ffffff;">
      <div style="font-size: 18px; font-weight: 700; color: #1a1a1a; margin-bottom: 8px;">
        Hola ${firstName},
      </div>
      <p style="color: #666; font-size: 15px; line-height: 1.6; margin: 0;">
        Tu análisis está listo. Basado en cómo abordaste los 5 escenarios de ingeniería, aquí está tu perfil:
      </p>
    </div>`;
  }

  private archetypeHeroSection(archetype: string): string {
    return `
    <div style="background: linear-gradient(135deg, #7c3aed 0%, #6d28d9 100%); padding: 56px 32px; text-align: center; color: #ffffff;">
      <div style="font-size: 11px; font-weight: 800; letter-spacing: 0.12em; text-transform: uppercase; opacity: 0.85; margin-bottom: 16px;">
        Tu perfil de ingeniería
      </div>
      <div style="font-size: 36px; font-weight: 900; line-height: 1.1; margin-bottom: 20px; letter-spacing: -1px;">
        ${escapeHtml(archetype)}
      </div>
      <div style="height: 4px; width: 80px; background: #d4af37; margin: 0 auto; border-radius: 2px;"></div>
    </div>`;
  }

  private whySection(why: string): string {
    return `
    <div style="padding: 40px 32px; border-bottom: 1px solid #f0f0f0; background: #ffffff;">
      <div style="font-size: 15px; color: #444; line-height: 1.8; font-weight: 500;">
        ${escapeHtml(why)}
      </div>
    </div>`;
  }

  private careersSection(primary: CareerPresentation, alt: CareerPresentation, trackingToken: string): string {
    return `
    <div style="padding: 48px 32px; background: #ffffff;">
      <div style="font-size: 14px; font-weight: 800; color: #1a1a1a; margin-bottom: 32px; letter-spacing: -0.3px; text-transform: uppercase;">
        Tu carrera match
      </div>

      ${this.careerCard(primary, 1, trackingToken)}
      <div style="height: 12px;"></div>
      ${this.careerCard(alt, 2, trackingToken)}
    </div>`;
  }

  private careerCard(career: CareerPresentation, position: number, trackingToken: string): string {
    const isPrimary = position === 1;
    const bgGradient = isPrimary ? 'linear-gradient(135deg, #f5f3ff 0%, #faf8f3 100%)' : 'linear-gradient(135deg, #fafafa 0%, #f5f5f5 100%)';
    const borderColor = isPrimary ? '#7c3aed' : '#d1d5db';
    const badgeBg = isPrimary ? '#7c3aed' : '#9ca3af';
    const label = isPrimary ? 'Principal' : 'Alternativa';
    const description = isPrimary ? 'Mejor alineada con tus decisiones y aptitudes' : 'Complementaria a tu perfil, también viable';

    return `
    <div style="background: ${bgGradient}; border-left: 4px solid ${borderColor}; border-radius: 8px; padding: 28px; box-shadow: 0 2px 6px rgba(0,0,0,0.06);">

      <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-bottom: 16px;">
        <tr>
          <td style="width: 28px; height: 28px; background: ${badgeBg}; border-radius: 50%; text-align: center; vertical-align: middle; line-height: 28px;">
            <span style="color: white; font-size: 13px; font-weight: 800;">${position}</span>
          </td>
          <td style="padding-left: 10px; font-size: 12px; color: ${borderColor}; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase;">
            ${label}
          </td>
        </tr>
      </table>

      <div style="font-size: 22px; font-weight: 800; color: #1a1a1a; margin-bottom: 6px;">
        ${escapeHtml(career.name)}
      </div>

      <div style="font-size: 12px; color: #888; margin-bottom: 8px; font-weight: 500;">
        ${escapeHtml(career.faculty)}
      </div>

      <div style="font-size: 12px; color: #999; margin-bottom: 16px; line-height: 1.6;">
        ${ModalityPresenter.render(career.modalities)}
      </div>

      <div style="font-size: 14px; color: #666; margin-bottom: 20px; font-weight: 500;">
        ${description}
      </div>

      ${
        career.url
          ? `
      <a href="${career.url}?utm_source=email&utm_medium=profile&utm_campaign=${trackingToken}" style="display: inline-block; background: ${badgeBg}; color: white; padding: 10px 24px; border-radius: 6px; font-size: 13px; font-weight: 700; text-decoration: none; letter-spacing: 0.3px;">
        Explorar carrera →
      </a>
      `
          : ''
      }
    </div>`;
  }

  private realityCheckSection(realityCheck: string, yourReality: string | null): string {
    let html = `
    <div style="padding: 40px 32px; background: #fffbf0; margin: 32px; border-radius: 8px; border-left: 4px solid #d4af37;">
      <div style="font-size: 12px; font-weight: 800; color: #92400e; letter-spacing: 0.08em; text-transform: uppercase; margin-bottom: 12px;">
        ⚡ Reality Check
      </div>
      <div style="font-size: 15px; color: #1a1a1a; line-height: 1.7;">
        ${escapeHtml(realityCheck)}
      </div>
    </div>`;

    if (yourReality) {
      html += `
    <div style="padding: 32px; background: #f0fdf4; margin: 32px; border-radius: 8px; border-left: 4px solid #10b981;">
      <div style="font-size: 12px; font-weight: 800; color: #065f46; letter-spacing: 0.08em; text-transform: uppercase; margin-bottom: 12px;">
        💼 Tu situación
      </div>
      <div style="font-size: 15px; color: #1a1a1a; line-height: 1.7;">
        ${escapeHtml(yourReality)}
      </div>
    </div>`;
    }

    return html;
  }

  private recommendationsSection(recommendations: RecommendationContext): string {
    const items = [recommendations.work, recommendations.year, recommendations.vibe].filter((item): item is string => Boolean(item));
    if (!items.length) return '';

    return `
    <div style="padding: 32px; background: linear-gradient(135deg, #f0f9ff 0%, #f0fdf4 100%); margin: 32px; border-radius: 8px; border-left: 4px solid #0ea5e9;">
      <div style="font-size: 12px; font-weight: 800; color: #0369a1; letter-spacing: 0.08em; text-transform: uppercase; margin-bottom: 16px;">
        ✨ Pensado para tu situación
      </div>
      <div style="font-size: 14px; color: #1a1a1a; line-height: 1.8;">
        ${items.map(item => `<div style="margin-bottom: 12px;">• ${escapeHtml(item)}</div>`).join('')}
      </div>
    </div>`;
  }

  private disclaimerSection(): string {
    return `
    <div style="padding: 32px; text-align: center; border-top: 1px solid #f0f0f0; background: #fafafa;">
      <div style="font-size: 12px; color: #999; line-height: 1.6;">
        <em>⚠️ Esto es orientación para explorar, no un examen ni diagnóstico. Consulta con orientadores académicos.</em>
      </div>
    </div>`;
  }

  private footerSection(): string {
    const year = new Date().getFullYear();
    return `
    <div style="background: #181818; color: #999; padding: 36px 24px; text-align: center; border-top: 4px solid #d4af37;">
      <div style="font-size: 12px; margin-bottom: 16px; line-height: 1.6; font-weight: 500;">
        <strong style="color: #ffffff;">Universidad Galileo</strong><br>
        Herramienta de Orientación Vocacional para Ingenierías
      </div>
      <div style="font-size: 10px; color: #666; border-top: 1px solid #333; padding-top: 12px; margin-top: 12px;">
        © ${year} · Departamento de Admisiones<br>
        <span style="font-size: 9px; display: block; margin-top: 4px;">No responda este email</span>
      </div>
    </div>`;
  }

  private emptyStateEmail(name: string): string {
    return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Tu Perfil de Ingeniería</title>
</head>
<body style="${this.bodyStyles()}">
  <div style="${this.containerStyles()}">
    ${this.headerSection()}
    <div style="padding: 60px 32px; text-align: center;">
      <div style="font-size: 16px; font-weight: 700; color: #1a1a1a; margin-bottom: 12px;">
        Hola ${escapeHtml(name.split(' ')[0])},
      </div>
      <p style="color: #666; font-size: 14px; line-height: 1.6;">
        Tu análisis está siendo procesado. Recibirás un nuevo email cuando esté listo.
      </p>
    </div>
    ${this.footerSection()}
  </div>
</body>
</html>`;
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// EMAIL SERVICE (EXTERNAL INTEGRATION)
// ═══════════════════════════════════════════════════════════════════════════

class ResendEmailClient {
  constructor(private apiKey: string) {}

  async send(to: string, html: string): Promise<{ success: boolean; error?: string }> {
    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          from: EMAIL_FROM || 'Orientación Vocacional <onboarding@resend.dev>',
          to: [to],
          subject: 'Tu Perfil de Ingeniería 🎓 – Orientación Vocacional',
          html
        })
      });

      if (!response.ok) {
        const detail = await response.text().catch(() => '');
        logger.error('Resend API error', { status: response.status, detail: detail.slice(0, 200) });
        return { success: false, error: 'Failed to send email' };
      }

      return { success: true };
    } catch (err) {
      logger.error('Email client exception', err);
      return { success: false, error: 'Email service unavailable' };
    }
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// ORCHESTRATION
// ═══════════════════════════════════════════════════════════════════════════

interface EmailDeliveryRequest {
  email: string;
  name: string;
  profile?: ProfileResponse;
  context?: UserContext;
}

class EmailDeliveryOrchestrator {
  private careerRepo = new JsonFileCareerRepository();

  async execute(req: EmailDeliveryRequest, apiKey?: string): Promise<{ success: boolean; queued: boolean; error?: string }> {
    const sanitizedEmail = req.email.trim().toLowerCase();
    logger.info('Email delivery initiated', { email: maskEmail(sanitizedEmail) });

    // Sin perfil aún generado: enviar estado "en proceso", no es un error
    let careers: [CareerPresentation, CareerPresentation] | null = null;
    let recommendations: RecommendationContext = {};

    if (req.profile) {
      const careerBuilder = new CareerContextBuilder(this.careerRepo);
      careers = await careerBuilder.buildPresentations(req.profile.primaryCareer, req.profile.altCareer);

      if (!careers) {
        logger.error('Career resolution failed', { primary: req.profile.primaryCareer, alt: req.profile.altCareer });
        return { success: false, queued: false, error: 'Unable to resolve careers' };
      }

      const recommendationBuilder = new ContextualRecommendationBuilder();
      recommendations = recommendationBuilder.build(req.context, careers[0]);
    }

    const template = new EmailTemplateRenderer();
    const trackingToken = randomUUID();
    const html = template.render(req.name, req.profile, careers, recommendations, trackingToken);

    if (!apiKey) {
      logger.info('Email queued (no provider configured)', { email: maskEmail(sanitizedEmail) });
      return { success: true, queued: true };
    }

    const emailClient = new ResendEmailClient(apiKey);
    const result = await emailClient.send(sanitizedEmail, html);

    if (!result.success) {
      return { success: false, queued: false, error: result.error };
    }

    logger.info('Email sent successfully', { email: maskEmail(sanitizedEmail) });
    return { success: true, queued: false };
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// HTTP HANDLER
// ═══════════════════════════════════════════════════════════════════════════

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache, no-store, must-revalidate' }
  });
}

function getClientIp(request: Request, clientAddress: () => string): string {
  try {
    return clientAddress();
  } catch {
    return request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
  }
}

const rateLimiter = createRateLimiter(5, 60 * 60 * 1000); // 5 envíos/h por IP
const orchestrator = new EmailDeliveryOrchestrator();

export const POST: APIRoute = async ({ request, clientAddress }) => {
  const clientIp = getClientIp(request, () => clientAddress);

  if (!rateLimiter.check(clientIp)) {
    logger.warn('Email rate limit exceeded', { client: clientIp });
    return json({ error: 'Rate limit exceeded' }, 429);
  }

  const body = await request.json().catch(() => null);
  if (!body) {
    return json({ error: 'Invalid JSON body' }, 400);
  }

  const parsed = EmailRequestSchema.safeParse(body);
  if (!parsed.success) {
    logger.warn('Email validation failed', { issues: parsed.error.issues.length });
    return json({ error: 'Invalid request format' }, 400);
  }

  const result = await orchestrator.execute(parsed.data, RESEND_API_KEY);
  const statusCode = result.success ? 200 : 502;
  return json(result, statusCode);
};
