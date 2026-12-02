// Shared long-form layout (SalesPoint style): a tab strip that jumps to
// sections, and numbered collapsible section cards with a light-blue header.
import React from 'react';
import { ChevronDown, type LucideIcon } from 'lucide-react';
import type { TabIconPair } from './tab-icons';

export interface SectionTab<K extends string> {
  key: K;
  label: string;
  Icon: LucideIcon;
  /** Small status mark after the label (error count, check…). */
  status?: React.ReactNode;
  /** Outline/solid pair: outline at rest, solid on hover and when selected. Replaces Icon. */
  icons?: TabIconPair;
}

export function SectionTabs<K extends string>({ items, active, onSelect, className = '' }: { items: SectionTab<K>[]; active: K; onSelect: (k: K) => void; className?: string }) {
  // One line that scrolls sideways: wheel scrolls it, the active tab is kept in view,
  // and the edges fade when there is more to scroll to.
  const ref = React.useRef<HTMLDivElement>(null);
  const [edge, setEdge] = React.useState({ left: false, right: false });
  const measure = React.useCallback(() => {
    const el = ref.current; if (!el) return;
    setEdge({ left: el.scrollLeft > 2, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 2 });
  }, []);
  React.useEffect(() => {
    measure();
    const el = ref.current; if (!el) return;
    const ro = new ResizeObserver(measure); ro.observe(el);
    const onWheel = (e: WheelEvent) => {
      if (el.scrollWidth <= el.clientWidth || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      e.preventDefault(); el.scrollLeft += e.deltaY;
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => { ro.disconnect(); el.removeEventListener('wheel', onWheel); };
  }, [measure]);
  React.useEffect(() => {
    const el = ref.current; const btn = el?.querySelector<HTMLElement>('[aria-current="true"]');
    if (!el || !btn) return;
    const l = btn.offsetLeft - 8, r = btn.offsetLeft + btn.offsetWidth + 8;
    if (l < el.scrollLeft) el.scrollTo({ left: l, behavior: 'smooth' });
    else if (r > el.scrollLeft + el.clientWidth) el.scrollTo({ left: r - el.clientWidth, behavior: 'smooth' });
  }, [active]);
  const fade = edge.left && edge.right ? 'linear-gradient(to right, transparent, #000 28px, #000 calc(100% - 28px), transparent)'
    : edge.right ? 'linear-gradient(to right, #000 calc(100% - 28px), transparent)'
    : edge.left ? 'linear-gradient(to right, transparent, #000 28px)' : undefined;
  return (
    <nav aria-label="Form sections" className={`rounded-[8px] border border-lp-line bg-lp-surface p-1.5 ${className}`}>
      <div ref={ref} onScroll={measure} style={fade ? { maskImage: fade, WebkitMaskImage: fade } : undefined} className="flex gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {items.map(({ key, label, Icon, status, icons }) => (
        <button
          key={key}
          type="button"
          onClick={() => onSelect(key)}
          aria-current={active === key ? 'true' : undefined}
          className={`group flex h-[40px] shrink-0 items-center gap-2 whitespace-nowrap rounded-[6px] px-3.5 text-[14px] transition-colors ${active === key ? 'bg-lp-brand-soft font-medium text-lp-brand' : 'text-lp-ink-2 hover:bg-lp-brand-tint hover:text-lp-ink'}`}
        >
          {icons ? (
            <span aria-hidden className="relative size-[18px] shrink-0">
              <icons.outline style={{ fontSize: 18 }} className={`absolute inset-0 ${active === key ? 'opacity-0' : 'group-hover:opacity-0'}`} />
              <icons.solid style={{ fontSize: 18 }} className={`absolute inset-0 ${active === key ? '' : 'opacity-0 group-hover:opacity-100'}`} />
            </span>
          ) : <Icon size={16} />}
          {label}
          {status}
        </button>
      ))}
      </div>
    </nav>
  );
}

interface FormSectionProps {
  n: number;
  title: string;
  /** Muted line at the top of the body. */
  description?: React.ReactNode;
  open: boolean;
  onToggle: () => void;
  /** Extra content in the header, before the chevron (counts, status). */
  aside?: React.ReactNode;
  id?: string;
  sectionRef?: React.Ref<HTMLElement>;
  /** Fires when focus leaves the section (used to reveal validation after a first pass). */
  onLeave?: () => void;
  children: React.ReactNode;
}

export function FormSection({ n, title, description, open, onToggle, aside, id, sectionRef, onLeave, children }: FormSectionProps) {
  return (
    <section
      id={id}
      ref={sectionRef}
      onBlur={onLeave ? (e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) onLeave(); } : undefined}
      className="scroll-mt-[76px] overflow-hidden rounded-[8px] border border-lp-line bg-lp-surface"
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex h-[60px] w-full items-center gap-3 bg-[color-mix(in_srgb,var(--lp-brand-tint)_70%,var(--lp-surface))] px-5 text-left transition-colors hover:bg-lp-brand-tint"
      >
        <span className="flex size-[30px] shrink-0 items-center justify-center rounded-full bg-lp-brand-soft text-[13px] font-semibold text-lp-brand">{n}</span>
        <span className="flex-1 text-[16px] font-medium text-lp-ink">{title}</span>
        {aside}
        <ChevronDown size={18} className={`shrink-0 text-lp-ink-2 transition-transform duration-200 ${open ? '' : '-rotate-90'}`} />
      </button>
      {open && (
        <div className="border-t border-lp-line p-5">
          {description && <p className="-mt-1 mb-4 text-[12.5px] leading-snug text-lp-ink-3">{description}</p>}
          {children}
        </div>
      )}
    </section>
  );
}
