// By Member: "What stock does this member, or their hierarchy, hold?"
import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ChevronDown, ChevronRight, PackageSearch, RotateCcw, Search, Users } from 'lucide-react';
import { Button, Check, Empty, Segmented, Select, Tip, cx } from '../notifications/ui';
import {
  CATEGORIES, LEVELS, PRODUCTS, HOLDINGS, NODES, node, own, split, descendants, ancestors, summarize, stockMembersUnder, trail, fmt,
  type Category, type Level, type Scope, type Holding,
} from './data';
import { Chevron, KindTag, METRIC_TIPS, Num, SearchBox, SortHead, StockStatus, Figure, nextSort, PanelHead, CheckPill, type SortDir } from './parts';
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
  /** Members opened before this one via the hierarchy breakdown, for Back. */
  history: string[];
}
export const initialMemberState: MemberState = {
  q: '', channel: '', level: '', view: 'tree', onlyHolding: false, selected: null, expanded: null, mode: null,
  pq: '', category: '', hideZero: true, sort: { key: 'onHand', dir: 'desc' }, breakdownOpen: false, history: [],
};
export const memberFiltersApplied = (s: MemberState) => [s.q.trim(), s.channel, s.level, s.onlyHolding].filter(Boolean).length;

const has = (hay: string, q: string) => hay.toLowerCase().includes(q.trim().toLowerCase());
const ZERO: Holding = { added: 0, onHand: 0, consumed: 0 };

interface Section { key: string; channel: string; group: string | null; roots: string[]; matches: number; onHand: number }
interface Row { id: string; depth: number; kids: string[]; reports: number; onHand: number; match: boolean }

export function ByMember({ scope, s, set, onViewHolders, loading }: { scope: Scope; s: MemberState; set: (p: Partial<MemberState>) => void; onViewHolders: (productId: string, memberId: string) => void; loading: boolean }) {
  const choices = useMemo(() => channelChoices(scope), [scope]);
  const searching = !!s.q.trim();
  const filtering = searching || !!s.channel || s.onlyHolding;

  // Member hierarchy, filtered. A member stays in the tree when it matches, or when anyone below it does,
  // so a match is always shown under its real parents.
  const tree = useMemo(() => {
    const isMember = (id: string) => scope.visible.has(id) && node(id).kind === 'member';
    const totalOf = new Map<string, number>();
    const matchSet = new Set<string>();
    const keep = new Set<string>();
    const kidsOf = new Map<string, string[]>();
    for (const id of scope.visible) {
      if (!isMember(id)) continue;
      const n = node(id);
      const onHand = split(scope, id).total.onHand;
      totalOf.set(id, onHand);
      const qOk = !searching || has(n.name, s.q) || has(n.code, s.q);
      if (qOk && (!s.channel || under(id, s.channel)) && (!s.onlyHolding || onHand > 0)) matchSet.add(id);
    }
    const byStock = (a: string, b: string) => (totalOf.get(b)! - totalOf.get(a)!) || node(a).name.localeCompare(node(b).name);
    // Post-order: keep a node when it or a descendant matches.
    const visit = (id: string): boolean => {
      const kids = node(id).childIds.filter(isMember);
      let any = false;
      for (const k of kids) if (visit(k)) any = true;
      kidsOf.set(id, kids.filter((k) => keep.has(k)).sort(byStock));
      const k = matchSet.has(id) || any;
      if (k) keep.add(id);
      return k;
    };
    const rootIds = [...scope.visible].filter((id) => isMember(id) && !isMember(node(id).parentId ?? ''));
    rootIds.forEach(visit);

    // Group the top of the tree by channel (and Wholesale / Retail group).
    const map = new Map<string, Section>();
    for (const id of rootIds) {
      if (!keep.has(id)) continue;
      const n = node(id);
      const group = ancestors(id).find((a) => node(a).kind === 'group') ?? null;
      const key = group ?? n.channelId;
      let sec = map.get(key);
      if (!sec) { sec = { key, channel: n.channelId, group, roots: [], matches: 0, onHand: 0 }; map.set(key, sec); }
      sec.roots.push(id);
      for (const x of [id, ...descendants(id)]) if (matchSet.has(x)) { sec.matches++; sec.onHand += own(scope, x).onHand; } // own stock only: never double counts
    }
    const order = [...NODES.keys()];
    const sections = [...map.values()].sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));
    sections.forEach((sec) => sec.roots.sort(byStock));
    return { sections, kidsOf, totalOf, matchSet };
  }, [scope, s.q, s.channel, s.onlyHolding]); // eslint-disable-line react-hooks/exhaustive-deps

  const memberCount = tree.matchSet.size;
  const expanded = useMemo(() => new Set(s.expanded ?? []), [s.expanded]);

  // Searching opens the branches that lead to each match (collapsed members included). Other open branches stay open.
  useEffect(() => {
    if (!searching) return;
    const next = new Set(expanded);
    for (const id of tree.matchSet) for (const a of ancestors(id)) next.add(a);
    if (next.size !== expanded.size) set({ expanded: [...next] });
  }, [tree]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keep a valid selection: default to the first member in the list.
  useEffect(() => {
    if (loading) return;
    const valid = s.selected && scope.visible.has(s.selected) && node(s.selected).kind === 'member';
    if (valid) return;
    const first = tree.sections[0]?.roots[0] ?? [...scope.visible].find((id) => node(id).kind === 'member') ?? null;
    if (first !== s.selected) set({ selected: first, mode: null, history: [] });
  }, [tree, scope, s.selected, loading]); // eslint-disable-line react-hooks/exhaustive-deps

  const [collapsed, setCollapsed] = useState<string[]>([]);
  const toggleSection = (key: string) => setCollapsed((c) => (c.includes(key) ? c.filter((k) => k !== key) : [...c, key]));
  // Expanding never changes the selection.
  const toggle = (id: string, open?: boolean) => {
    const isOpen = expanded.has(id);
    if (open === isOpen) return;
    set({ expanded: isOpen ? [...expanded].filter((x) => x !== id) : [...expanded, id] });
  };
  const select = (id: string) => { if (id !== s.selected) set({ selected: id, mode: null, history: [], breakdownOpen: false }); };
  const applied = memberFiltersApplied(s);
  const reset = () => set({ q: '', channel: '', level: '', onlyHolding: false });

  // Visible rows of one section, depth-first, following the open branches.
  const rowsOf = (sec: Section): Row[] => {
    const out: Row[] = [];
    const walk = (id: string, depth: number) => {
      const kids = tree.kidsOf.get(id) ?? [];
      out.push({ id, depth, kids, reports: node(id).childIds.filter((c) => scope.visible.has(c)).length, onHand: tree.totalOf.get(id) ?? 0, match: tree.matchSet.has(id) });
      if (kids.length && expanded.has(id)) kids.forEach((k) => walk(k, depth + 1));
    };
    sec.roots.forEach((r) => walk(r, 0));
    return out;
  };

  const onKeyNav = (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const items = [...e.currentTarget.querySelectorAll<HTMLElement>('[data-row]')];
    const i = items.indexOf(document.activeElement as HTMLElement);
    const next = items[Math.max(0, Math.min(items.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))];
    if (next) { e.preventDefault(); next.focus(); }
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-4 @4xl:grid-cols-[minmax(300px,33%)_minmax(0,1fr)]">
        {/* member hierarchy */}
        <section aria-label="Members" className="flex max-h-[520px] min-h-0 flex-col overflow-hidden rounded-[8px] border border-lp-line bg-lp-surface @4xl:max-h-[calc(100vh-150px)]">
          <PanelHead title={<>Members <span className="text-[12.5px] font-normal tabular-nums text-lp-ink-3">{loading ? '…' : memberCount}</span></>}>
            <div className="flex flex-wrap gap-2">
              <SearchBox value={s.q} onChange={(q) => set({ q })} label="Search members" placeholder="Member name or code" className="min-w-[160px] flex-1" />
              {choices.length > 1 && (
                <Select aria-label="Channel" value={s.channel} onChange={(e) => set({ channel: e.target.value })} className="w-auto min-w-[140px] flex-1 @4xl:flex-none">
                  <option value="">All channels</option>
                  {choices.map((c) => <option key={c.id} value={c.id}>{c.depth ? `— ${c.label}` : c.label}</option>)}
                </Select>
              )}
            </div>
          </PanelHead>
          <div className="flex items-center justify-between gap-2 border-b border-lp-line bg-lp-surface-2 py-1.5 pl-4 pr-[50px]">
            <span className="flex items-center gap-3 text-[12px]">
              <Check checked={s.onlyHolding} onChange={(v) => set({ onlyHolding: v })} label="Only holding stock" />
              {applied > 0 && <button type="button" onClick={reset} className="inline-flex items-center gap-1 text-[12px] font-medium text-lp-brand hover:underline"><RotateCcw size={12} />Reset</button>}
            </span>
            <span className="text-[11px] text-lp-ink-3">On hand</span>
          </div>
          <div role="tree" aria-label="Members" onKeyDown={onKeyNav} className="lp-scroll min-h-0 flex-1 overflow-y-auto">
            {loading ? Array.from({ length: 8 }, (_, i) => (
              <div key={i} className="flex items-center justify-between border-b border-lp-line px-4 py-3"><span className="h-3.5 w-1/2 animate-pulse rounded bg-lp-surface-3" /><span className="h-3.5 w-10 animate-pulse rounded bg-lp-surface-3" /></div>
            )) : tree.sections.length === 0 ? (
              <Empty icon={<Search size={18} />} title="No matching members" action={applied > 0 ? <Button onClick={reset}>Clear filters</Button> : undefined}>Try a different name, code or filter.</Empty>
            ) : tree.sections.map((sec) => {
              const label = sec.group ? `${node(sec.channel).name}, ${node(sec.group).name}` : node(sec.channel).name;
              // A search always shows its matches, even inside a collapsed section.
              const open = searching || !collapsed.includes(sec.key);
              return (
              <div key={sec.key} role="group" aria-label={label}>
                <button type="button" aria-expanded={open} onClick={() => toggleSection(sec.key)}
                  className="sticky top-0 z-[1] flex w-full items-center justify-between gap-2 border-b border-lp-line bg-lp-surface-2 py-1.5 pl-2.5 pr-10 text-left transition-colors hover:bg-lp-surface-3">
                  <span className="flex min-w-0 items-center gap-1 text-[11.5px] font-semibold text-lp-ink-2">
                    <ChevronRight size={14} aria-hidden className={cx('shrink-0 text-lp-ink-3 transition-transform duration-150', open && 'rotate-90')} />
                    <span className="truncate">{node(sec.channel).name}{sec.group && <><span className="px-1 font-normal text-lp-ink-3">·</span>{node(sec.group).name}</>}</span>
                    <span className="ml-0.5 font-normal tabular-nums text-lp-ink-3">{sec.matches}</span>
                  </span>
                  <span className="shrink-0 text-[11.5px] font-semibold tabular-nums text-lp-ink-2">{fmt(sec.onHand)}</span>
                </button>
                {open && rowsOf(sec).map((m) => {
                  const n = node(m.id);
                  const on = s.selected === m.id;
                  const branch = m.kids.length > 0;
                  const isOpen = branch && expanded.has(m.id);
                  // Kept only to show the way to a match below it.
                  const context = filtering && !m.match;
                  return (
                    <div key={m.id} role="treeitem" aria-level={m.depth + 1} aria-selected={on} aria-expanded={branch ? isOpen : undefined} data-row tabIndex={0}
                      onClick={() => select(m.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(m.id); }
                        else if (e.key === 'ArrowRight' && branch) { e.preventDefault(); toggle(m.id, true); }
                        else if (e.key === 'ArrowLeft' && branch) { e.preventDefault(); toggle(m.id, false); }
                      }}
                      style={{ paddingLeft: 16 + m.depth * 16 }}
                      className={cx('relative flex cursor-pointer items-center gap-2 border-b border-lp-line py-2 pr-2 outline-none transition-colors focus-visible:bg-lp-brand-tint',
                        on ? 'bg-lp-brand-tint' : 'hover:bg-lp-surface-2')}>
                      {on && <span aria-hidden className="absolute inset-y-0 left-0 w-[3px] bg-lp-brand" />}
                      <span className="min-w-0 flex-1">
                        <span className={cx('block truncate text-[13px]', context ? 'text-lp-ink-2' : 'text-lp-ink', on ? 'font-semibold' : 'font-medium')}>{n.name}</span>
                        <span className="block truncate text-[11.5px] text-lp-ink-3">{n.level}{m.reports > 0 && ` · ${m.reports} ${m.reports === 1 ? 'report' : 'reports'}`}</span>
                      </span>
                      <Tip label={m.reports > 0 ? 'On hand, including their hierarchy' : 'On hand'}>
                        <span className={cx('shrink-0 text-[13px] font-semibold tabular-nums', m.onHand ? 'text-lp-ink' : 'text-lp-ink-3')}>{fmt(m.onHand)}</span>
                      </Tip>
                      {branch ? (
                        <button type="button" tabIndex={-1} aria-label={`${isOpen ? 'Collapse' : 'Expand'} ${n.name}`}
                          onClick={(e) => { e.stopPropagation(); toggle(m.id); }}
                          className="inline-flex size-6 shrink-0 items-center justify-center rounded-[4px] text-lp-ink-3 transition-colors hover:bg-lp-surface-3 hover:text-lp-ink">
                          <ChevronRight size={15} aria-hidden className={cx('transition-transform duration-150', isOpen && 'rotate-90')} />
                        </button>
                      ) : <span aria-hidden className="size-6 shrink-0" />}
                    </div>
                  );
                })}
              </div>
              );
            })}
          </div>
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
  const trailIds = s.history ?? [];
  const prev = trailIds.length ? trailIds[trailIds.length - 1] : null;
  const hasTeam = descendants(id).some((d) => scope.visible.has(d) && node(d).kind === 'member');
  // One view: the member's own stock plus everyone below them (each unit counted once).
  const effMode: StockMode = 'total';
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
      <PanelHead title={<span className="truncate">{n.name}</span>}
        meta={[n.level, n.wholesale, node(n.channelId).name].filter(Boolean).join(' · ')}
        aside={prev ? (
          <button type="button" onClick={() => set({ selected: prev, mode: null, history: trailIds.slice(0, -1) })}
            className="inline-flex h-[32px] max-w-[45%] shrink-0 items-center gap-1.5 rounded-[6px] border border-lp-line bg-lp-surface px-2.5 text-[12.5px] font-medium text-lp-brand hover:border-lp-brand">
            <ArrowLeft size={14} aria-hidden /><span className="truncate">Back to {node(prev).name}</span>
          </button>
        ) : undefined} />
      <div className="shrink-0 border-b border-lp-line px-5 py-4">
        <div className="grid grid-cols-2 gap-x-6 gap-y-3 @2xl:grid-cols-5">
          <Figure label="Added" value={fmt(sum.added)} tip={METRIC_TIPS.added} />
          <Figure label="On hand" value={fmt(sum.onHand)} tone="brand" tip={METRIC_TIPS.onHand} />
          <Figure label="Consumed" value={fmt(sum.consumed)} tip={METRIC_TIPS.consumed} />
          <Figure label="Products in stock" value={fmt(sum.productsInStock)} />
          {hasTeam && <Figure label="Members holding" value={<>{fmt(sum.holding)}<span className="ml-1 text-[12px] font-normal text-lp-ink-3">of {fmt(sum.members)}</span></>} />}
        </div>
      </div>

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
                    <tr key={c.id} className="cursor-pointer hover:bg-lp-surface-2" onClick={() => set({ selected: c.id, mode: null, history: [...(s.history ?? []), id], expanded: [...new Set([...(s.expanded ?? scope.roots), ...ancestors(c.id)])] })}>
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
          <CheckPill checked={s.hideZero} onChange={(v) => set({ hideZero: v })} label="Hide zero stock" />
          {productFilters > 0 && <Button size="sm" variant="ghost" icon={<RotateCcw size={13} />} onClick={resetProducts}>Reset</Button>}
        </div>

        {loading ? (
          <div className="flex flex-col gap-2 px-5 py-3">{Array.from({ length: 5 }, (_, i) => <span key={i} className="h-8 animate-pulse rounded bg-lp-surface-3" />)}</div>
        ) : products.length === 0 ? (
          sum.onHand === 0 && sum.added === 0 && productFilters === 0
            ? <Empty icon={<PackageSearch size={18} />} title="No stock available">There is no stock recorded for this member or their hierarchy in the selected scope.</Empty>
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
                  <th scope="col" className="whitespace-nowrap rounded-r-[4px] px-3 py-2.5 text-left font-medium">Status</th>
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
