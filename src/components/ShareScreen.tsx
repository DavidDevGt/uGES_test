/*
 * ShareScreen Component - UI Presentational
 * El final de la experiencia (SPECS §2 S10). Leyes aplicadas: Peak-End (la
 * última pantalla cierra en alto: confirmación + card visual), Von Restorff
 * (la share card en gradiente es el único elemento oscuro de todo el flujo).
 */

import { useRef, type FC, type JSX, type Ref } from 'react';
import { FunnelTracker } from '../application/funnel-tracker';
import { logger } from '../infrastructure/logger';
import { BTN_SECONDARY } from './ui';

interface ShareScreenProps {
  archetype?: string;
}

export const ShareScreen: FC<ShareScreenProps> = ({ archetype = 'Constructor de Sistemas' }) => {
  const cardRef = useRef<HTMLDivElement>(null);

  const handleShare = async (): Promise<void> => {
    if (!cardRef.current) return;

    try {
      const { toBlob } = await import('html-to-image');
      const blob = await toBlob(cardRef.current);
      if (!(blob instanceof Blob)) return;

      const file = new File([blob], 'perfil.png', { type: 'image/png' });

      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: 'Mi perfil de ingeniería' });
        FunnelTracker.getInstance().trackShareClicked('native');
      } else {
        downloadBlob(blob);
        FunnelTracker.getInstance().trackShareClicked('download');
      }
    } catch (err) {
      // Compartir es enhancement, no ruta crítica; el usuario pudo cancelar el diálogo
      logger.debug('Share cancelled or failed', err);
    }
  };

  return (
    <section className="max-w-base mx-auto text-center animate-fade-in-up motion-reduce:animate-none">
      <header className="mb-6">
        <span
          aria-hidden="true"
          className="mx-auto mb-3 flex size-12 items-center justify-center rounded-full bg-success-50 text-2xl text-success-600 ring-1 ring-success-200"
        >
          ✓
        </span>
        <h2 className="font-display text-2xl font-bold tracking-tight text-balance text-ink-900">¡Listo! Tu reporte va en camino</h2>
        <p className="text-ink-600 mt-2">Revisá tu correo en un minuto.</p>
      </header>

      <ShareCard ref={cardRef} archetype={archetype} />

      <div className="mt-6 space-y-3">
        <button onClick={handleShare} className={`${BTN_SECONDARY} w-full`}>
          Compartir mi perfil
        </button>
        <p className="text-sm text-ink-500">Mandáselo a alguien que tampoco sabe qué estudiar.</p>
      </div>
    </section>
  );
};

function downloadBlob(blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'perfil-ingenieria.png';
  a.click();
  URL.revokeObjectURL(url);
}

interface ShareCardProps {
  archetype: string;
  /* React 19: ref llega como prop normal, sin forwardRef */
  ref?: Ref<HTMLDivElement>;
}

function ShareCard({ archetype, ref }: ShareCardProps): JSX.Element {
  return (
    <div
      ref={ref}
      className="relative mx-auto max-w-sm overflow-hidden rounded-2xl bg-linear-to-br from-ink-800 to-ink-950 px-9 py-9 text-left shadow-lg"
    >
      {/* Filete dorado superior: sello de identidad Galileo */}
      <span aria-hidden="true" className="gold-rule absolute inset-x-0 top-0 h-1" />

      <p className="flex items-baseline gap-2">
        <span className="font-display text-xl italic text-white">Galileo</span>
        <span className="text-[9px] font-semibold uppercase tracking-[0.25em] text-brand-400">Universidad</span>
      </p>

      <p className="mt-7 text-xs uppercase tracking-[0.18em] text-brand-400">Mi perfil de ingeniería</p>
      <p className="font-display mt-1.5 text-[1.6rem] font-bold leading-tight tracking-tight text-balance text-white">{archetype}</p>

      <p className="mt-6 text-[11px] text-ink-400">Descubre el tuyo · Universidad Galileo</p>
    </div>
  );
}
