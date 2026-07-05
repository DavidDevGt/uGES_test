/*
 * EmailGate Component - UI Presentational
 * Gate después del valor (SPECS §2 S9). Leyes aplicadas: Postel (acepta
 * mayúsculas/espacios y valida la versión saneada), Jakob (formulario 100%
 * convencional), Miller (la promesa del reporte en 3 chunks), Hick (un solo
 * campo), Fitts (input y botón ≥48px).
 */

import { useState, type FormEvent, type JSX } from 'react';
import { validateEmailFormat, sanitizeEmail } from '../lib/validation';
import type { ProfileResponse, UserContext, Decision } from '../domain/types';
import { BTN_PRIMARY, CARD, INPUT } from './ui';

interface EmailGateProps {
  profile: ProfileResponse | null;
  context: UserContext | null;
  decisions: Decision[];
  onSubmit: (success: boolean) => void;
}

export function EmailGate({ profile, context, decisions, onSubmit }: EmailGateProps): JSX.Element {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [consent, setConsent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleEmailChange = (value: string): void => {
    setEmail(value);
    if (error) setError(null);
  };

  const handleNameChange = (value: string): void => {
    setName(value);
    if (error) setError(null);
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Por favor ingresa tu nombre');
      return;
    }

    // Ley de Postel: el usuario puede escribir "  Ana@Mail.COM " y es válido
    const sanitized = sanitizeEmail(email);

    if (!validateEmailFormat(sanitized)) {
      setError('Formato de email inválido');
      return;
    }

    if (!consent) {
      setError('Debes aceptar los términos');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('/api/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: trimmedName,
          email: sanitized,
          consent: true,
          profile: profile ?? undefined,
          context: context ?? undefined,
          decisions: decisions.length > 0 ? decisions : undefined
        })
      });

      if (!response.ok) {
        throw new Error('Error al enviar el email');
      }

      onSubmit(true);
    } catch {
      setError('No se pudo enviar el reporte. Intenta nuevamente.');
      onSubmit(false);
    } finally {
      setLoading(false);
    }
  };

  const isSubmitDisabled = loading || !name.trim() || !email || !consent;

  return (
    <section className="max-w-base mx-auto">
      <article className={`${CARD} animate-fade-in-up motion-reduce:animate-none`}>
        <EmailGateHeader />

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <NameInput value={name} onChange={handleNameChange} disabled={loading} />
          <EmailInput value={email} onChange={handleEmailChange} disabled={loading} />
          <ConsentCheckbox checked={consent} onChange={setConsent} disabled={loading} />

          {error && <ErrorMessage message={error} />}

          <SubmitButton disabled={isSubmitDisabled} loading={loading} />
          <p className="text-xs text-ink-400 text-center">Solo tu correo. Ningún otro dato.</p>
        </form>
      </article>
    </section>
  );
}

function EmailGateHeader(): JSX.Element {
  return (
    <header className="mb-5">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-700 mb-1.5">Universidad Galileo</p>
      <h2 className="font-display text-xl font-bold text-ink-900">Tu reporte completo está listo</h2>
      <ul className="text-ink-600 mt-3.5 space-y-2 text-sm">
        <li className="flex items-start gap-2.5">
          <span aria-hidden="true" className="mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full bg-success-50 text-[10px] font-bold text-success-600 ring-1 ring-success-200">✓</span>
          Comparativa de tus 2 carreras match
        </li>
        <li className="flex items-start gap-2.5">
          <span aria-hidden="true" className="mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full bg-success-50 text-[10px] font-bold text-success-600 ring-1 ring-success-200">✓</span>
          Plan realista de tu primer año
        </li>
        <li className="flex items-start gap-2.5">
          <span aria-hidden="true" className="mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full bg-success-50 text-[10px] font-bold text-success-600 ring-1 ring-success-200">✓</span>
          Costos y modalidades compatibles con tu horario
        </li>
      </ul>
    </header>
  );
}

interface NameInputProps {
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
}

function NameInput({ value, onChange, disabled }: NameInputProps): JSX.Element {
  return (
    <div>
      <label htmlFor="name-input" className="sr-only">
        Tu nombre
      </label>
      <input
        id="name-input"
        type="text"
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder="Tu nombre"
        required
        disabled={disabled}
        autoComplete="name"
        spellCheck={false}
        className={INPUT}
      />
    </div>
  );
}

interface EmailInputProps {
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
}

function EmailInput({ value, onChange, disabled }: EmailInputProps): JSX.Element {
  return (
    <div>
      <label htmlFor="email-input" className="sr-only">
        Tu correo electrónico
      </label>
      <input
        id="email-input"
        type="email"
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder="tu@email.com"
        required
        disabled={disabled}
        autoComplete="email"
        autoCapitalize="off"
        spellCheck={false}
        inputMode="email"
        className={INPUT}
      />
    </div>
  );
}

interface ConsentCheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled: boolean;
}

function ConsentCheckbox({ checked, onChange, disabled }: ConsentCheckboxProps): JSX.Element {
  return (
    <label className="flex items-start gap-2.5 text-sm cursor-pointer text-ink-700">
      <input
        type="checkbox"
        checked={checked}
        onChange={e => onChange(e.target.checked)}
        disabled={disabled}
        required
        className="mt-0.5 size-5 rounded accent-ink-900"
      />
      <span className="select-none">Acepto recibir el reporte y ser contactado por la universidad</span>
    </label>
  );
}

function ErrorMessage({ message }: { message: string }): JSX.Element {
  return (
    <div role="alert" className="p-3 bg-red-50 border border-red-200 rounded-xl">
      <p className="text-sm text-red-600">{message}</p>
    </div>
  );
}

interface SubmitButtonProps {
  disabled: boolean;
  loading: boolean;
}

function SubmitButton({ disabled, loading }: SubmitButtonProps): JSX.Element {
  return (
    <button type="submit" disabled={disabled} className={BTN_PRIMARY}>
      {loading ? 'Enviando…' : 'Enviar reporte'}
    </button>
  );
}
