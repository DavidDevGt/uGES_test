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
        <h2 className="text-2xl font-extrabold tracking-tight text-balance text-gray-900">¡Listo! Tu reporte va en camino</h2>
        <p className="text-gray-600 mt-2">Revisá tu correo en un minuto.</p>
      </header>

      <ShareCard ref={cardRef} archetype={archetype} />

      <div className="mt-6 space-y-3">
        <button onClick={handleShare} className={BTN_SECONDARY}>
          Compartir
        </button>
        <p className="text-sm text-gray-500">Mandáselo a alguien que tampoco sabe qué estudiar.</p>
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
      className="inline-block bg-linear-to-br from-brand-600 to-brand-deep text-white rounded-2xl px-10 py-8 shadow-lg"
    >
      <p className="text-sm text-brand-200 mb-2">Mi perfil es:</p>
      <p className="text-2xl font-extrabold tracking-tight text-balance">{archetype}</p>
      <p className="text-xs text-brand-200 mt-3">tu-primer-dia-ingenieria.netlify.app</p>
    </div>
  );
}
