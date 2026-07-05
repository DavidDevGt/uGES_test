/*
 * ProfileScreen Component - UI Presentational
 * El momento de valor (SPECS §2 S8). Leyes aplicadas: Doherty (espera con
 * feedback vivo: spinner + micro-copy rotativo), Peak-End (la revelación del
 * arquetipo es el pico: animación pop-in), Von Restorff (la carrera match
 * principal es el único elemento resaltado), Posición Serial (arquetipo
 * primero, CTA al final).
 */

import { useEffect, useState, type JSX } from 'react';
import type { UserContext, Decision, Career, ProfileResponse } from '../domain/types';
import { JsonFileCareerRepository } from '../infrastructure/repositories';
import { ProfileGenerator } from '../application/profile-generator';
import { FunnelTracker } from '../application/funnel-tracker';
import { ProfileEnvelopeSchema } from '../lib/schemas';
import { logger } from '../infrastructure/logger';
import { BTN_PRIMARY, CARD } from './ui';

interface ProfileScreenProps {
  context: UserContext;
  decisions: Decision[];
  onContinue: (profile: ProfileResponse) => void;
}

const careerRepository = new JsonFileCareerRepository();

/* Micro-copy rotativo durante la espera (SPECS §2 S7, umbral de Doherty) */
const LOADING_MESSAGES = [
  'Analizando tus decisiones…',
  'Conectando tus elecciones con carreras…',
  'Armando tu perfil…'
];

async function requestProfile(context: UserContext, decisions: Decision[]): Promise<ProfileResponse> {
  const catalog = await careerRepository.getAll();

  try {
    const response = await fetch('/api/profile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ context, decisions }),
      // Timeout duro de 15s (SPECS §5.2.4): pasado ese punto, fallback local
      signal: AbortSignal.timeout(15_000)
    });
    if (!response.ok) throw new Error(`API responded ${response.status}`);

    const envelope = ProfileEnvelopeSchema.parse(await response.json());
    if (envelope.source === 'fallback') {
      FunnelTracker.getInstance().trackProfileFallback('server_fallback');
    }
    return envelope.profile;
  } catch (err) {
    logger.warn('Profile API unavailable, generating client-side', err);
    FunnelTracker.getInstance().trackProfileFallback('client_fallback');
    return ProfileGenerator.generate(context, decisions, catalog);
  }
}

export function ProfileScreen({ context, decisions, onContinue }: ProfileScreenProps): JSX.Element {
  const [profile, setProfile] = useState<ProfileResponse | null>(null);
  const [careers, setCareers] = useState<Career[]>([]);

  useEffect(() => {
    let cancelled = false;

    Promise.all([requestProfile(context, decisions), careerRepository.getAll()]).then(([p, catalog]) => {
      if (cancelled) return;
      setProfile(p);
      setCareers(catalog);
    });

    return () => {
      cancelled = true;
    };
  }, [context, decisions]);

  if (!profile) return <LoadingState />;

  return (
    <section className="max-w-base mx-auto">
      <article className={`${CARD} animate-pop-in motion-reduce:animate-none`}>
        <header className="mb-4 text-center">
          <p className="text-xs font-bold uppercase tracking-wide text-gray-400 mb-1">Tu perfil</p>
          <h2 className="text-2xl font-extrabold tracking-tight text-balance text-brand-600">{profile.archetype}</h2>
        </header>

        <div className="space-y-3">
          <p className="text-gray-700 leading-relaxed text-pretty">{profile.why}</p>
          <p className="text-gray-700 leading-relaxed text-pretty">{profile.realityCheck}</p>

          {profile.yourReality && (
            <p className="text-sm text-gray-600 italic text-pretty bg-warn-50 border border-warn-200 rounded-xl p-3">
              {profile.yourReality}
            </p>
          )}

          <CareerRecommendations primary={profile.primaryCareer} alt={profile.altCareer} careers={careers} />
        </div>
      </article>

      <div className="text-center mt-6 space-y-3">
        <button onClick={() => onContinue(profile)} className={BTN_PRIMARY}>
          Recibí tu reporte completo
        </button>

        <p className="text-xs text-gray-500">Esto es orientación para explorar, no un examen ni un diagnóstico.</p>
      </div>
    </section>
  );
}

function LoadingState(): JSX.Element {
  const [messageIndex, setMessageIndex] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setMessageIndex(i => (i + 1) % LOADING_MESSAGES.length), 1600);
    return () => clearInterval(id);
  }, []);

  return (
    <section className="text-center max-w-base mx-auto py-16">
      <div
        className="size-10 mx-auto mb-4 rounded-full border-4 border-brand-200 border-t-brand-600 animate-spin motion-reduce:animate-none"
        aria-hidden="true"
      />
      <p className="text-lg text-gray-600" aria-live="polite">
        {LOADING_MESSAGES[messageIndex]}
      </p>
    </section>
  );
}

interface CareerRecommendationsProps {
  primary: string;
  alt: string;
  careers: Career[];
}

function CareerRecommendations({ primary, alt, careers }: CareerRecommendationsProps): JSX.Element {
  return (
    <div className="border-t border-gray-200 pt-4 mt-4">
      <p className="text-sm text-gray-500 mb-3">Carreras recomendadas:</p>
      <ul className="space-y-2">
        <CareerItem id={primary} careers={careers} highlight />
        <CareerItem id={alt} careers={careers} />
      </ul>
    </div>
  );
}

interface CareerItemProps {
  id: string;
  careers: Career[];
  highlight?: boolean;
}

function CareerItem({ id, careers, highlight = false }: CareerItemProps): JSX.Element {
  const career = careers.find(c => c.id === id);
  if (!career) return <li className="text-gray-600">{id}</li>;

  const container = highlight
    ? 'block p-4 rounded-xl border-2 border-brand-600 bg-brand-50'
    : 'block p-4 rounded-xl border border-gray-200 bg-white';

  return (
    <li>
      <a
        href={career.url}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => FunnelTracker.getInstance().trackCarreraClicked(career.id)}
        className={`${container} hover:shadow-md transition motion-reduce:transition-none`}
      >
        {highlight && (
          <span className="inline-block text-[11px] font-bold uppercase tracking-wide text-brand-700 mb-1">
            Tu match principal
          </span>
        )}
        <span className="block font-semibold text-gray-900">{career.name}</span>
        <span className="block text-sm text-gray-500 mt-0.5">
          {career.duration} · {career.modalities.join(' / ')}
        </span>
      </a>
    </li>
  );
}
