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
    <section className="max-w-2xl mx-auto px-4">
      <ProgressBar value={progress} label={`Paso ${stepNumber} de ${totalSteps}`} />

      <article className={`${CARD} animate-fade-in-up motion-reduce:animate-none`}>
        <ScenarioHeader title={scenario.title} situation={scenario.situation} />

        <div className="border-t border-ink-100 pt-8 mt-8">
          {pending ? (
            <ConsequencePanel consequence={pending.consequence} onContinue={() => onComplete(pending.decision)} />
          ) : (
            <ChoiceList choices={scenario.choices} onSelect={handleChoice} />
          )}
        </div>
      </article>
    </section>
  );
}

/* El título del contenido viene como "3:07 a.m. — Titular": la hora se separa
 * como badge para reforzar la narrativa de un solo día (chunking, Ley de Miller) */
function ScenarioHeader({ title, situation }: { title: string; situation: string }): JSX.Element {
  const [time, headline] = title.includes(' — ') ? title.split(' — ') : [null, title];

  return (
    <header className="text-center">
      {time && (
        <div className="flex justify-center mb-5">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-brand-800 bg-brand-100 ring-1 ring-brand-200 rounded-full px-3.5 py-2">
            <span aria-hidden="true" className="size-1.5 rounded-full bg-brand-500" />
            {time}
          </span>
        </div>
      )}
      <h2 className="font-display text-3xl font-bold text-ink-900 leading-tight mb-5">{headline}</h2>
      <p className="text-ink-600 text-base leading-relaxed text-pretty max-w-prose mx-auto">{situation}</p>
    </header>
  );
}

interface ProgressBarProps {
  value: number;
  label: string;
}

function ProgressBar({ value, label }: ProgressBarProps): JSX.Element {
  return (
    <div className="mb-8">
      <div
        className="w-full bg-ink-100 rounded-full h-1.5"
        role="progressbar"
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className="bg-linear-to-r from-brand-400 to-brand-600 h-1.5 rounded-full transition-all duration-500 motion-reduce:transition-none"
          style={{ width: `${value}%` }}
        />
      </div>
      <p className="text-xs text-ink-400 mt-3 font-semibold uppercase tracking-wider text-center">{label}</p>
    </div>
  );
}

interface ChoiceListProps {
  choices: Choice[];
  onSelect: (choice: Choice) => void;
}

function ChoiceList({ choices, onSelect }: ChoiceListProps): JSX.Element {
  return (
    <div className="space-y-3 max-w-lg mx-auto" role="group" aria-label="¿Qué haces?">
      {choices.map(choice => (
        <button
          key={choice.id}
          type="button"
          data-testid="choice"
          onClick={() => onSelect(choice)}
          className={`${CHOICE_BUTTON} group/choice relative overflow-hidden w-full before:absolute before:inset-0 before:bg-brand-50 before:opacity-0 hover:before:opacity-100 before:transition-opacity before:duration-200 motion-reduce:before:transition-none`}
        >
          <span className="flex items-start gap-3.5 relative z-10 p-1">
            <span
              aria-hidden="true"
              className="mt-1.5 size-2.5 shrink-0 rounded-full bg-brand-400 ring-2 ring-brand-100 group-hover/choice:ring-brand-300 transition-all motion-reduce:transition-none"
            />
            <span className="text-ink-800 leading-snug font-medium text-left">{choice.label}</span>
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
    <div className="max-w-lg mx-auto space-y-5 animate-fade-in-up motion-reduce:animate-none">
      <div className="p-5 bg-linear-to-br from-success-50 to-success-25 border-l-4 border-success-600 rounded-r-xl rounded-l-sm shadow-sm">
        <p className="flex items-center gap-2 text-sm font-bold text-success-700 mb-3">
          <span aria-hidden="true" className="text-base">✓</span>
          <span className="uppercase tracking-wider">Lo que pasó</span>
        </p>
        <p className="text-ink-800 leading-relaxed text-pretty text-base">{consequence}</p>
      </div>
      <button type="button" onClick={onContinue} className={BTN_PRIMARY}>
        Continuar
      </button>
    </div>
  );
}
