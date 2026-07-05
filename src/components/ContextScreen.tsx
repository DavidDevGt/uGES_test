/*
 * ContextScreen Component - UI Presentational
 * Leyes aplicadas: Hick (3 preguntas cerradas, sin texto libre), Tesler
 * (defaults preseleccionados: empezar es 1 tap), Fitts (chips ≥44px),
 * Miller/Región Común (cada pregunta agrupada en su propia tarjeta),
 * Von Restorff (un solo CTA sólido).
 */

import { useState, type JSX } from 'react';
import type { UserContext, Vibe, WorkingStatus, AcademicYear } from '../domain/types';
import { BTN_PRIMARY, CHIP_BASE, CHIP_SELECTED, CHIP_UNSELECTED } from './ui';

interface ContextScreenProps {
  /* Evita la condición de carrera: no se puede empezar hasta que el pool de escenarios cargó */
  ready: boolean;
  onSubmit: (context: UserContext) => void;
}

export function ContextScreen({ ready, onSubmit }: ContextScreenProps): JSX.Element {
  const [year, setYear] = useState<AcademicYear>('estudiando');
  const [works, setWorks] = useState<WorkingStatus>('no');
  const [vibe, setVibe] = useState<Vibe>('construir');

  const handleSubmit = (): void => onSubmit({ year, works, vibe });

  return (
    <section className="text-center max-w-base mx-auto">
      <ContextHeader />

      <div className="space-y-4">
        <YearSelector value={year} onChange={setYear} />
        <WorkSelector value={works} onChange={setWorks} />
        <InterestSelector value={vibe} onChange={setVibe} />
      </div>

      <button type="button" onClick={handleSubmit} disabled={!ready} className={`${BTN_PRIMARY} mt-8`}>
        {ready ? 'Empezar mi primer día' : 'Cargando…'}
      </button>
    </section>
  );
}

function ContextHeader(): JSX.Element {
  return (
    <header className="mb-8">
      <h1 className="font-display text-[2rem] leading-tight font-bold tracking-tight text-balance text-ink-900">
        Tu Primer Día como Ingenier@
      </h1>
      <p className="text-ink-600 mt-3 text-lg text-pretty">Analiza 5 problemas de ingeniería y descubre cuál se adapta mejor a ti</p>
      <p className="text-sm mt-4">
        <span className="inline-flex items-center gap-1.5 bg-white ring-1 ring-brand-200 text-brand-800 rounded-full px-3.5 py-1.5 font-medium shadow-xs">
          <span aria-hidden="true" className="size-1.5 rounded-full bg-brand-500" />
          4 minutos · gratis · sin registro
        </span>
      </p>
    </header>
  );
}

function YearSelector({ value, onChange }: { value: AcademicYear; onChange: (v: AcademicYear) => void }): JSX.Element {
  const options: { id: AcademicYear; label: string }[] = [
    { id: 'estudiando', label: 'Sigo en diversificado' },
    { id: 'graduado', label: 'Ya me gradué' }
  ];
  return <SelectorGroup title="¿Ya te graduaste o sigues estudiando?" options={options} value={value} onChange={onChange} />;
}

function WorkSelector({ value, onChange }: { value: WorkingStatus; onChange: (v: WorkingStatus) => void }): JSX.Element {
  const options: { id: WorkingStatus; label: string }[] = [
    { id: 'si', label: 'Sí' },
    { id: 'no', label: 'No' },
    { id: 'nose', label: 'No sé' }
  ];
  return <SelectorGroup title="¿Trabajas mientras estudias?" options={options} value={value} onChange={onChange} />;
}

function InterestSelector({ value, onChange }: { value: Vibe; onChange: (v: Vibe) => void }): JSX.Element {
  const options: { id: Vibe; label: string }[] = [
    { id: 'construir', label: 'Construir cosas' },
    { id: 'misterios', label: 'Resolver misterios' },
    { id: 'caos', label: 'Organizar el caos' },
    { id: 'tecnologia', label: 'Crear tecnología' }
  ];
  return <SelectorGroup title="¿Qué te llama más la atención?" options={options} value={value} onChange={onChange} />;
}

interface SelectorGroupProps<T extends string> {
  title: string;
  options: { id: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}

function SelectorGroup<T extends string>({ title, options, value, onChange }: SelectorGroupProps<T>): JSX.Element {
  return (
    <div className="bg-white rounded-2xl p-4 ring-1 ring-ink-100 shadow-xs">
      <h2 className="text-base font-semibold text-ink-800 mb-3">{title}</h2>
      <div className="flex flex-wrap justify-center gap-2" role="group" aria-label={title}>
        {options.map(o => (
          <Chip key={o.id} label={o.label} selected={value === o.id} onClick={() => onChange(o.id)} />
        ))}
      </div>
    </div>
  );
}

interface ChipProps {
  label: string;
  selected: boolean;
  onClick: () => void;
}

function Chip({ label, selected, onClick }: ChipProps): JSX.Element {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`${CHIP_BASE} ${selected ? CHIP_SELECTED : CHIP_UNSELECTED}`}
    >
      {label}
    </button>
  );
}
