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
  const [year, setYear] = useState<AcademicYear>('4to');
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
        Empezar
      </button>
      <p className="text-xs text-gray-400 mt-3">Sin registro. Tus respuestas solo arman tu simulación.</p>
    </section>
  );
}

function ContextHeader(): JSX.Element {
  return (
    <header className="mb-8">
      <h1 className="text-3xl font-extrabold tracking-tight text-balance text-gray-900">Tu Primer Día de Ingeniería</h1>
      <p className="text-gray-600 mt-3 text-lg text-pretty">Viví 5 problemas reales y descubrí cuál es para vos</p>
      <p className="text-sm text-gray-500 mt-2">
        <span className="inline-block bg-brand-50 text-brand-700 rounded-full px-3 py-1 font-medium">
          4 minutos · gratis · sin registro
        </span>
      </p>
    </header>
  );
}

function YearSelector({ value, onChange }: { value: AcademicYear; onChange: (v: AcademicYear) => void }): JSX.Element {
  const options: { id: AcademicYear; label: string }[] = [
    { id: '4to', label: '4to' },
    { id: '5to', label: '5to' },
    { id: 'grad', label: 'Graduado' },
    { id: 'otro', label: 'Otro' }
  ];
  return <SelectorGroup title="¿En qué año vas?" options={options} value={value} onChange={onChange} />;
}

function WorkSelector({ value, onChange }: { value: WorkingStatus; onChange: (v: WorkingStatus) => void }): JSX.Element {
  const options: { id: WorkingStatus; label: string }[] = [
    { id: 'si', label: 'Sí' },
    { id: 'no', label: 'No' },
    { id: 'nose', label: 'No sé' }
  ];
  return <SelectorGroup title="¿Trabajás mientras estudiás?" options={options} value={value} onChange={onChange} />;
}

function InterestSelector({ value, onChange }: { value: Vibe; onChange: (v: Vibe) => void }): JSX.Element {
  const options: { id: Vibe; label: string }[] = [
    { id: 'construir', label: 'Construir cosas' },
    { id: 'misterios', label: 'Resolver misterios' },
    { id: 'caos', label: 'Organizar el caos' },
    { id: 'tecnologia', label: 'Crear tecnología' }
  ];
  return <SelectorGroup title="¿Qué te llama más?" options={options} value={value} onChange={onChange} />;
}

interface SelectorGroupProps<T extends string> {
  title: string;
  options: { id: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}

function SelectorGroup<T extends string>({ title, options, value, onChange }: SelectorGroupProps<T>): JSX.Element {
  return (
    <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm">
      <h2 className="text-base font-semibold text-gray-800 mb-3">{title}</h2>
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
