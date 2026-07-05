/*
 * Email API Endpoint
 * Valida email + consentimiento explícito, persiste el lead en PostHog,
 * renderiza el reporte desde el perfil (escapando todo contenido dinámico) y
 * verifica la respuesta del proveedor. El email nunca se registra completo en
 * logs (PII, posibles menores).
 */

import type { APIRoute } from 'astro';
import { RESEND_API_KEY, EMAIL_FROM } from 'astro:env/server';
import { randomUUID } from 'crypto';
import type { ProfileResponse, UserContext, Career } from '../../domain/types';
import { EmailRequestSchema } from '../../lib/schemas';
import { createRateLimiter } from '../../lib/rate-limit';
import { maskEmail } from '../../lib/validation';
import { EmailTemplateRenderer, type CareerPresentation, type RecommendationContext } from '../../lib/email-template';
import { captureLead } from '../../lib/posthog-server';
import { JsonFileCareerRepository } from '../../infrastructure/repositories';
import { logger } from '../../infrastructure/logger';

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

  // Persiste el lead (consentido) antes de enviar: la captación no depende del envío
  const sanitizedEmail = parsed.data.email.trim().toLowerCase();
  await captureLead(sanitizedEmail, {
    name: parsed.data.name,
    archetype: parsed.data.profile?.archetype,
    primaryCareer: parsed.data.profile?.primaryCareer,
    altCareer: parsed.data.profile?.altCareer
  });

  const result = await orchestrator.execute(parsed.data, RESEND_API_KEY);
  const statusCode = result.success ? 200 : 502;
  return json(result, statusCode);
};
