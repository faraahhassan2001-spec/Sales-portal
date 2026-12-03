// Small building blocks shared by both exploration modes.
import React from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, Search, X, ChevronRight, CircleCheck, CircleSlash } from 'lucide-react';
import { cx, Badge, Tip } from '../notifications/ui';
import { fmt } from './data';

/** Consumed uses a muted ink mix so it reads as secondary next to the brand blue in both themes. */
export const CONSUMED_BG = 'bg-[color-mix(in_srgb,var(--lp-ink)_26%,var(--lp-surface))]';

export function SearchBox({ value, onChange, placeholder, label, className }: { value: string; onChange: (v: string) => void; placeholder: string; label: string; className?: string }) {
  return (
    <div className={cx('flex h-[36px] min-w-0 items-center rounded-[4px] border border-lp-line bg-lp-surface transition-colors hover:border-lp-line-strong focus-within:border-lp-brand focus-within:ring-2 focus-within:ring-lp-brand-soft', className)}>
      <Search size={14} className="ml-3 mr-2 shrink-0 text-lp-ink-3" aria-hidden />
      <input aria-label={label} placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)}
        className="h-full min-w-0 flex-1 bg-transparent text-[13px] text-lp-ink outline-none placeholder:text-lp-ink-3" />
      {value && (
        <button type="button" aria-label="Clear search" onClick={() => onChange('')} className="mr-1.5 inline-flex size-[24px] shrink-0 items-center justify-center rounded-[4px] text-lp-ink-3 hover:bg-lp-surface-3 hover:text-lp-ink">
          <X size={13} />
        </button>
      )}
    </div>
  );
}

/** Horizontal bar: On hand (brand) then Consumed (muted), proportional to their sum. */
export function StackBar({ onHand, consumed, className }: { onHand: number; consumed: number; className?: string }) {
  const sum = onHand + consumed;
  const a = sum ? (onHand / sum) * 100 : 0;
  return (
    <div className={cx('flex h-[6px] w-full gap-[2px] overflow-hidden rounded-full bg-lp-surface-3', className)} aria-hidden>
      {a > 0 && <span className="h-full rounded-full bg-lp-brand" style={{ width: `${a}%` }} />}
      {sum > 0 && a < 100 && <span className={cx('h-full flex-1 rounded-full', CONSUMED_BG)} />}
    </div>
  );
}

export function Legend() {
  return (
    <span className="flex items-center gap-3 text-[11.5px] text-lp-ink-2">
      <span className="flex items-center gap-1.5"><span className="size-2 rounded-[2px] bg-lp-brand" />On hand</span>
      <span className="flex items-center gap-1.5"><span className={cx('size-2 rounded-[2px]', CONSUMED_BG)} />Consumed</span>
    </span>
  );
}

export function StockStatus({ onHand, compact }: { onHand: number; compact?: boolean }) {
  return onHand > 0
    ? <Badge tone="ok" className={compact ? 'h-[20px] px-2' : undefined}><CircleCheck size={11} />In stock</Badge>
    : <Badge tone="bad" className={compact ? 'h-[20px] px-2' : undefined}><CircleSlash size={11} />Out of stock</Badge>;
}

export type SortDir = 'asc' | 'desc';
export function SortHead<K extends string>({ k, label, sort, onSort, className, tip }: { k: K; label: string; sort: { key: K; dir: SortDir }; onSort: (k: K) => void; className?: string; tip?: string }) {
  const on = sort.key === k;
  const btn = (
    <button type="button" onClick={() => onSort(k)} className={cx('inline-flex items-center gap-1 rounded-[3px] text-[12.5px] font-medium hover:text-lp-brand focus-visible:outline-2 focus-visible:outline-lp-brand', on && 'text-lp-brand')}>
      {label}
      {on ? (sort.dir === 'desc' ? <ArrowDown size={12} /> : <ArrowUp size={12} />) : <ArrowUpDown size={12} className="opacity-40" />}
    </button>
  );
  return (
    <th scope="col" aria-sort={on ? (sort.dir === 'desc' ? 'descending' : 'ascending') : 'none'} className={cx('whitespace-nowrap px-3 py-2.5 text-right', className)}>
      {tip ? <Tip label={tip}>{btn}</Tip> : btn}
    </th>
  );
}
export function nextSort<K extends string>(cur: { key: K; dir: SortDir }, k: K, textKey?: K): { key: K; dir: SortDir } {
  if (cur.key === k) return { key: k, dir: cur.dir === 'desc' ? 'asc' : 'desc' };
  return { key: k, dir: k === textKey ? 'asc' : 'desc' };
}

export const Num = ({ v, muted, className }: { v: number; muted?: boolean; className?: string }) => (
  <span className={cx('tabular-nums', muted ? 'text-lp-ink-2' : 'text-lp-ink', className)}>{fmt(v)}</span>
);

export function Chevron({ open, onClick, label }: { open: boolean; onClick: () => void; label: string }) {
  return (
    <button type="button" aria-label={label} aria-expanded={open} onClick={(e) => { e.stopPropagation(); onClick(); }}
      className="inline-flex size-[22px] shrink-0 items-center justify-center rounded-[4px] text-lp-ink-2 hover:bg-lp-surface-3 hover:text-lp-ink">
      <ChevronRight size={14} className={cx('transition-transform duration-150', open && 'rotate-90')} />
    </button>
  );
}

export function KindTag({ kind }: { kind: 'channel' | 'group' }) {
  return <span className="rounded-[3px] bg-lp-surface-3 px-1.5 py-[1px] text-[10.5px] font-semibold uppercase tracking-[0.04em] text-lp-ink-2">{kind === 'channel' ? 'Channel' : 'Group'}</span>;
}

export function Skeleton({ className }: { className?: string }) {
  return <span className={cx('block animate-pulse rounded-[4px] bg-lp-surface-3 motion-reduce:animate-none', className)} />;
}

/** One labelled figure in a compact metric strip. */
export function Figure({ label, value, tip, tone }: { label: string; value: React.ReactNode; tip?: string; tone?: 'brand' | 'muted' }) {
  const l = <span className={cx('text-[11.5px] text-lp-ink-2', tip && 'cursor-help')}>{label}</span>;
  return (
    <div className="flex min-w-0 flex-col gap-1">
      {tip ? <Tip label={tip}>{l}</Tip> : l}
      <span className={cx('text-[18px] font-semibold leading-none tabular-nums tracking-[-0.01em]', tone === 'brand' ? 'text-lp-brand' : 'text-lp-ink')}>{value}</span>
    </div>
  );
}

/** Panel header in the portal's numbered-section style: light-blue strip, step badge, title. */
export function PanelHead({ n, title, meta, aside, children }: { n: number; title: React.ReactNode; meta?: React.ReactNode; aside?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <header className="shrink-0 border-b border-lp-line">
      <div className="flex min-h-[60px] items-center gap-3 bg-[color-mix(in_srgb,var(--lp-brand-tint)_70%,var(--lp-surface))] px-5 py-2.5">
        <span className="flex size-[30px] shrink-0 items-center justify-center rounded-full bg-lp-brand-soft text-[13px] font-semibold text-lp-brand">{n}</span>
        <div className="min-w-0 flex-1">
          <h2 className="flex min-w-0 items-baseline gap-2 text-[16px] font-medium leading-tight text-lp-ink">{title}</h2>
          {meta && <p className="mt-0.5 truncate text-[12px] text-lp-ink-2">{meta}</p>}
        </div>
        {aside}
      </div>
      {children && <div className="border-t border-lp-line px-5 py-3">{children}</div>}
    </header>
  );
}

/** Checkbox as a bordered pill (portal "Send via" style). */
export function CheckPill({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className={cx('inline-flex h-[36px] shrink-0 cursor-pointer select-none items-center gap-2 rounded-[6px] border px-3 text-[13px] transition-colors',
      checked ? 'border-lp-brand bg-lp-brand-tint font-medium text-lp-ink' : 'border-lp-line bg-lp-surface text-lp-ink-2 hover:border-lp-line-strong')}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="size-[15px] cursor-pointer accent-[var(--lp-brand)]" />
      {label}
    </label>
  );
}

export const METRIC_TIPS = {
  added: 'Stock added to the member in this scope. Transfers, returns and adjustments mean Added is not always On hand + Consumed.',
  onHand: 'Quantity available right now.',
  consumed: 'Quantity consumed or activated.',
  share: 'Share of this product’s On hand within your viewing scope.',
  own: 'Held directly by this member.',
  team: 'Held by members below this one, not counting the member itself.',
  total: 'Own stock plus hierarchy stock. Each unit is counted once.',
};
