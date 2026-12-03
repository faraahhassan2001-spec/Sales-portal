// By Member: "What stock does this member, or their hierarchy, hold?"
import React, { useEffect, useMemo } from 'react';
import { ChevronDown, ChevronRight, PackageSearch, RotateCcw, Search, Users } from 'lucide-react';
import { Button, Check, Empty, Segmented, Select, Tip, cx } from '../notifications/ui';
import {
  CATEGORIES, LEVELS, PRODUCTS, HOLDINGS, node, own, split, descendants, ancestors, summarize, stockMembersUnder, trail, fmt,
  type Category, type Level, type Scope, type Holding,
} from './data';
import { Chevron, KindTag, METRIC_TIPS, Num, SearchBox, SortHead, StockStatus, Figure, nextSort, type SortDir } from './parts';
import { channelChoices, under } from './by-product';

export type StockMode = 'own' | 'team' | 'total';
export type StockSortKey = 'name' | 'code' | 'category' | 'added' | 'onHand' | 'consumed';

export interface MemberState {
  q: string;
  channel: string;
  level: Level | '';
  view: 'tree' | 'flat';
  onlyHolding: boolean;
  selected: string | null;
  expanded: string[] | null;
  mode: StockMode | null;
  pq: string;
  category: Category | '';
  hideZero: boolean;
  sort: { key: StockSortKey; dir: SortDir };
  breakdownOpen: boolean;
}
export const initialMemberState: MemberState = {
  q: '', channel: '', level: '', view: 'tree', onlyHolding: false, selected: null, expanded: null, mode: null,
  pq: '', category: '', hideZero: true, sort: { key: 'onHand', dir: 'desc' }, breakdownOpen: false,
};
export const memberFiltersApplied = (s: MemberState) => [s.q.trim(), s.channel, s.level, s.onlyHolding].filter(Boolean).length;

const has = (hay: string, q: string) => hay.toLowerCase().includes(q.trim().toLowerCase());
const ZERO: Holding = { added: 0, onHand: 0, consumed: 0 };

interface LRow { id: string; depth: number; total: number; hasKids: boolean; open: boolean; match: boolean }

export function ByMember({ scope, s, set, onViewHolders, loading }: { scope: Scope; s: MemberState; set: (p: Partial<MemberState>) => void; onViewHolders: (productId: string, memberId: string) => void; loading: boolean }) {
  const choices = useMemo(() => channelChoices(scope), [scope]);
  const filtering = !!(s.q.trim() || s.level);
  const matchQ = (id: string) => {
    const n = node(id);
    if (n.kind !== 'member') return false;
    if (s.q.trim() && !has(n.name, s.q) && !has(n.code, s.q)) return false;
    if (s.level && n.level !== s.level) return false;
    return true;
  };

  // Left list (tree or flat).
  const rows: LRow[] = useMemo(() => {
    const roots = s.channel ? [s.channel] : scope.roots;
    if (s.view === 'flat') {
      return [...scope.visible]
        .filter((id) => node(id).kind === 'member' && (!s.channel || under(id, s.channel)) && (!filtering || matchQ(id)))
        .map((id) => ({ id, depth: 0, total: own(scope, id).onHand, hasKids: false, open: false, match: filtering }))
        .filter((r) => !s.onlyHolding || r.total > 0)
        .sort((a, b) => b.total - a.total || node(a.id).name.localeCompare(node(b.id).name));
    }
    const info = new Map<string, { total: number; keep: boolean; match: boolean }>();
    const visit = (id: string): boolean => {
      const n = node(id);
      if (!scope.visible.has(id)) return false;
      let childKeep = false;
      for (const c of n.childIds) if (visit(c)) childKeep = true;
      const total = split(scope, id).total.onHand;
      const match = filtering && matchQ(id);
      const keep = (!s.onlyHolding || total > 0) && (filtering ? match || childKeep : true);
      info.set(id, { total, keep, match });
      return keep;
    };
    roots.forEach(visit);
    const expanded = new Set(s.expanded ?? roots);
    const out: LRow[] = [];
    const walk = (id: string, depth: number) => {
      const i = info.get(id);
      if (!i?.keep) return;
      const kids = node(id).childIds.filter((c) => info.get(c)?.keep);
      const open = kids.length > 0 && (filtering || expanded.has(id));
      out.push({ id, depth, total: i.total, hasKids: kids.length > 0, open, match: i.match });
      if (open) kids.sort((a, b) => info.get(b)!.total - info.get(a)!.total).forEach((c) => walk(c, depth + 1));
    };
    roots.forEach((r) => walk(r, 0));
    return out;
  }, [scope, s.view, s.q, s.level, s.channel, s.onlyHolding, s.expanded]); // eslint-disable-line react-hooks/exhaustive-deps

  // Members matching the filters, whether or not their branch is expanded.
  const memberCount = useMemo(() => [...scope.visible].filter((id) =>
    node(id).kind === 'member' && (!s.channel || under(id, s.channel)) && (!filtering || matchQ(id))
    && (!s.onlyHolding || (s.view === 'flat' ? own(scope, id) : split(scope, id).total).onHand > 0)).length,
  [scope, s.channel, s.q, s.level, s.onlyHolding, s.view]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keep a valid selection: default to the first member in the list.
  useEffect(() => {
    if (loading) return;
    const valid = s.selected && scope.visible.has(s.selected) && node(s.selected).kind === 'member';
    if (valid) return;
    const first = rows.find((r) => node(r.id).kind === 'member')?.id
      ?? [...scope.visible].find((id) => node(id).kind === 'member') ?? null;
    if (first !== s.selected) set({ selected: first, mode: null });
  }, [rows, scope, s.selected, loading]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = (id: string) => {
    const cur = new Set(s.expanded ?? (s.channel ? [s.channel] : scope.roots));
    if (cur.has(id)) cur.delete(id); else cur.add(id);
    set({ expanded: [...cur] });
  };
  const select = (id: string) => set({ selected: id, mode: null });
  const applied = memberFiltersApplied(s);
  const reset = () => set({ q: '', channel: '', level: '', onlyHolding: false, expanded: null });

  const onKeyNav = (e: React.KeyboardEvent<HTMLUListElement>) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const items = [...e.currentTarget.querySelectorAll<HTMLElement>('[data-row]')];
    const i = items.indexOf(document.activeElement as HTMLElement);
    const next = items[Math.max(0, Math.min(items.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))];
    if (next) { e.preventDefault(); next.focus(); }
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-4 @4xl:grid-cols-[minmax(300px,33%)_minmax(0,1fr)]">
        {/* member list */}
        <section aria-label="Members" className="flex max-h-[460px] min-h-0 flex-col overflow-hidden rounded-[8px] border border-lp-line bg-lp-surface @4xl:max-h-[calc(100vh-150px)]">
          <header className="flex flex-col gap-2 border-b border-lp-line px-4 py-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-baseline gap-2 text-[14px] font-semibold text-lp-ink">Members <span className="text-[12px] font-normal tabular-nums text-lp-ink-3">{loading ? '…' : memberCount}</span></h2>
              <Segmented size="sm" ariaLabel="View" value={s.view} onChange={(view) => set({ view })} options={[{ value: 'tree', label: 'Tree' }, { value: 'flat', label: 'Flat' }]} />
            </div>
            <SearchBox value={s.q} onChange={(q) => set({ q })} label="Search members" placeholder="Member name or code" />
            <div className="flex flex-wrap items-center gap-2">
              {choices.length > 1 && (
                <Select aria-label="Channel" value={s.channel} onChange={(e) => set({ channel: e.target.value, expanded: null })} className="h-[32px] w-auto min-w-0 flex-1 text-[12.5px]">
                  <option value="">All channels</option>
                  {choices.map((c) => <option key={c.id} value={c.id}>{c.depth ? `— ${c.label}` : c.label}</option>)}
                </Select>
              )}
              <Select aria-label="Level" value={s.level} onChange={(e) => set({ level: e.target.value as Level | '' })} className="h-[32px] w-auto min-w-0 flex-1 text-[12.5px]">
                <option value="">Any level</option>
                {LEVELS.map((l) => <option key={l}>{l}</option>)}
              </Select>
            </div>
            <div className="flex items-center justify-between gap-2">
              <Check checked={s.onlyHolding} onChange={(v) => set({ onlyHolding: v })} label="Only holding stock" />
              {applied > 0 && <Button size="sm" variant="ghost" icon={<RotateCcw size={13} />} onClick={reset}>Reset ({applied})</Button>}
            </div>
          </header>
          <ul role="tree" aria-label="Members" onKeyDown={onKeyNav} className="lp-scroll min-h-0 flex-1 overflow-y-auto py-1">
            {loading ? Array.from({ length: 8 }, (_, i) => (
              <li key={i} className="flex items-center justify-between px-4 py-2.5"><span className="h-3.5 w-1/2 animate-pulse rounded bg-lp-surface-3" /><span className="h-3.5 w-10 animate-pulse rounded bg-lp-surface-3" /></li>
            )) : rows.length === 0 ? (
              <Empty icon={<Search size={18} />} title="No matching members" action={applied > 0 ? <Button onClick={reset}>Clear filters</Button> : undefined}>Try a different name, code or filter.</Empty>
            ) : rows.map((r) => {
              const n = node(r.id);
              const isMember = n.kind === 'member';
              const on = s.selected === r.id;
              const act = () => (isMember ? select(r.id) : r.hasKids && toggle(r.id));
              return (
                <li key={r.id} role="treeitem" aria-selected={isMember ? on : undefined} aria-expanded={r.hasKids && s.view === 'tree' ? r.open : undefined} aria-level={r.depth + 1}
                  data-row tabIndex={0} onClick={act}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); act(); }
                    if (e.key === 'ArrowRight' && r.hasKids && !r.open) { e.preventDefault(); toggle(r.id); }
                    if (e.key === 'ArrowLeft' && r.hasKids && r.open) { e.preventDefault(); toggle(r.id); }
                  }}
                  className={cx('relative flex cursor-pointer items-center gap-1.5 py-[7px] pr-4 outline-none transition-colors focus-visible:bg-lp-brand-tint',
                    on ? 'bg-lp-brand-tint' : 'hover:bg-lp-surface-2', r.match && !on && 'bg-[color-mix(in_srgb,var(--lp-warn)_9%,var(--lp-surface))]')}
                  style={{ paddingLeft: 10 + r.depth * 16 }}>
                  {on && <span aria-hidden className="absolute inset-y-0 left-0 w-[3px] bg-lp-brand" />}
                  {s.view === 'tree' && (r.hasKids ? <Chevron open={r.open} onClick={() => toggle(r.id)} label={`${r.open ? 'Collapse' : 'Expand'} ${n.name}`} /> : <span className="w-[22px] shrink-0" />)}
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5">
                      <span className={cx('truncate text-[13px]', isMember ? (on ? 'font-semibold text-lp-ink' : 'text-lp-ink') : 'font-semibold text-lp-ink')}>{n.name}</span>
                      {!isMember && <KindTag kind={n.kind as 'channel' | 'group'} />}
                    </span>
                    {isMember && <span className="block truncate text-[11px] text-lp-ink-3"><span className="tabular-nums">{n.code}</span> · {n.level}{s.view === 'flat' ? ` · ${node(n.channelId).name}` : ''}</span>}
                  </span>
                  <Tip label={s.view === 'tree' ? 'On hand, including hierarchy' : 'On hand, own stock'}>
                    <span className={cx('shrink-0 text-[12.5px] tabular-nums', r.total ? 'text-lp-ink' : 'text-lp-ink-3')}>{fmt(r.total)}</span>
                  </Tip>
                </li>
              );
            })}
          </ul>
        </section>

        {/* member detail */}
        <section aria-label="Member stock" className="flex min-h-[460px] min-w-0 flex-col overflow-hidden rounded-[8px] border border-lp-line bg-lp-surface @4xl:max-h-[calc(100vh-150px)]">
          {s.selected && scope.visible.has(s.selected) ? (
            <MemberDetail key={s.selected} scope={scope} id={s.selected} s={s} set={set} onViewHolders={onViewHolders} loading={loading} />
          ) : (
            <Empty icon={<Users size={18} />} title={loading ? 'Loading…' : 'Select a member'}>{loading ? '' : 'Pick a member on the left to see the stock they hold.'}</Empty>
          )}
        </section>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- right panel
function MemberDetail({ scope, id, s, set, onViewHolders, loading }: { scope: Scope; id: string; s: MemberState; set: (p: Partial<MemberState>) => void; onViewHolders: (productId: string, memberId: string) => void; loading: boolean }) {
  const n = node(id);
  const hasTeam = descendants(id).some((d) => scope.visible.has(d) && node(d).kind === 'member');
  const mode: StockMode = s.mode ?? (hasTeam ? 'total' : 'own');
  const effMode: StockMode = hasTeam ? mode : 'own';
  const members = useMemo(() => stockMembersUnder(scope, id, effMode), [scope, id, effMode]);
  const sum = useMemo(() => summarize(members), [members]);
  const path = trail(scope, id);

  const products = useMemo(() => {
    const list = PRODUCTS.map((p) => {
      let h = ZERO;
      for (const m of members) { const v = HOLDINGS[m]?.[p.id]; if (v) h = { added: h.added + v.added, onHand: h.onHand + v.onHand, consumed: h.consumed + v.consumed }; }
      return { p, h };
    }).filter(({ p, h }) => {
      if (s.category && p.category !== s.category) return false;
      if (s.pq.trim() && !has(p.name, s.pq) && !has(p.code, s.pq)) return false;
      if (s.hideZero && h.onHand === 0) return false;
      if (!s.hideZero && h.added === 0 && h.onHand === 0 && h.consumed === 0) return false;
      return true;
    });
    const { key, dir } = s.sort;
    const sign = dir === 'asc' ? 1 : -1;
    return list.sort((a, b) => {
      let d = 0;
      if (key === 'name') d = a.p.name.localeCompare(b.p.name);
      else if (key === 'code') d = a.p.code.localeCompare(b.p.code);
      else if (key === 'category') d = a.p.category.localeCompare(b.p.category);
      else d = a.h[key] - b.h[key];
      return sign * d || a.p.name.localeCompare(b.p.name);
    });
  }, [members, s.pq, s.category, s.hideZero, s.sort]);

  const children = useMemo(() => n.childIds.filter((c) => scope.visible.has(c)).map((c) => ({ id: c, ...split(scope, c) }))
    .sort((a, b) => b.total.onHand - a.total.onHand), [scope, n]);
  const productFilters = [s.pq.trim(), s.category, !s.hideZero].filter(Boolean).length;
  const resetProducts = () => set({ pq: '', category: '', hideZero: true });
  const onSort = (k: StockSortKey) => set({ sort: nextSort(s.sort, k, k === 'name' || k === 'code' || k === 'category' ? k : undefined) });
  const ownOnly = split(scope, id);

  return (
    <>
      <header className="border-b border-lp-line px-5 py-4">
        {path.length > 1 && (
          <nav aria-label="Hierarchy path" className="mb-1.5 flex flex-wrap items-center gap-1 text-[11.5px] text-lp-ink-3">
            {path.slice(0, -1).map((p, i, a) => <React.Fragment key={i}><span className={i === a.length - 1 ? 'text-lp-ink-2' : undefined}>{p}</span>{i < a.length - 1 && <ChevronRight size={11} aria-hidden />}</React.Fragment>)}
          </nav>
        )}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-[17px] font-semibold leading-tight text-lp-ink">{n.name}</h2>
            <p className="mt-1 flex flex-wrap items-center gap-2 text-[12px] text-lp-ink-2">
              <span className="tabular-nums">{n.code}</span><span aria-hidden className="text-lp-line-strong">·</span><span>{n.level}</span>
              {n.wholesale && <><span aria-hidden className="text-lp-line-strong">·</span><span>{n.wholesale}</span></>}
              <span aria-hidden className="text-lp-line-strong">·</span><span>{node(n.channelId).name}</span>
            </p>
          </div>
          {hasTeam && (
            <Segmented ariaLabel="Stock to show" value={mode} onChange={(m) => set({ mode: m })}
              options={[{ value: 'own', label: 'Own' }, { value: 'team', label: 'Hierarchy' }, { value: 'total', label: 'Total' }]} />
          )}
        </div>
        <p className="mt-2 text-[12px] text-lp-ink-3">
          {effMode === 'own' ? METRIC_TIPS.own : effMode === 'team' ? METRIC_TIPS.team : METRIC_TIPS.total}
          {hasTeam && effMode === 'total' && <> Own <b className="font-semibold tabular-nums text-lp-ink-2">{fmt(ownOnly.own.onHand)}</b> · Hierarchy <b className="font-semibold tabular-nums text-lp-ink-2">{fmt(ownOnly.team.onHand)}</b> on hand.</>}
        </p>
        <div className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 @2xl:grid-cols-5">
          <Figure label="Added" value={fmt(sum.added)} tip={METRIC_TIPS.added} />
          <Figure label="On hand" value={fmt(sum.onHand)} tone="brand" tip={METRIC_TIPS.onHand} />
          <Figure label="Consumed" value={fmt(sum.consumed)} tip={METRIC_TIPS.consumed} />
          <Figure label="Products in stock" value={fmt(sum.productsInStock)} />
          {effMode !== 'own' && <Figure label="Members holding" value={<>{fmt(sum.holding)}<span className="ml-1 text-[12px] font-normal text-lp-ink-3">of {fmt(sum.members)}</span></>} />}
        </div>
      </header>

      <div className="lp-scroll min-h-0 flex-1 overflow-y-auto">
        {/* hierarchy breakdown */}
        {children.length > 0 && (
          <div className="border-b border-lp-line px-5 py-3">
            <button type="button" aria-expanded={s.breakdownOpen} onClick={() => set({ breakdownOpen: !s.breakdownOpen })} className="flex w-full items-center justify-between gap-2 rounded-[4px] text-left">
              <span className="text-[13px] font-semibold text-lp-ink">Hierarchy stock breakdown <span className="font-normal text-lp-ink-3">· {children.length} direct {children.length === 1 ? 'report' : 'reports'}</span></span>
              <ChevronDown size={15} className={cx('text-lp-ink-2 transition-transform', !s.breakdownOpen && '-rotate-90')} />
            </button>
            {s.breakdownOpen && (
              <table className="mt-2 w-full text-[12.5px]">
                <thead><tr className="text-[11.5px] text-lp-ink-2"><th className="py-1 text-left font-medium">Member</th><th className="py-1 text-right font-medium">Own</th><th className="py-1 text-right font-medium">Hierarchy</th><th className="py-1 text-right font-medium">Total on hand</th><th className="py-1 text-right font-medium">Consumed</th></tr></thead>
                <tbody>
                  {children.map((c) => (
                    <tr key={c.id} className="cursor-pointer hover:bg-lp-surface-2" onClick={() => set({ selected: c.id, mode: null, expanded: [...new Set([...(s.expanded ?? scope.roots), ...ancestors(c.id)])] })}>
                      <td className="border-t border-lp-line py-1.5 pr-2"><button type="button" className="text-left font-medium text-lp-brand hover:underline">{node(c.id).name}</button> <span className="text-[11px] text-lp-ink-3">{node(c.id).level}</span></td>
                      <td className="border-t border-lp-line py-1.5 text-right"><Num v={c.own.onHand} muted /></td>
                      <td className="border-t border-lp-line py-1.5 text-right"><Num v={c.team.onHand} muted /></td>
                      <td className="border-t border-lp-line py-1.5 text-right"><Num v={c.total.onHand} className="font-semibold" /></td>
                      <td className="border-t border-lp-line py-1.5 text-right"><Num v={c.total.consumed} muted /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* product filters */}
        <div className="flex flex-wrap items-center gap-2 px-5 pb-2 pt-3">
          <SearchBox value={s.pq} onChange={(pq) => set({ pq })} label="Search products" placeholder="Product name or code" className="min-w-[180px] flex-1" />
          <Select aria-label="Category" value={s.category} onChange={(e) => set({ category: e.target.value as Category | '' })} className="w-auto min-w-[150px]">
            <option value="">All categories</option>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </Select>
          <Check checked={s.hideZero} onChange={(v) => set({ hideZero: v })} label="Hide zero stock" />
          {productFilters > 0 && <Button size="sm" variant="ghost" icon={<RotateCcw size={13} />} onClick={resetProducts}>Reset</Button>}
        </div>

        {loading ? (
          <div className="flex flex-col gap-2 px-5 py-3">{Array.from({ length: 5 }, (_, i) => <span key={i} className="h-8 animate-pulse rounded bg-lp-surface-3" />)}</div>
        ) : products.length === 0 ? (
          sum.onHand === 0 && sum.added === 0 && productFilters === 0
            ? <Empty icon={<PackageSearch size={18} />} title="No stock available">{effMode === 'own' && hasTeam ? 'This member holds no stock directly. Switch to Hierarchy or Total to see stock held below them.' : 'There is no stock recorded for this member in the selected scope.'}</Empty>
            : <Empty icon={<PackageSearch size={18} />} title="No matching products" action={productFilters > 0 ? <Button onClick={resetProducts}>Clear filters</Button> : undefined}>{productFilters > 0 ? 'Try adjusting your search or filters.' : 'All products are out of stock. Turn off “Hide zero stock” to see them.'}</Empty>
        ) : (
          <div className="overflow-x-auto px-2 pb-3">
            <table className="w-full min-w-[680px] border-separate border-spacing-0 text-[12.5px]">
              <thead className="sticky top-0 z-10">
                <tr className="bg-lp-head text-lp-ink">
                  <SortHead k="name" label="Product" sort={s.sort} onSort={onSort} className="rounded-l-[4px] !text-left pl-3" />
                  <SortHead k="code" label="Code" sort={s.sort} onSort={onSort} className="!text-left" />
                  <SortHead k="category" label="Category" sort={s.sort} onSort={onSort} className="!text-left" />
                  <SortHead k="added" label="Added" sort={s.sort} onSort={onSort} tip={METRIC_TIPS.added} />
                  <SortHead k="onHand" label="On hand" sort={s.sort} onSort={onSort} tip={METRIC_TIPS.onHand} />
                  <SortHead k="consumed" label="Consumed" sort={s.sort} onSort={onSort} tip={METRIC_TIPS.consumed} />
                  <th scope="col" className="whitespace-nowrap px-3 py-2.5 text-left font-medium">Status</th>
                  <th scope="col" className="w-[40px] rounded-r-[4px]"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {products.map(({ p, h }) => (
                  <tr key={p.id} className="group hover:bg-lp-surface-2">
                    <td className="border-b border-lp-line py-2 pl-3 pr-3 font-medium text-lp-ink">{p.name}</td>
                    <td className="border-b border-lp-line px-3 py-2 tabular-nums text-lp-ink-2">{p.code}</td>
                    <td className="border-b border-lp-line px-3 py-2 text-lp-ink-2">{p.category}</td>
                    <td className="border-b border-lp-line px-3 py-2 text-right"><Num v={h.added} muted /></td>
                    <td className="border-b border-lp-line px-3 py-2 text-right"><Num v={h.onHand} className="font-semibold" /></td>
                    <td className="border-b border-lp-line px-3 py-2 text-right"><Num v={h.consumed} muted /></td>
                    <td className="border-b border-lp-line px-3 py-2"><StockStatus onHand={h.onHand} compact /></td>
                    <td className="border-b border-lp-line px-2 py-1.5 text-right">
                      <Tip label="View holders">
                        <button type="button" aria-label={`View holders of ${p.name}`} onClick={() => onViewHolders(p.id, id)}
                          className="inline-flex size-[28px] items-center justify-center rounded-[4px] text-lp-brand opacity-0 transition-opacity hover:bg-lp-brand-soft focus-visible:opacity-100 group-hover:opacity-100">
                          <Users size={15} />
                        </button>
                      </Tip>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
