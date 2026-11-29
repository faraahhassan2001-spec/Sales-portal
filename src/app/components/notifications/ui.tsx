// Portal-styled primitives for the Notifications module (light + dark).
import React from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import * as Menu from '@radix-ui/react-dropdown-menu';
import * as SwitchPrimitive from '@radix-ui/react-switch';
import * as TooltipPrimitive from '@radix-ui/react-tooltip';
import {
  Megaphone, Info, TriangleAlert, Lock, Wrench, Gift, CircleCheck, Sparkles, GraduationCap, ShieldCheck,
  CalendarDays, Bell, X, Loader2,
} from 'lucide-react';
import { twMerge } from 'tailwind-merge';
import type { IconKey } from './types';
import type { Tone } from './catalog';

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

const ICON_MAP: Record<IconKey, React.ComponentType<{ size?: number; strokeWidth?: number; className?: string; color?: string }>> = {
  megaphone: Megaphone, info: Info, alert: TriangleAlert, lock: Lock, wrench: Wrench, gift: Gift, check: CircleCheck,
  sparkles: Sparkles, graduation: GraduationCap, shield: ShieldCheck, calendar: CalendarDays, bell: Bell,
};
export function AnnIcon({ name, size = 16, className, color, strokeWidth = 2 }: { name: IconKey; size?: number; className?: string; color?: string; strokeWidth?: number }) {
  const C = ICON_MAP[name] ?? Megaphone;
  return <C size={size} className={className} color={color} strokeWidth={strokeWidth} />;
}

export const TONE: Record<Tone, string> = {
  ok: 'bg-lp-ok-soft text-lp-ok',
  warn: 'bg-lp-warn-soft text-lp-warn',
  bad: 'bg-lp-bad-soft text-lp-bad',
  info: 'bg-lp-info-soft text-lp-info',
  violet: 'bg-lp-violet-soft text-lp-violet',
  mute: 'bg-lp-mute-soft text-lp-mute',
  brand: 'bg-lp-brand-soft text-lp-brand',
};
export const TONE_DOT: Record<Tone, string> = {
  ok: 'bg-lp-ok', warn: 'bg-lp-warn', bad: 'bg-lp-bad', info: 'bg-lp-info', violet: 'bg-lp-violet', mute: 'bg-lp-mute', brand: 'bg-lp-brand',
};

export function Badge({ tone = 'mute', children, dot, className }: { tone?: Tone; children: React.ReactNode; dot?: boolean; className?: string }) {
  return (
    <span className={cx('inline-flex items-center gap-1.5 rounded-full px-2.5 h-[22px] text-[11px] font-semibold whitespace-nowrap', TONE[tone], className)}>
      {dot && <span className={cx('size-1.5 rounded-full', TONE_DOT[tone])} />}
      {children}
    </span>
  );
}

type BtnVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'subtle';
const BTN: Record<BtnVariant, string> = {
  primary: 'bg-lp-brand text-lp-brand-ink hover:bg-lp-brand-hover border border-transparent',
  secondary: 'bg-lp-surface text-lp-ink border border-lp-line hover:border-lp-line-strong hover:bg-lp-surface-2',
  ghost: 'bg-transparent text-lp-ink-2 border border-transparent hover:bg-lp-surface-3 hover:text-lp-ink',
  danger: 'bg-lp-surface text-lp-bad border border-lp-line hover:bg-lp-bad-soft',
  subtle: 'bg-lp-brand-tint text-lp-brand border border-transparent hover:bg-lp-brand-soft',
};
export const Button = React.forwardRef<HTMLButtonElement, React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: 'sm' | 'md'; icon?: React.ReactNode; loading?: boolean }>(
  ({ variant = 'secondary', size = 'md', icon, loading, className, children, disabled, ...rest }, ref) => (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-[4px] font-medium transition-colors active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100 whitespace-nowrap',
        size === 'sm' ? 'h-[30px] px-2.5 text-[12px]' : 'h-[38px] px-4 text-[13px]',
        BTN[variant],
        className,
      )}
      {...rest}
    >
      {loading ? <Loader2 size={14} className="animate-spin" /> : icon}
      {children}
    </button>
  ),
);
Button.displayName = 'Button';

export function IconBtn({ label, children, className, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <Tip label={label}>
      <button aria-label={label} className={cx('inline-flex size-[30px] items-center justify-center rounded-[4px] text-lp-ink-2 hover:bg-lp-surface-3 hover:text-lp-ink transition-colors disabled:opacity-40', className)} {...rest}>
        {children}
      </button>
    </Tip>
  );
}

export function Tip({ label, children, side = 'top' }: { label: React.ReactNode; children: React.ReactElement; side?: 'top' | 'bottom' | 'left' | 'right' }) {
  return (
    <TooltipPrimitive.Provider delayDuration={250}>
      <TooltipPrimitive.Root>
        <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
        <TooltipPrimitive.Portal>
          <TooltipPrimitive.Content side={side} sideOffset={6} className="z-[80] max-w-[260px] rounded-[4px] bg-[#0b1530] px-2.5 py-1.5 text-[11.5px] leading-snug text-white shadow-lg lp-pop">
            {label}
          </TooltipPrimitive.Content>
        </TooltipPrimitive.Portal>
      </TooltipPrimitive.Root>
    </TooltipPrimitive.Provider>
  );
}

export function Field({ label, hint, error, children, counter, className, htmlFor, aside }: { label?: React.ReactNode; hint?: React.ReactNode; error?: string; children: React.ReactNode; counter?: { n: number; max: number }; className?: string; htmlFor?: string; aside?: React.ReactNode }) {
  return (
    <div className={cx('flex flex-col gap-1.5 min-w-0', className)}>
      {(label || counter || aside) && (
        <div className="flex items-baseline justify-between gap-2">
          {label && <label htmlFor={htmlFor} className="text-[12px] font-medium text-lp-ink">{label}</label>}
          <span className="flex items-center gap-2">
            {aside}
            {counter && <span className={cx('text-[11px] tabular-nums', counter.n > counter.max ? 'text-lp-bad font-semibold' : 'text-lp-ink-3')}>{counter.n}/{counter.max}</span>}
          </span>
        </div>
      )}
      {children}
      {error ? <p className="text-[11.5px] text-lp-bad">{error}</p> : hint ? <p className="text-[11.5px] leading-snug text-lp-ink-3">{hint}</p> : null}
    </div>
  );
}

const tw = (...c: (string | false | null | undefined)[]) => twMerge(cx(...c));
const inputCls = 'w-full rounded-[4px] border border-lp-line bg-lp-surface text-[13px] text-lp-ink placeholder:text-lp-ink-3 hover:border-lp-line-strong focus:border-lp-brand focus:outline-none focus:ring-2 focus:ring-lp-brand-soft transition-colors disabled:bg-lp-surface-2 disabled:text-lp-ink-3';
export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }>(({ className, invalid, ...rest }, ref) => (
  <input ref={ref} className={tw(inputCls, 'h-[36px] px-3', invalid && 'border-lp-bad', className)} {...rest} />
));
Input.displayName = 'Input';
export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }>(({ className, invalid, ...rest }, ref) => (
  <textarea ref={ref} className={tw(inputCls, 'px-3 py-2 leading-relaxed resize-y min-h-[72px]', invalid && 'border-lp-bad', className)} {...rest} />
));
Textarea.displayName = 'Textarea';
export function Select({ className, children, ...rest }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={tw(inputCls, 'h-[36px] pl-3 pr-8 appearance-none bg-no-repeat bg-[right_10px_center] bg-[length:12px] cursor-pointer', className)}
      style={{ backgroundColor: rest.disabled ? 'var(--lp-surface-2)' : 'var(--lp-surface)', backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%2364748b' stroke-width='2.5'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")" }}
      {...rest}>
      {children}
    </select>
  );
}

export function Toggle({ checked, onChange, label, hint, disabled, id }: { checked: boolean; onChange: (v: boolean) => void; label?: React.ReactNode; hint?: React.ReactNode; disabled?: boolean; id?: string }) {
  const sw = (
    <SwitchPrimitive.Root id={id} checked={checked} onCheckedChange={onChange} disabled={disabled}
      className="relative inline-flex h-[20px] w-[36px] shrink-0 items-center rounded-full transition-colors data-[state=checked]:bg-lp-brand data-[state=unchecked]:bg-lp-line-strong disabled:opacity-50">
      <SwitchPrimitive.Thumb className="block size-[16px] rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-[18px] data-[state=unchecked]:translate-x-[2px]" />
    </SwitchPrimitive.Root>
  );
  if (!label) return sw;
  return (
    // Portal settings row: title + description on the start side, switch on the end side.
    <label className={cx('flex w-full items-center justify-between gap-4', disabled ? 'opacity-60' : 'cursor-pointer')}>
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="text-[13px] font-semibold text-lp-ink">{label}</span>
        {hint && <span className="text-[12px] leading-snug text-lp-ink-3">{hint}</span>}
      </span>
      {sw}
    </label>
  );
}

export function Check({ checked, onChange, label, hint, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: React.ReactNode; hint?: React.ReactNode; disabled?: boolean }) {
  return (
    <label className={cx('flex items-start gap-2.5', disabled ? 'opacity-60' : 'cursor-pointer')}>
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} className="mt-[2px] size-[15px] shrink-0 cursor-pointer accent-[var(--lp-brand)]" />
      <span className="flex flex-col">
        <span className="text-[13px] text-lp-ink leading-snug">{label}</span>
        {hint && <span className="text-[11.5px] leading-snug text-lp-ink-3">{hint}</span>}
      </span>
    </label>
  );
}

export function Radio({ checked, onChange, label, hint, name, disabled }: { checked: boolean; onChange: () => void; label: React.ReactNode; hint?: React.ReactNode; name: string; disabled?: boolean }) {
  return (
    <label className={cx('flex items-start gap-2.5', disabled ? 'opacity-50' : 'cursor-pointer')}>
      <input type="radio" name={name} checked={checked} disabled={disabled} onChange={onChange} className="mt-[2px] size-[15px] shrink-0 cursor-pointer accent-[var(--lp-brand)]" />
      <span className="flex flex-col">
        <span className="text-[13px] text-lp-ink leading-snug">{label}</span>
        {hint && <span className="text-[11.5px] leading-snug text-lp-ink-3">{hint}</span>}
      </span>
    </label>
  );
}

export function Segmented<T extends string>({ value, onChange, options, size = 'md', ariaLabel }: { value: T; onChange: (v: T) => void; options: { value: T; label: React.ReactNode; count?: number }[]; size?: 'sm' | 'md'; ariaLabel?: string }) {
  return (
    <div role="radiogroup" aria-label={ariaLabel} className="inline-flex rounded-[5px] border border-lp-line bg-lp-surface-2 p-[2px]">
      {options.map((o) => (
        <button key={o.value} role="radio" aria-checked={value === o.value} onClick={() => onChange(o.value)}
          className={cx('inline-flex items-center gap-1.5 rounded-[3px] font-medium transition-colors whitespace-nowrap', size === 'sm' ? 'h-[24px] px-2 text-[11.5px]' : 'h-[30px] px-3 text-[12.5px]',
            value === o.value ? 'bg-lp-surface text-lp-brand shadow-[0_1px_2px_rgba(0,11,37,0.12)]' : 'text-lp-ink-2 hover:text-lp-ink')}>
          {o.label}
          {o.count !== undefined && <span className={cx('tabular-nums text-[11px]', value === o.value ? 'text-lp-brand' : 'text-lp-ink-3')}>{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Chip({ active, onClick, children, onRemove, title }: { active?: boolean; onClick?: () => void; children: React.ReactNode; onRemove?: () => void; title?: string }) {
  return (
    <span title={title} className={cx('inline-flex items-center gap-1 rounded-full border h-[26px] text-[12px] transition-colors', onRemove ? 'pl-2.5 pr-1' : 'px-2.5',
      active ? 'border-lp-brand bg-lp-brand text-lp-brand-ink' : 'border-lp-line bg-lp-surface text-lp-ink-2 hover:border-lp-line-strong', onClick && 'cursor-pointer')}
      onClick={onClick} role={onClick ? 'button' : undefined} tabIndex={onClick ? 0 : undefined}
      onKeyDown={(e) => { if (onClick && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onClick(); } }}>
      {children}
      {onRemove && (
        <button aria-label="Remove" onClick={(e) => { e.stopPropagation(); onRemove(); }} className="inline-flex size-[18px] items-center justify-center rounded-full hover:bg-black/10">
          <X size={11} />
        </button>
      )}
    </span>
  );
}

// ---- Portal section layout ----
// White card → one or more sub-sections, each headed by a light strip with a
// thin blue left accent (same as the Portal's "SIM Details / Credit Details").
export function SectionStrip({ title, actions }: { title: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="flex min-h-[38px] items-center justify-between gap-3 rounded-[3px] border-l-2 border-[var(--lp-strip-accent)] bg-[var(--lp-strip-bg)] px-3 py-2">
      <h3 className="text-[13px] font-semibold text-lp-ink">{title}</h3>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  );
}
export function SubSection({ title, description, actions, children, className, id }: { title: React.ReactNode; description?: React.ReactNode; actions?: React.ReactNode; children: React.ReactNode; className?: string; id?: string }) {
  return (
    <div id={id} className={cx('scroll-mt-4', className)}>
      <SectionStrip title={title} actions={actions} />
      {description && <p className="mt-2 px-0.5 text-[12px] leading-snug text-lp-ink-3">{description}</p>}
      <div className="mt-4">{children}</div>
    </div>
  );
}
export function Card({ children, className, id }: { children: React.ReactNode; className?: string; id?: string }) {
  return <section id={id} className={cx('rounded-[8px] border border-lp-line bg-lp-surface p-4', className)}>{children}</section>;
}

export function Panel({ title, description, actions, children, className, bodyClass, id }: { title?: React.ReactNode; description?: React.ReactNode; actions?: React.ReactNode; children: React.ReactNode; className?: string; bodyClass?: string; id?: string }) {
  return (
    <Card id={id} className={className}>
      {title || actions ? (
        <SubSection title={title ?? ''} description={description} actions={actions}><div className={bodyClass}>{children}</div></SubSection>
      ) : <div className={bodyClass}>{children}</div>}
    </Card>
  );
}

export function Note({ tone = 'info', icon, title, children, className }: { tone?: Tone; icon?: React.ReactNode; title?: React.ReactNode; children?: React.ReactNode; className?: string }) {
  return (
    <div className={cx('flex gap-2.5 rounded-[5px] px-3 py-2.5 text-[12px] leading-snug', TONE[tone], className)}>
      {icon && <span className="mt-[1px] shrink-0">{icon}</span>}
      <div className="min-w-0">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={cx(title && 'mt-0.5', 'opacity-95')}>{children}</div>}
      </div>
    </div>
  );
}

export function Modal({ open, onOpenChange, title, description, children, footer, width = 520 }: { open: boolean; onOpenChange: (v: boolean) => void; title: React.ReactNode; description?: React.ReactNode; children: React.ReactNode; footer?: React.ReactNode; width?: number }) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[60] bg-[#000b25]/45 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content style={{ maxWidth: width }}
          className="lp-scope fixed left-1/2 top-1/2 z-[61] flex max-h-[88vh] w-[calc(100%-32px)] -translate-x-1/2 -translate-y-1/2 flex-col rounded-[8px] border border-lp-line bg-lp-surface text-lp-ink shadow-[var(--lp-shadow-pop)] lp-pop focus:outline-none">
          <header className="flex items-start justify-between gap-4 border-b border-lp-line px-5 py-4">
            <div>
              <DialogPrimitive.Title className="text-[15px] font-semibold text-lp-ink">{title}</DialogPrimitive.Title>
              {description ? <DialogPrimitive.Description className="mt-1 text-[12.5px] leading-snug text-lp-ink-2">{description}</DialogPrimitive.Description> : <DialogPrimitive.Description className="sr-only">Dialog</DialogPrimitive.Description>}
            </div>
            <DialogPrimitive.Close aria-label="Close" className="inline-flex size-[28px] shrink-0 items-center justify-center rounded-[4px] text-lp-ink-3 hover:bg-lp-surface-3 hover:text-lp-ink"><X size={16} /></DialogPrimitive.Close>
          </header>
          <div className="lp-scroll min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
          {footer && <footer className="flex items-center justify-end gap-2 border-t border-lp-line px-5 py-3">{footer}</footer>}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

export function MenuRoot({ trigger, children, align = 'end' }: { trigger: React.ReactElement; children: React.ReactNode; align?: 'start' | 'end' }) {
  return (
    <Menu.Root>
      <Menu.Trigger asChild>{trigger}</Menu.Trigger>
      <Menu.Portal>
        <Menu.Content align={align} sideOffset={4} className="lp-scope z-[70] min-w-[200px] rounded-[6px] border border-lp-line bg-lp-surface p-1 text-lp-ink shadow-[var(--lp-shadow-pop)] lp-pop">
          {children}
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}
export function MenuItem({ icon, children, onSelect, danger, disabled, hint }: { icon?: React.ReactNode; children: React.ReactNode; onSelect: () => void; danger?: boolean; disabled?: boolean; hint?: string }) {
  return (
    <Menu.Item disabled={disabled} onSelect={onSelect}
      className={cx('flex cursor-pointer items-center gap-2.5 rounded-[4px] px-2.5 py-2 text-[12.5px] outline-none data-[disabled]:cursor-not-allowed data-[disabled]:opacity-40 data-[highlighted]:bg-lp-surface-3', danger ? 'text-lp-bad' : 'text-lp-ink')}>
      <span className={cx('shrink-0', danger ? 'text-lp-bad' : 'text-lp-ink-3')}>{icon}</span>
      <span className="flex-1">{children}</span>
      {hint && <span className="text-[11px] text-lp-ink-3">{hint}</span>}
    </Menu.Item>
  );
}
export const MenuSep = () => <Menu.Separator className="my-1 h-px bg-lp-line" />;

export function Meter({ value, max = 1, tone = 'brand', className }: { value: number; max?: number; tone?: Tone; className?: string }) {
  const w = Math.max(0, Math.min(100, (value / (max || 1)) * 100));
  return (
    <div className={cx('h-[6px] w-full overflow-hidden rounded-full bg-lp-surface-3', className)}>
      <div className={cx('h-full rounded-full transition-[width] duration-500', TONE_DOT[tone])} style={{ width: `${w}%` }} />
    </div>
  );
}

export function Empty({ icon, title, children, action }: { icon?: React.ReactNode; title: string; children?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      {icon && <div className="mb-3 flex size-11 items-center justify-center rounded-full bg-lp-brand-tint text-lp-brand">{icon}</div>}
      <p className="text-[14px] font-semibold text-lp-ink">{title}</p>
      {children && <p className="mt-1 max-w-[420px] text-[12.5px] leading-relaxed text-lp-ink-2">{children}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function SimTag({ children = 'Simulated data' }: { children?: React.ReactNode }) {
  return (
    <Tip label="No backend is connected in this build. Data comes from a local mock layer saved in this browser.">
      <span className="inline-flex h-[22px] cursor-help items-center gap-1.5 rounded-full border border-dashed border-lp-line-strong px-2.5 text-[11px] font-medium text-lp-ink-2">
        <span className="size-1.5 rounded-full bg-lp-violet" />{children}
      </span>
    </Tip>
  );
}

/** Lightweight rich text: **bold**, *italic*, "- " bullets, [label](https://url). Rendered without innerHTML. */
export function RichText({ text, className, linkClass }: { text: string; className?: string; linkClass?: string }) {
  const lines = (text || '').split('\n');
  const blocks: React.ReactNode[] = [];
  let list: string[] = [];
  const inline = (s: string, k: string) => {
    const parts: React.ReactNode[] = [];
    const re = /(\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\(https?:\/\/[^)\s]+\))/g;
    let last = 0; let m: RegExpExecArray | null; let i = 0;
    while ((m = re.exec(s))) {
      if (m.index > last) parts.push(s.slice(last, m.index));
      const t = m[0];
      if (t.startsWith('**')) parts.push(<strong key={k + i++}>{t.slice(2, -2)}</strong>);
      else if (t.startsWith('[')) { const lm = /\[([^\]]+)\]\(([^)]+)\)/.exec(t)!; parts.push(<a key={k + i++} href={lm[2]} target="_blank" rel="noreferrer" className={cx('underline', linkClass)}>{lm[1]}</a>); }
      else parts.push(<em key={k + i++}>{t.slice(1, -1)}</em>);
      last = m.index + t.length;
    }
    if (last < s.length) parts.push(s.slice(last));
    return parts;
  };
  const flush = (k: number) => { if (list.length) { blocks.push(<ul key={'l' + k} className="my-1 list-disc ps-5 space-y-0.5">{list.map((li, j) => <li key={j}>{inline(li, `${k}-${j}`)}</li>)}</ul>); list = []; } };
  lines.forEach((ln, idx) => {
    if (/^\s*-\s+/.test(ln)) { list.push(ln.replace(/^\s*-\s+/, '')); return; }
    flush(idx);
    if (ln.trim() === '') blocks.push(<div key={'s' + idx} className="h-2" />);
    else blocks.push(<p key={'p' + idx}>{inline(ln, String(idx))}</p>);
  });
  flush(lines.length);
  return <div className={className}>{blocks}</div>;
}

export function Kv({ k, children }: { k: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-lp-line py-2 text-[12.5px] last:border-b-0">
      <span className="shrink-0 text-lp-ink-3">{k}</span>
      <span className="min-w-0 text-right font-medium text-lp-ink">{children}</span>
    </div>
  );
}
