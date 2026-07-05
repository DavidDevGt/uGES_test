/*
 * Simulator Component - UI Container (Composition Root)
 * Orquesta el flujo S0→S10 (SPECS §2). La selección de escenarios es
 * adaptativa: 1 ancla por vibe + siguientes según el vector de pesos acumulado.
 * Los cambios de paso usan la View Transitions API (progressive enhancement).
 */

import { useState, useEffect, type JSX } from 'react';
import { flushSync } from 'react-dom';
import { PUBLIC_POSTHOG_KEY, PUBLIC_POSTHOG_HOST } from 'astro:env/client';
import { ContextScreen } from './ContextScreen';
import { ScenarioScreen } from './ScenarioScreen';
import { ProfileScreen } from './ProfileScreen';
import { EmailGate } from './EmailGate';
import { ShareScreen } from './ShareScreen';
import { ErrorBoundary } from './ErrorBoundary';
import { FunnelTracker } from '../application/funnel-tracker';
import { ScenarioSelector, WeightCalculator } from '../application/services';
import { ARCHETYPES } from '../domain/types';
import type { UserContext, Decision, Scenario, ProfileResponse } from '../domain/types';
import { JsonFileScenarioRepository } from '../infrastructure/repositories';
import { logger } from '../infrastructure/logger';

type Step = 'context' | 'scenario' | 'profile' | 'email' | 'share';

const TOTAL_SCENARIOS = 5;
const ANCHOR_SCENARIOS = 1;

/* Servicios sin estado: instancias únicas a nivel de módulo */
const selector = new ScenarioSelector();
const weightCalculator = new WeightCalculator();

function initializeSession(onScenarios: (s: Scenario[]) => void): void {
  FunnelTracker.init(PUBLIC_POSTHOG_KEY, PUBLIC_POSTHOG_HOST);
  const ref = new URLSearchParams(window.location.search).get('ref') ?? undefined;
  FunnelTracker.getInstance().trackLandingView(ref);

  new JsonFileScenarioRepository()
    .getAll()
    .then(onScenarios)
    .catch(err => logger.error('Failed to load scenarios', err));
}

/* View Transitions API con degradación elegante: crossfade nativo entre pasos
 * si el navegador lo soporta y el usuario no prefiere movimiento reducido */
function withStepTransition(update: () => void): void {
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReduced || typeof document.startViewTransition !== 'function') {
    update();
    return;
  }
  document.startViewTransition(() => flushSync(update));
}

/* Cola inicial: selección adaptativa anclada al contexto declarado por el usuario */
function buildInitialQueue(ctx: UserContext, scenarios: Scenario[]): string[] {
  return selector.select(
    ctx,
    scenarios.map(s => s.id),
    ANCHOR_SCENARIOS
  );
}

/* Adaptatividad: el siguiente escenario se elige según las inclinaciones acumuladas */
function extendQueue(queue: string[], scenarios: Scenario[], decisions: Decision[]): string[] {
  if (decisions.length < queue.length) return queue;

  const remaining = scenarios.filter(s => !queue.includes(s.id));
  const next = selector.selectNext(weightCalculator.calculate(decisions), remaining);
  return next ? [...queue, next.id] : queue;
}

function trackScenarioProgress(decision: Decision, decisions: Decision[], finished: boolean): void {
  const tracker = FunnelTracker.getInstance();
  tracker.trackScenarioCompleted(decision.scenarioId, decision.choiceId, decision.elapsedMs, decisions.length);

  if (finished) {
    const totalMs = decisions.reduce((sum, d) => sum + d.elapsedMs, 0);
    tracker.trackSimComplete(ARCHETYPES[weightCalculator.getTopDimension(decisions)], totalMs);
  }
}

export function Simulator(): JSX.Element {
  const [step, setStep] = useState<Step>('context');
  const [context, setContext] = useState<UserContext | null>(null);
  const [scenarios, setScenarios] = useState<Scenario[]>([]);
  const [queue, setQueue] = useState<string[]>([]);
  const [decisions, setDecisions] = useState<Decision[]>([]);
  const [profile, setProfile] = useState<ProfileResponse | null>(null);

  useEffect(() => initializeSession(setScenarios), []);

  const handleContextSubmit = (ctx: UserContext): void => {
    FunnelTracker.getInstance().trackSimStart();
    withStepTransition(() => {
      setContext(ctx);
      setQueue(buildInitialQueue(ctx, scenarios));
      setStep('scenario');
    });
  };

  const handleScenarioComplete = (decision: Decision): void => {
    const newDecisions = [...decisions, decision];
    const newQueue = extendQueue(queue, scenarios, newDecisions);
    const finished = newDecisions.length >= TOTAL_SCENARIOS || newQueue.length <= newDecisions.length;

    trackScenarioProgress(decision, newDecisions, finished);

    withStepTransition(() => {
      setDecisions(newDecisions);
      setQueue(newQueue);
      if (finished) setStep('profile');
    });
  };

  const handleProfileComplete = (p: ProfileResponse): void => {
    withStepTransition(() => {
      setProfile(p);
      setStep('email');
    });
  };

  const handleEmailSubmit = (success: boolean): void => {
    if (!success) return;
    FunnelTracker.getInstance().trackEmailSubmitted(profile?.archetype ?? 'unknown');
    withStepTransition(() => setStep('share'));
  };

  return (
    <main className="max-w-base mx-auto px-4 py-6">
      <StepRenderer
        step={step}
        context={context}
        scenario={scenarios.find(s => s.id === queue[decisions.length]) ?? null}
        scenariosReady={scenarios.length > 0}
        decisions={decisions}
        profile={profile}
        onContextSubmit={handleContextSubmit}
        onScenarioComplete={handleScenarioComplete}
        onProfileComplete={handleProfileComplete}
        onEmailSubmit={handleEmailSubmit}
      />
    </main>
  );
}

interface StepRendererProps {
  step: Step;
  context: UserContext | null;
  scenario: Scenario | null;
  scenariosReady: boolean;
  decisions: Decision[];
  profile: ProfileResponse | null;
  onContextSubmit: (ctx: UserContext) => void;
  onScenarioComplete: (d: Decision) => void;
  onProfileComplete: (p: ProfileResponse) => void;
  onEmailSubmit: (success: boolean) => void;
}

function StepRenderer(props: StepRendererProps): JSX.Element | null {
  const { step, context, scenario, decisions, profile } = props;

  if (step === 'context') {
    return <ContextScreen ready={props.scenariosReady} onSubmit={props.onContextSubmit} />;
  }
  if (step === 'email') {
    return <EmailGate profile={profile} context={context} decisions={decisions} onSubmit={props.onEmailSubmit} />;
  }
  if (step === 'share') {
    return <ShareScreen archetype={profile?.archetype} />;
  }
  if (!context) return null;

  if (step === 'scenario') {
    if (!scenario) return null;
    return (
      <ScenarioScreen
        key={scenario.id}
        scenario={scenario}
        stepNumber={decisions.length + 1}
        totalSteps={TOTAL_SCENARIOS}
        onComplete={props.onScenarioComplete}
      />
    );
  }

  return <ProfileScreen context={context} decisions={decisions} onContinue={props.onProfileComplete} />;
}

export default function SimulatorApp(): JSX.Element {
  return (
    <ErrorBoundary>
      <Simulator />
    </ErrorBoundary>
  );
}
