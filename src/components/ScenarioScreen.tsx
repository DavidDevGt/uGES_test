/*
 * ScenarioScreen Component - UI Presentational
 * Leyes aplicadas: Zeigarnik (progreso siempre visible: la historia pide
 * cerrarse), Hick (3 opciones máximo), Fitts (opciones tipo tarjeta ≥56px),
 * Miller (hora + título + situación en chunks), Doherty (la consecuencia
 * aparece al instante con micro-animación), Peak-End (cada decisión cierra
 * con un refuerzo positivo, nunca castigo).
 */

import { useState, type JSX } from 'react';
import type { Decision, Scenario, Choice } from '../domain/types';
import { BTN_PRIMARY, CARD, CHOICE_BUTTON } from './ui';

interface ScenarioScreenProps {
  scenario: Scenario;
  stepNumber: number;
  totalSteps: number;
  onComplete: (decision: Decision) => void;
}

interface PendingChoice {
  decision: Decision;
  consequence: string;
}

export function ScenarioScreen({ scenario, stepNumber, totalSteps, onComplete }: ScenarioScreenProps): JSX.Element {
  const [startTime] = useState(() => Date.now());
  const [pending, setPending] = useState<PendingChoice | null>(null);

  const handleChoice = (choice: Choice): void => {
    if (pending) return;
    setPending({
      decision: {
        scenarioId: scenario.id,
        choiceId: choice.id,
        choiceLabel: choice.label,
        weights: choice.weights,
        elapsedMs: Date.now() - startTime
      },
      consequence: choice.consequence
    });
  };

  const progress = Math.round((stepNumber / totalSteps) * 100);

  return (
    <section className="max-w-base mx-auto">
      <ProgressBar value={progress} label={`Paso ${stepNumber} de ${totalSteps}`} />

      <article className={`${CARD} mb-6 animate-fade-in-up motion-reduce:animate-none`}>
        <ScenarioHeader title={scenario.title} situation={scenario.situation} />

        {pending ? (
          <ConsequencePanel consequence={pending.consequence} onContinue={() => onComplete(pending.decision)} />
        ) : (
          <ChoiceList choices={scenario.choices} onSelect={handleChoice} />
        )}
      </article>
    </section>
  );
}

/* El título del contenido viene como "3:07 a.m. — Titular": la hora se separa
 * como badge para reforzar la narrativa de un solo día (chunking, Ley de Miller) */
function ScenarioHeader({ title, situation }: { title: string; situation: string }): JSX.Element {
  const [time, headline] = title.includes(' — ') ? title.split(' — ') : [null, title];

  return (
    <header className="mb-5">
      {time && (
        <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-brand-800 bg-brand-100 ring-1 ring-brand-200 rounded-full px-3 py-1 mb-2.5">
          <span aria-hidden="true" className="size-1.5 rounded-full bg-brand-500" />
          {time}
        </span>
      )}
      <h2 className="font-display text-xl font-bold text-balance text-ink-900">{headline}</h2>
      <p className="text-ink-600 mt-2 leading-relaxed text-pretty">{situation}</p>
    </header>
  );
}

interface ProgressBarProps {
  value: number;
  label: string;
}

function ProgressBar({ value, label }: ProgressBarProps): JSX.Element {
  return (
    <div className="mb-4">
      <div
        className="w-full bg-ink-100 rounded-full h-2"
        role="progressbar"
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className="bg-linear-to-r from-brand-400 to-brand-600 h-2 rounded-full transition-all duration-500 motion-reduce:transition-none"
          style={{ width: `${value}%` }}
        />
      </div>
      <p className="text-xs text-ink-500 mt-2 font-semibold uppercase tracking-wide">{label}</p>
    </div>
  );
}

interface ChoiceListProps {
  choices: Choice[];
  onSelect: (choice: Choice) => void;
}

function ChoiceList({ choices, onSelect }: ChoiceListProps): JSX.Element {
  return (
    <div className="space-y-3" role="group" aria-label="¿Qué hacés?">
      {choices.map(choice => (
        <button key={choice.id} type="button" data-testid="choice" onClick={() => onSelect(choice)} className={CHOICE_BUTTON}>
          <span className="flex items-start gap-3">
            <span
              aria-hidden="true"
              className="mt-0.5 size-2 shrink-0 rounded-full bg-ink-200 group-hover:bg-brand-500 transition-colors motion-reduce:transition-none"
            />
            <span className="text-ink-800 leading-snug">{choice.label}</span>
          </span>
        </button>
      ))}
    </div>
  );
}

interface ConsequencePanelProps {
  consequence: string;
  onContinue: () => void;
}

function ConsequencePanel({ consequence, onContinue }: ConsequencePanelProps): JSX.Element {
  return (
    <div className="space-y-4 animate-fade-in-up motion-reduce:animate-none">
      <div className="p-4 bg-success-50 border-l-4 border-success-600 rounded-r-xl rounded-l-sm">
        <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-success-700 mb-1">
          <span aria-hidden="true">✓</span> Lo que pasó
        </p>
        <p className="text-ink-800 leading-relaxed text-pretty">{consequence}</p>
      </div>
      <button type="button" onClick={onContinue} className={BTN_PRIMARY}>
        Continuar
      </button>
    </div>
  );
}
