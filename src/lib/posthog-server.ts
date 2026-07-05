import { PostHog } from 'posthog-node';
import { logger } from '../infrastructure/logger';
import { maskEmail } from './validation';

let _client: PostHog | null = null;

export function getPostHogClient(): PostHog | null {
  const key = import.meta.env.PUBLIC_POSTHOG_KEY;
  if (!key) return null;

  if (!_client) {
    _client = new PostHog(key, {
      host: import.meta.env.PUBLIC_POSTHOG_HOST ?? 'https://us.i.posthog.com',
      flushAt: 1,
      flushInterval: 0
    });
  }

  return _client;
}

export interface LeadProperties {
  name: string;
  archetype?: string;
  primaryCareer?: string;
  altCareer?: string;
}

/*
 * Persiste el lead como persona identificada en PostHog: el email es el
 * distinctId y $set crea/actualiza el perfil de la persona. Sin clave configurada
 * es no-op; nunca rompe el flujo de envío (los errores se registran, no se propagan).
 */
export async function captureLead(email: string, props: LeadProperties): Promise<void> {
  const client = getPostHogClient();
  if (!client) return;

  const setProps: Record<string, unknown> = { email, name: props.name, consent: true };
  if (props.archetype) setProps.archetype = props.archetype;
  if (props.primaryCareer) setProps.primary_career = props.primaryCareer;
  if (props.altCareer) setProps.alt_career = props.altCareer;

  try {
    client.capture({
      distinctId: email,
      event: 'lead_captured',
      properties: { $set: setProps, source: 'email_gate' }
    });
    await client.flush();
    logger.info('Lead persisted to PostHog', { email: maskEmail(email) });
  } catch (err) {
    logger.error('PostHog lead capture failed', err);
  }
}

export async function shutdownPostHog(): Promise<void> {
  if (_client) {
    await _client.shutdown();
    _client = null;
  }
}
