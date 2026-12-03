// By Product: "Who holds this product, and how much?"
import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, ChevronDown, PackageSearch, RotateCcw, Users, X } from 'lucide-react';
import { Button, Check, Empty, Segmented, Select, Tip, cx } from '../notifications/ui';
import {
  CATEGORIES, LEVELS, PRODUCTS, node, own, split, descendants, ancestors, productTotals, fmt, pctFmt,
  type Category, type Level, type Scope, type Holding,
} from './data';
import { Chevron, KindTag, Legend, METRIC_TIPS, Num, SearchBox, SortHead, StackBar, StockStatus, Figure, nextSort, type SortDir } from './parts';

export type ProductSort = 'onhand-desc' | 'onhand-asc' | 'consumed-desc' | 'name-asc' | 'name-desc';
export type MemberSortKey = 'name' | 'added' | 'onHand' | 'consumed' | 'share';

export interface ProductState {
  q: string;
  category: Category | '';
  channel: string;
  hideZero: boolean;
  sort: ProductSort;
  selected: string | null;
  mq: string;
  level: Level | '';
  view: 'tree' | 'flat';
  onlyHolding: boolean;
  breakdown: string;
  breakdownOpen: boolean;
  tableSort: { key: MemberSortKey; dir: SortDir };
  expanded: string[] | null;
  member: string | null;
}
export const initialProductState: ProductState = {
  q: '', category: '', channel: '', hideZero: true, sort: 'onhand-desc', selected: null,
  mq: '', level: '', view: 'tree', onlyHolding: true, breakdown: '', breakdownOpen: true,
  tableSort: { key: 'onHand', dir: 'desc' }, expanded: null, member: null,
};
export const productFiltersApplied = (s: ProductState) => [s.q.trim(), s.category, s.channel, !s.hideZero].filter(Boolean).length;

const has = (hay: string, q: string) => hay.toLowerCase().includes(q.trim().toLowerCase());
export const under = (id: string, root: string) => id === root || ancestors(id).includes(root);

/** Channel and group nodes the viewer can pick from (only where scoped stock exists). */
export function channelChoices(scope: Scope): { id: string; label: string; depth: number }[] {
  const out: { id: string; label: string; depth: number }[] = [];
  const chans = [...new Set([...scope.stock].map((id) => node(id).channelId))];
  for (const c of chans) {
    out.push({ id: c, label: node(c).name, depth: 0 });
    for (const g of node(c).childIds) if (node(g).kind === 'group' && [...scope.stock].some((id) => under(id, g))) out.push({ id: g, label: node(g).name, depth: 1 });
  }
  return out;
}

export function ByProduct({ scope, s, set, onViewMember, loading }: { scope: Scope; s: ProductState; set: (p: Partial<ProductState>) => void; onViewMember: (id: string) => void; loading: boolean }) {
  // Members whose stock counts for this mode (scope ∩ channel filter).
  const pool = useMemo(() => [...scope.stock].filter((id) => !s.channel || under(id, s.channel)), [scope, s.channel]);
  const totals = useMemo(() => productTotals(pool), [pool]);
  const products = useMemo(() => {
    const list = PRODUCTS.filter((p) => {
      const t = totals.get(p.id)!;
      if (s.category && p.category !== s.category) return false;
      if (s.q.trim() && !has(p.name, s.q) && !has(p.code, s.q)) return false;
      if (s.hideZero && t.onHand === 0) return false;
      return true;
    });
    const t = (id: string) => totals.get(id)!;
    const by: Record<ProductSort, (a: typeof list[0], b: typeof list[0]) => number> = {
      'onhand-desc': (a, b) => t(b.id).onHand - t(a.id).onHand || a.name.localeCompare(b.name),
      'onhand-asc': (a, b) => t(a.id).onHand - t(b.id).onHand || a.name.localeCompare(b.name),
      'consumed-desc': (a, b) => t(b.id).consumed - t(a.id).consumed || a.name.localeCompare(b.name),
      'name-asc': (a, b) => a.name.localeCompare(b.name),
      'name-desc': (a, b) => b.name.localeCompare(a.name),
    };
    return list.sort(by[s.sort]);
  }, [totals, s.category, s.q, s.hideZero, s.sort]);

  // Keep a valid selection: first remaining product when the current one is filtered out.
  useEffect(() => {
    if (!products.length) { if (s.selected !== null) set({ selected: null }); return; }
    if (!s.selected || !products.some((p) => p.id === s.selected)) set({ selected: products[0].id, member: null, breakdown: '' });
  }, [products, s.selected]); // eslint-disable-line react-hooks/exhaustive-deps

  const applied = productFiltersApplied(s);
  const reset = () => set({ q: '', category: '', channel: '', hideZero: true, sort: 'onhand-desc' });
  const product = PRODUCTS.find((p) => p.id === s.selected) ?? null;
  const choices = useMemo(() => channelChoices(scope), [scope]);

  return (
    <div className="flex flex-col gap-3">
      {/* mode filters */}
      <div className="flex flex-wrap items-center gap-2">
        <SearchBox value={s.q} onChange={(q) => set({ q })} label="Search products" placeholder="Search products by name or code" className="w-full @2xl:w-[300px]" />
        <Select aria-label="Category" value={s.category} onChange={(e) => set({ category: e.target.value as Category | '' })} className="w-auto min-w-[150px]">
          <option value="">All categories</option>
          {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </Select>
        {choices.length > 1 && (
          <Select aria-label="Channel" value={s.channel} onChange={(e) => set({ channel: e.target.value, breakdown: '' })} className="w-auto min-w-[150px]">
            <option value="">All channels</option>
            {choices.map((c) => <option key={c.id} value={c.id}>{c.depth ? `— ${c.label}` : c.label}</option>)}
          </Select>
        )}
        <span className="flex h-[36px] items-center rounded-[4px] border border-lp-line bg-lp-surface px-3"><Check checked={s.hideZero} onChange={(v) => set({ hideZero: v })} label="Hide zero stock" /></span>
        {applied > 0 && <Button variant="ghost" icon={<RotateCcw size={14} />} onClick={reset}>Reset filters <span className="tabular-nums text-lp-ink-3">({applied})</span></Button>}
      </div>

      <div className="grid gap-4 @4xl:grid-cols-[minmax(300px,33%)_minmax(0,1fr)]">
        {/* products */}
        <section aria-label="Products" className="flex max-h-[420px] min-h-0 flex-col overflow-hidden rounded-[8px] border border-lp-line bg-lp-surface @4xl:max-h-[calc(100vh-150px)]">
          <header className="flex flex-wrap items-center justify-between gap-2 border-b border-lp-line px-4 py-3">
            <h2 className="flex items-baseline gap-2 text-[14px] font-semibold text-lp-ink">Products <span className="text-[12px] font-normal tabular-nums text-lp-ink-3">{loading ? '…' : products.length}</span></h2>
            <Select aria-label="Sort products" value={s.sort} onChange={(e) => set({ sort: e.target.value as ProductSort })} className="h-[30px] w-auto py-0 pl-2.5 text-[12px]">
              <option value="onhand-desc">On hand: highest first</option>
              <option value="onhand-asc">On hand: lowest first</option>
              <option value="consumed-desc">Consumed: highest first</option>
              <option value="name-asc">Name: A–Z</option>
              <option value="name-desc">Name: Z–A</option>
            </Select>
          </header>
          <div className="flex items-center justify-between border-b border-lp-line bg-lp-surface-2 px-4 py-1.5"><Legend /><span className="text-[11px] text-lp-ink-3">On hand · Consumed</span></div>
          <ul className="lp-scroll min-h-0 flex-1 overflow-y-auto" role="listbox" aria-label="Products">
            {loading ? Array.from({ length: 6 }, (_, i) => (
              <li key={i} className="flex flex-col gap-2 border-b border-lp-line px-4 py-3"><span className="flex justify-between"><span className="h-3.5 w-1/2 animate-pulse rounded bg-lp-surface-3" /><span className="h-3.5 w-16 animate-pulse rounded bg-lp-surface-3" /></span><span className="h-1.5 w-full animate-pulse rounded bg-lp-surface-3" /></li>
            )) : products.length === 0 ? (
              <Empty icon={<PackageSearch size={18} />} title="No matching products" action={applied > 0 ? <Button onClick={reset}>Clear filters</Button> : undefined}>Try adjusting your search or filters.</Empty>
            ) : products.map((p) => {
              const t = totals.get(p.id)!;
              const on = p.id === s.selected;
              return (
                <li key={p.id} role="option" aria-selected={on} tabIndex={0}
                  onClick={() => set({ selected: p.id, member: null, breakdown: '' })}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); set({ selected: p.id, member: null, breakdown: '' }); } }}
                  className={cx('relative flex cursor-pointer flex-col gap-2 border-b border-lp-line px-4 py-3 outline-none transition-colors focus-visible:bg-lp-brand-tint', on ? 'bg-lp-brand-tint' : 'hover:bg-lp-surface-2')}>
                  {on && <span aria-hidden className="absolute inset-y-0 left-0 w-[3px] bg-lp-brand" />}
                  <span className="flex items-start justify-between gap-3">
                    <span className="min-w-0">
                      <span className={cx('block truncate text-[13px]', on ? 'font-semibold text-lp-ink' : 'font-medium text-lp-ink')}>{p.name}</span>
                      <span className="mt-0.5 flex items-center gap-2 text-[11.5px] text-lp-ink-3"><span className="tabular-nums">{p.code}</span>{t.onHand === 0 && <StockStatus onHand={0} compact />}</span>
                    </span>
                    <span className="flex shrink-0 items-baseline gap-3 text-[13px]">
                      <Num v={t.onHand} className="font-semibold" />
                      <Num v={t.consumed} muted className="min-w-[44px] text-right text-[12px]" />
                    </span>
                  </span>
                  <StackBar onHand={t.onHand} consumed={t.consumed} />
                </li>
              );
            })}
          </ul>
        </section>

        {/* who holds it */}
        <section aria-label="Who holds it" className="flex min-h-[420px] min-w-0 flex-col overflow-hidden rounded-[8px] border border-lp-line bg-lp-surface @4xl:max-h-[calc(100vh-150px)]">
          {product ? (
            <Holders key={product.id} scope={scope} pool={pool} productId={product.id} s={s} set={set} onViewMember={onViewMember} loading={loading} />
          ) : (
            <Empty icon={<PackageSearch size={18} />} title={loading ? 'Loading…' : 'Select a product'}>{loading ? '' : 'Pick a product on the left to see who holds it.'}</Empty>
          )}
        </section>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- right panel
interface Row { id: string; depth: number; own: Holding; team: Holding; total: Holding; kids: number; match: boolean; hasKids: boolean; open: boolean }

function Holders({ scope, pool, productId, s, set, onViewMember, loading }: { scope: Scope; pool: string[]; productId: string; s: ProductState; set: (p: Partial<ProductState>) => void; onViewMember: (id: string) => void; loading: boolean }) {
  const product = PRODUCTS.find((p) => p.id === productId)!;
  const only = useMemo(() => new Set([productId]), [productId]);
  const poolSet = useMemo(() => new Set(pool), [pool]);
  const t = productTotals(pool).get(productId)!;

  // Channel breakdown over the pool.
  const breakdown = useMemo(() => {
    const out: { id: string; depth: number; onHand: number; consumed: number }[] = [];
    for (const c of channelChoices(scope)) {
      if (s.channel && !under(c.id, s.channel) && !under(s.channel, c.id)) continue;
      let onHand = 0, consumed = 0;
      for (const id of pool) if (under(id, c.id)) { const h = own(scope, id, only); onHand += h.onHand; consumed += h.consumed; }
      out.push({ id: c.id, depth: c.depth, onHand, consumed });
    }
    return out;
  }, [scope, pool, only, s.channel]);

  const matchQ = (id: string) => {
    const n = node(id);
    if (s.mq.trim() && !has(n.name, s.mq) && !has(n.code, s.mq)) return false;
    if (s.level && n.level !== s.level) return false;
    return true;
  };
  const filtering = !!(s.mq.trim() || s.level);
  const shareOf = (v: number) => (t.onHand ? v / t.onHand : 0);

  const sortVal = (r: { own: Holding; total: Holding; id: string }, flat: boolean) => {
    const h = flat ? r.own : r.total;
    switch (s.tableSort.key) {
      case 'added': return h.added;
      case 'consumed': return h.consumed;
      case 'share': case 'onHand': return h.onHand;
      default: return 0;
    }
  };
  const cmp = (flat: boolean) => (a: Row, b: Row) => {
    if (s.tableSort.key === 'name') { const r = node(a.id).name.localeCompare(node(b.id).name); return s.tableSort.dir === 'asc' ? r : -r; }
    const d = sortVal(a, flat) - sortVal(b, flat);
    return (s.tableSort.dir === 'asc' ? d : -d) || node(a.id).name.localeCompare(node(b.id).name);
  };

  const rows: Row[] = useMemo(() => {
    if (s.view === 'flat') {
      return pool
        .filter((id) => (!s.breakdown || under(id, s.breakdown)) && matchQ(id))
        .map((id) => { const o = own(scope, id, only); return { id, depth: 0, own: o, team: o, total: o, kids: 0, match: filtering, hasKids: false, open: false }; })
        .filter((r) => (s.onlyHolding ? r.own.onHand > 0 : r.own.added > 0 || r.own.onHand > 0 || r.own.consumed > 0))
        .sort(cmp(true));
    }
    const roots = s.breakdown ? [s.breakdown] : s.channel ? [s.channel] : scope.roots;
    const info = new Map<string, { sp: ReturnType<typeof split>; keep: boolean; match: boolean }>();
    const visit = (id: string): boolean => {
      const n = node(id);
      if (!scope.visible.has(id) && n.kind === 'member') return false;
      const sp = split(scope, id, only);
      let childKeep = false;
      for (const c of n.childIds) if (visit(c)) childKeep = true;
      const match = filtering && n.kind === 'member' && matchQ(id);
      const holdsOk = !s.onlyHolding || sp.total.onHand > 0;
      const keep = holdsOk && (filtering ? match || childKeep : true);
      info.set(id, { sp, keep, match });
      return keep;
    };
    roots.forEach(visit);
    const expanded = new Set(s.expanded ?? roots);
    const out: Row[] = [];
    const walk = (id: string, depth: number) => {
      const i = info.get(id);
      if (!i?.keep) return;
      const kids = node(id).childIds.filter((c) => info.get(c)?.keep);
      // While filtering, open the path to every match.
      const open = filtering ? kids.length > 0 && kids.some((c) => info.get(c)!.keep) : expanded.has(id);
      out.push({ id, depth, own: i.sp.own, team: i.sp.team, total: i.sp.total, kids: node(id).childIds.length, match: i.match, hasKids: kids.length > 0, open });
      if (open) {
        const childRows = kids.map((c) => ({ id: c, total: info.get(c)!.sp.total, own: info.get(c)!.sp.own } as Row)).sort(cmp(false));
        childRows.forEach((c) => walk(c.id, depth + 1));
      }
    };
    roots.map((r) => ({ id: r, total: info.get(r)?.sp.total ?? { added: 0, onHand: 0, consumed: 0 }, own: info.get(r)?.sp.own } as Row)).sort(cmp(false)).forEach((r) => walk(r.id, 0));
    return out;
  }, [s.view, s.mq, s.level, s.onlyHolding, s.breakdown, s.channel, s.expanded, s.tableSort, pool, scope, only]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = (id: string) => {
    const cur = new Set(s.expanded ?? (s.breakdown ? [s.breakdown] : s.channel ? [s.channel] : scope.roots));
    if (cur.has(id)) cur.delete(id); else cur.add(id);
    set({ expanded: [...cur] });
  };
  const onSort = (k: MemberSortKey) => set({ tableSort: nextSort(s.tableSort, k, 'name') });
  const memberFilters = [s.mq.trim(), s.level, s.breakdown, !s.onlyHolding].filter(Boolean).length;

  return (
    <>
      {/* product summary */}
      <header className="border-b border-lp-line px-5 py-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[12px] text-lp-ink-2">Who holds it</p>
            <h2 className="mt-0.5 text-[17px] font-semibold leading-tight text-lp-ink">{product.name}</h2>
            <p className="mt-1 flex flex-wrap items-center gap-2 text-[12px] text-lp-ink-2">
              <span className="tabular-nums">{product.code}</span><span aria-hidden className="text-lp-line-strong">·</span><span>{product.category}</span>
              {t.onHand === 0 && <StockStatus onHand={0} compact />}
            </p>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 @2xl:grid-cols-4">
          <Figure label="Added" value={fmt(t.added)} tip={METRIC_TIPS.added} />
          <Figure label="On hand" value={fmt(t.onHand)} tone="brand" tip={METRIC_TIPS.onHand} />
          <Figure label="Consumed" value={fmt(t.consumed)} tip={METRIC_TIPS.consumed} />
          <Figure label="Members holding" value={<>{fmt(t.holders)}<span className="ml-1 text-[12px] font-normal text-lp-ink-3">of {fmt(pool.length)}</span></>} />
        </div>
      </header>

      <div className="lp-scroll min-h-0 flex-1 overflow-y-auto">
        {/* channel breakdown */}
        {breakdown.length > 0 && (
          <ChannelBreakdown rows={breakdown} selected={s.breakdown} open={s.breakdownOpen}
            onToggle={() => set({ breakdownOpen: !s.breakdownOpen })}
            onPick={(id) => set({ breakdown: s.breakdown === id ? '' : id, expanded: null, member: null })} />
        )}

        {/* member filters */}
        <div className="flex flex-wrap items-center gap-2 px-5 pb-2 pt-3">
          <SearchBox value={s.mq} onChange={(mq) => set({ mq })} label="Search members" placeholder="Member name or code" className="min-w-[180px] flex-1" />
          <Select aria-label="Level" value={s.level} onChange={(e) => set({ level: e.target.value as Level | '' })} className="w-auto min-w-[140px]">
            <option value="">Any level</option>
            {LEVELS.map((l) => <option key={l}>{l}</option>)}
          </Select>
          <Segmented ariaLabel="View" value={s.view} onChange={(view) => set({ view })} options={[{ value: 'tree', label: 'Tree' }, { value: 'flat', label: 'Flat' }]} />
          <Check checked={s.onlyHolding} onChange={(v) => set({ onlyHolding: v })} label="Only holding" />
          {memberFilters > 0 && <Button size="sm" variant="ghost" icon={<RotateCcw size={13} />} onClick={() => set({ mq: '', level: '', breakdown: '', onlyHolding: true, expanded: null })}>Reset</Button>}
        </div>

        {/* member table */}
        {loading ? (
          <div className="flex flex-col gap-2 px-5 py-3">{Array.from({ length: 5 }, (_, i) => <span key={i} className="h-8 animate-pulse rounded bg-lp-surface-3" />)}</div>
        ) : rows.length === 0 ? (
          t.onHand === 0 && !filtering
            ? <Empty icon={<Users size={18} />} title="No stock holders">No members currently hold this product within the selected scope.</Empty>
            : <Empty icon={<Users size={18} />} title="No matching members" action={<Button onClick={() => set({ mq: '', level: '', breakdown: '', onlyHolding: true })}>Clear filters</Button>}>Try a different member name, code, or filter.</Empty>
        ) : (
          <div className="overflow-x-auto px-2 pb-3">
            <table className="w-full min-w-[580px] border-separate border-spacing-0 text-[12.5px]">
              <thead className="sticky top-0 z-10">
                <tr className="bg-lp-head text-lp-ink">
                  <SortHead k="name" label="Member" sort={s.tableSort} onSort={onSort} className="rounded-l-[4px] !text-left pl-3" />
                  <SortHead k="added" label="Added" sort={s.tableSort} onSort={onSort} tip={METRIC_TIPS.added} />
                  <SortHead k="onHand" label="On hand" sort={s.tableSort} onSort={onSort} tip={s.view === 'tree' ? `${METRIC_TIPS.total} Own and hierarchy split shown below the number.` : METRIC_TIPS.own} />
                  <SortHead k="consumed" label="Consumed" sort={s.tableSort} onSort={onSort} />
                  <SortHead k="share" label="Share of on hand" sort={s.tableSort} onSort={onSort} tip={METRIC_TIPS.share} className="!text-left" />
                  <th scope="col" className="whitespace-nowrap px-3 py-2.5 text-left font-medium">Status</th>
                  <th scope="col" className="w-[40px] rounded-r-[4px]"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const n = node(r.id);
                  const isMember = n.kind === 'member';
                  const h = s.view === 'flat' ? r.own : r.total;
                  const share = shareOf(h.onHand);
                  const on = s.member === r.id;
                  const showSplit = s.view === 'tree' && isMember && n.childIds.length > 0;
                  return (
                    <tr key={r.id} onClick={() => isMember && set({ member: on ? null : r.id })} aria-selected={on}
                      className={cx('group align-top transition-colors', isMember && 'cursor-pointer', on ? 'bg-lp-brand-tint' : 'hover:bg-lp-surface-2', r.match && !on && 'bg-[color-mix(in_srgb,var(--lp-warn)_9%,var(--lp-surface))]')}>
                      <td className="border-b border-lp-line py-2 pl-3 pr-3">
                        <div className="flex items-start gap-1.5" style={{ paddingLeft: r.depth * 18 }}>
                          {s.view === 'tree' && (r.hasKids ? <Chevron open={r.open} onClick={() => toggle(r.id)} label={`${r.open ? 'Collapse' : 'Expand'} ${n.name}`} /> : <span className="w-[22px] shrink-0" />)}
                          <div className="min-w-0">
                            <p className="flex flex-wrap items-center gap-1.5">
                              <span className={cx('text-lp-ink', isMember ? 'font-medium' : 'font-semibold')}>{n.name}</span>
                              {!isMember && <KindTag kind={n.kind as 'channel' | 'group'} />}
                              {n.childIds.length > 0 && s.view === 'tree' && <span className="rounded-full bg-lp-surface-3 px-2 text-[11px] tabular-nums text-lp-ink-2">{n.childIds.length} {n.childIds.length === 1 ? 'child' : 'children'}</span>}
                            </p>
                            {isMember && <p className="mt-0.5 text-[11.5px] text-lp-ink-3"><span className="tabular-nums">{n.code}</span> · {n.level}{n.wholesale ? ` · ${n.wholesale}` : ''}{s.view === 'flat' ? ` · ${node(n.channelId).name}` : ''}</p>}
                          </div>
                        </div>
                      </td>
                      <td className="border-b border-lp-line px-3 py-2 text-right"><Num v={h.added} muted /></td>
                      <td className="border-b border-lp-line px-3 py-2 text-right">
                        <Num v={h.onHand} className="font-semibold" />
                        {showSplit && <p className="mt-0.5 whitespace-nowrap text-[11px] tabular-nums text-lp-ink-3">Own {fmt(r.own.onHand)} · Team {fmt(r.team.onHand)}</p>}
                      </td>
                      <td className="border-b border-lp-line px-3 py-2 text-right"><Num v={h.consumed} muted /></td>
                      <td className="border-b border-lp-line px-3 py-2">
                        <span className="flex items-center gap-2"><span className="h-[6px] w-[44px] overflow-hidden rounded-full bg-lp-surface-3"><span className="block h-full rounded-full bg-lp-brand" style={{ width: `${share * 100}%` }} /></span><span className="w-[44px] text-right tabular-nums text-lp-ink-2">{pctFmt(share)}</span></span>
                      </td>
                      <td className="border-b border-lp-line px-3 py-2"><StockStatus onHand={h.onHand} compact /></td>
                      <td className="border-b border-lp-line px-2 py-1.5 text-right">
                        {isMember && (
                          <Tip label="View member stock">
                            <button type="button" aria-label={`View stock of ${n.name}`} onClick={(e) => { e.stopPropagation(); onViewMember(r.id); }}
                              className={cx('inline-flex size-[28px] items-center justify-center rounded-[4px] text-lp-brand transition-opacity hover:bg-lp-brand-soft focus-visible:opacity-100', on ? 'opacity-100' : 'opacity-0 group-hover:opacity-100')}>
                              <ArrowRight size={15} />
                            </button>
                          </Tip>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {s.member && (
              <div className="sticky bottom-0 mt-2 flex items-center justify-between gap-3 rounded-[6px] border border-lp-line bg-lp-surface px-3 py-2 shadow-[var(--lp-shadow)]">
                <span className="min-w-0 truncate text-[12.5px] text-lp-ink"><b className="font-semibold">{node(s.member).name}</b> <span className="text-lp-ink-3">· {node(s.member).code}</span></span>
                <Button size="sm" variant="primary" icon={<ArrowRight size={13} />} onClick={() => onViewMember(s.member!)}>View member stock</Button>
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
}


// ---------------------------------------------------------------- channel breakdown
type BRow = { id: string; depth: number; onHand: number; consumed: number };
const VISIBLE_CHANNELS = 5;

/** Channels ranked by On hand, with their groups as expandable rows. Scales to any number of channels. */
function ChannelBreakdown({ rows, selected, open, onToggle, onPick }: { rows: BRow[]; selected: string; open: boolean; onToggle: () => void; onPick: (id: string) => void }) {
  const channels = rows.filter((r) => r.depth === 0).sort((a, b) => b.onHand - a.onHand || node(a.id).name.localeCompare(node(b.id).name));
  const groupsOf = (id: string) => rows.filter((r) => r.depth === 1 && node(r.id).parentId === id).sort((a, b) => b.onHand - a.onHand);
  const selParent = selected && node(selected).kind === 'group' ? node(selected).parentId : null;
  const [openIds, setOpenIds] = useState<string[]>(() => (selParent ? [selParent] : []));
  const [showAll, setShowAll] = useState(false);
  const shown = showAll ? channels : channels.slice(0, VISIBLE_CHANNELS);
  // Never hide the active filter behind "Show all".
  const sel = channels.find((c) => c.id === selected || c.id === selParent);
  if (sel && !shown.includes(sel)) shown.push(sel);
  const total = channels.reduce((a, c) => ({ onHand: a.onHand + c.onHand, consumed: a.consumed + c.consumed }), { onHand: 0, consumed: 0 });
  const isOpen = (id: string) => openIds.includes(id) || id === selParent;
  const toggle = (id: string) => setOpenIds((o) => (o.includes(id) ? o.filter((x) => x !== id) : [...o, id]));

  const Row = ({ r, group }: { r: BRow; group?: boolean }) => {
    const on = selected === r.id;
    const kids = group ? [] : groupsOf(r.id);
    return (
      <tr onClick={() => onPick(r.id)} className={cx('cursor-pointer transition-colors', on ? 'bg-lp-brand-tint shadow-[inset_3px_0_0_var(--lp-brand)]' : 'hover:bg-lp-surface-2')}>
        <td className="border-b border-lp-line py-2 pl-2 pr-3">
          <span className={cx('flex items-center gap-1.5', group && 'pl-7')}>
            {!group && (kids.length > 0
              ? <Chevron open={isOpen(r.id)} onClick={() => toggle(r.id)} label={`${isOpen(r.id) ? 'Hide' : 'Show'} groups in ${node(r.id).name}`} />
              : <span className="w-[22px] shrink-0" />)}
            <button type="button" aria-pressed={on} onClick={(e) => { e.stopPropagation(); onPick(r.id); }}
              className={cx('truncate rounded-[3px] text-left text-[12.5px]', on ? 'font-semibold text-lp-brand' : group ? 'text-lp-ink-2' : 'font-medium text-lp-ink')}>
              {node(r.id).name}
            </button>
            {!group && kids.length > 0 && !isOpen(r.id) && <span className="shrink-0 text-[11px] text-lp-ink-3">{kids.length} groups</span>}
            {on && <span className="ml-1 inline-flex shrink-0 items-center gap-1 rounded-full bg-lp-brand px-2 py-[1px] text-[10.5px] font-semibold text-white">Filtering <X size={10} aria-hidden /></span>}
          </span>
        </td>
        <td className="border-b border-lp-line px-3 py-2 text-right"><Num v={r.onHand} className={group ? undefined : 'font-semibold'} /></td>
        <td className="border-b border-lp-line px-3 py-2 text-right"><Num v={r.consumed} muted /></td>
      </tr>
    );
  };

  return (
    <div className="border-b border-lp-line px-5 py-3">
      <button type="button" aria-expanded={open} onClick={onToggle} className="flex w-full items-center justify-between gap-2 rounded-[4px] text-left">
        <span className="flex items-baseline gap-2">
          <span className="text-[13px] font-semibold text-lp-ink">Channel breakdown</span>
          <span className="text-[12px] tabular-nums text-lp-ink-3">{channels.length} {channels.length === 1 ? 'channel' : 'channels'}</span>
        </span>
        <span className="flex items-center gap-2 text-[12px] text-lp-ink-2">
          {selected ? <>Filtering members by <b className="font-semibold text-lp-ink">{node(selected).name}</b></> : 'Click a row to filter members'}
          <ChevronDown size={15} className={cx('transition-transform', !open && '-rotate-90')} />
        </span>
      </button>
      {open && (
        <div className="mt-2.5 overflow-hidden rounded-[6px] border border-lp-line">
          <table className="w-full border-separate border-spacing-0 text-[12.5px]">
            <thead>
              <tr className="bg-lp-head text-lp-ink">
                <th scope="col" className="py-2 pl-9 pr-3 text-left font-medium">Channel</th>
                <th scope="col" className="w-[120px] px-3 py-2 text-right font-medium">On hand</th>
                <th scope="col" className="w-[120px] px-3 py-2 text-right font-medium">Consumed</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((c) => (
                <React.Fragment key={c.id}>
                  <Row r={c} />
                  {isOpen(c.id) && groupsOf(c.id).map((g) => <Row key={g.id} r={g} group />)}
                </React.Fragment>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-lp-surface-2">
                <td className="py-2 pl-9 pr-3 font-semibold text-lp-ink">Total</td>
                <td className="px-3 py-2 text-right"><Num v={total.onHand} className="font-semibold" /></td>
                <td className="px-3 py-2 text-right"><Num v={total.consumed} muted className="font-semibold" /></td>
              </tr>
            </tfoot>
          </table>
          {channels.length > VISIBLE_CHANNELS && (
            <button type="button" onClick={() => setShowAll((v) => !v)}
              className="flex w-full items-center justify-center gap-1 border-t border-lp-line py-2 text-[12.5px] font-medium text-lp-brand hover:bg-lp-brand-tint">
              {showAll ? 'Show top 5 only' : `Show all ${channels.length} channels`}
              <ChevronDown size={14} className={cx('transition-transform', showAll && 'rotate-180')} />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
