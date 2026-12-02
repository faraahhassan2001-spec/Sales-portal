import { Toaster } from 'sonner';
import { CheckCircle2, XCircle, Info, AlertTriangle, Loader2 } from 'lucide-react';

/** How long a toast stays up; the progress bar in salespoint.css runs for the same time. */
export const TOAST_DURATION = 5000;

const tile = 'flex size-9 shrink-0 items-center justify-center rounded-[8px]';

/**
 * Portal-wide toasts: tinted card, icon tile, bold title, muted message,
 * close button and a draining progress bar. Every existing toast.success /
 * toast.error / toast.info call picks this up without changes.
 */
export function AppToaster() {
  return (
    <Toaster
      position="bottom-right"
      closeButton
      duration={TOAST_DURATION}
      icons={{
        success: <span className={`${tile} bg-lp-ok/15 text-lp-ok`}><CheckCircle2 size={18} strokeWidth={2} /></span>,
        error: <span className={`${tile} bg-lp-bad/15 text-lp-bad`}><XCircle size={18} strokeWidth={2} /></span>,
        info: <span className={`${tile} bg-lp-brand/15 text-lp-brand`}><Info size={18} strokeWidth={2} /></span>,
        warning: <span className={`${tile} bg-lp-warn/15 text-lp-warn`}><AlertTriangle size={18} strokeWidth={2} /></span>,
        loading: <span className={`${tile} bg-lp-brand/15 text-lp-brand`}><Loader2 size={18} strokeWidth={2} className="animate-spin" /></span>,
      }}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast: 'sp-toast group relative flex w-[356px] items-center gap-3 overflow-hidden rounded-[10px] border border-lp-line py-3 pl-3 pr-10 font-sans shadow-[0_8px_24px_rgba(0,11,37,0.12)]',
          default: 'bg-lp-surface',
          loading: 'bg-lp-surface',
          success: 'sp-toast-success border-lp-ok/30 bg-[color-mix(in_srgb,var(--lp-ok)_9%,var(--lp-surface))]',
          error: 'sp-toast-error border-lp-bad/30 bg-[color-mix(in_srgb,var(--lp-bad)_8%,var(--lp-surface))]',
          info: 'sp-toast-info border-lp-brand/30 bg-[color-mix(in_srgb,var(--lp-brand)_8%,var(--lp-surface))]',
          warning: 'sp-toast-warning border-lp-warn/30 bg-[color-mix(in_srgb,var(--lp-warn)_9%,var(--lp-surface))]',
          icon: '!m-0 !size-auto shrink-0',
          content: 'flex min-w-0 flex-1 flex-col gap-0.5',
          title: 'text-[14px] font-semibold leading-snug text-lp-ink group-data-[type=success]:text-lp-ok group-data-[type=error]:text-lp-bad',
          description: 'text-[12.5px] leading-snug text-lp-ink-2',
          closeButton: '!absolute !left-auto !right-2.5 !top-1/2 !-translate-y-1/2 flex size-7 items-center justify-center rounded-[6px] !border-0 !bg-transparent text-lp-ink-3 hover:!bg-black/5 hover:text-lp-ink dark:hover:!bg-white/10',
          actionButton: 'sp-btn sp-btn-primary h-[30px] px-3 text-[12px]',
          cancelButton: 'sp-btn sp-btn-ghost h-[30px] px-3 text-[12px]',
        },
      }}
    />
  );
}
