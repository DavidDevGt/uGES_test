/*
 * Observability: Funnel Tracking
 * Singleton sobre posthog-js. Sin clave configurada opera en no-op:
 * el flujo del simulador nunca depende de la analítica.
 */

import posthog from 'posthog-js';

export type EventType =
  | 'landing_view'
  | 'sim_start'
  | 'scenario_completed'
  | 'sim_complete'
  | 'profile_fallback'
  | 'email_submitted'
  | 'cta_carrera_clicked'
  | 'share_clicked';

export interface EventProperties {
  ref?: string;
  scenario_id?: string;
  choice_id?: string;
  elapsed_ms?: number;
  total_ms?: number;
  step_n?: number;
  archetype?: string;
  career?: string;
  method?: string;
  reason?: string;
}

export class FunnelTracker {
  private static instance: FunnelTracker | null = null;
  private enabled = false;

  static getInstance(): FunnelTracker {
    if (!FunnelTracker.instance) {
      FunnelTracker.instance = new FunnelTracker();
    }
    return FunnelTracker.instance;
  }

  static init(key?: string, host?: string): void {
    const tracker = FunnelTracker.getInstance();
    if (typeof window === 'undefined' || !key || tracker.enabled) return;

    posthog.init(key, {
      api_host: host ?? 'https://us.i.posthog.com',
      persistence: 'memory'
    });
    tracker.enabled = true;
  }

  track(event: EventType, props?: EventProperties): void {
    if (this.enabled && typeof window !== 'undefined') {
      posthog.capture(event, props);
    }
  }

  trackLandingView(ref?: string): void {
    this.track('landing_view', ref ? { ref } : undefined);
  }

  trackSimStart(): void {
    this.track('sim_start');
  }

  trackScenarioCompleted(scenarioId: string, choiceId: string, elapsedMs: number, stepN: number): void {
    this.track('scenario_completed', {
      scenario_id: scenarioId,
      choice_id: choiceId,
      elapsed_ms: elapsedMs,
      step_n: stepN
    });
  }

  trackSimComplete(archetype: string, totalMs: number): void {
    this.track('sim_complete', { archetype, total_ms: totalMs });
  }

  trackProfileFallback(reason: string): void {
    this.track('profile_fallback', { reason });
  }

  trackEmailSubmitted(archetype: string): void {
    this.track('email_submitted', { archetype });
  }

  trackCarreraClicked(career: string): void {
    this.track('cta_carrera_clicked', { career });
  }

  trackShareClicked(method: string): void {
    this.track('share_clicked', { method });
  }
}
