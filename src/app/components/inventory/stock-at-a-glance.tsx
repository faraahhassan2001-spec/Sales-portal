// Stock at a Glance: inventory visibility by product and by member, scoped to what the viewer may see.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Boxes, FlaskConical, Layers, PackageCheck, PackageOpen, RefreshCw, Users } from 'lucide-react';
import { Button, Empty, Segmented, Tip, cx } from '../notifications/ui';
import { Toolbar } from '../toolbar';
import {
  HOLDINGS, ancestors, defaultScope, fmt, node, own, resolveScope, scopeOptions, summarize,
  type Role, type ScopeKey,
} from './data';
import { ByProduct, initialProductState, under, type ProductState } from './by-product';
import { ByMember, initialMemberState, type MemberState } from './by-member';
import { ReportMenu, type ReportFilters } from './report';
import { METRIC_TIPS } from './parts';

type Tab = 'product' | 'member';
type Sim = 'normal' | 'loading' | 'error';

export function StockAtAGlance() {
  const [role, setRole] = useState<Role>('admin');
  const [scopeKey, setScopeKey] = useState<ScopeKey>(defaultScope('admin'));
  const [tab, setTab] = useState<Tab>('product');
  const [ps, setPs] = useState<ProductState>(initialProductState);
  const [ms, setMs] = useState<MemberState>(initialMemberState);
  const [sim, setSim] = useState<Sim>('normal');
  const [busy, setBusy] = useState(true);
  const timer = useRef<number>();

  const scope = useMemo(() => resolveScope(role, scopeKey), [role, scopeKey]);
  const setP = (p: Partial<ProductState>) => setPs((s) => ({ ...s, ...p }));
  const setM = (p: Partial<MemberState>) => setMs((s) => ({ ...s, ...p }));

  // Simulated fetch whenever the scope changes.
  const load = () => {
    window.clearTimeout(timer.current);
    setBusy(true);
    timer.current = window.setTimeout(() => setBusy(false), 550);
  };
  useEffect(() => { load(); return () => window.clearTimeout(timer.current); }, [scope]); // eslint-disable-line react-hooks/exhaustive-deps

  const changeScope = (k: ScopeKey) => {
    setScopeKey(k);
    // Selections and expansions belong to the old tree; filters stay.
    setP({ channel: '', breakdown: '', expanded: null, member: null });
    setM({ channel: '', expanded: null, selected: null, mode: null, history: [] });
  };
  const changeRole = (r: Role) => { setRole(r); changeScope(defaultScope(r)); };

  const loading = busy || sim === 'loading';
  const sum = useMemo(() => summarize(scope.stock), [scope]);
  const noStock = sum.added === 0 && sum.onHand === 0 && sum.consumed === 0;

  // Cross-navigation: clear only the filters that would hide the target.
  const viewMember = (id: string) => {
    const n = node(id);
    const holds = own(scope, id).onHand > 0 || descendantHolds(id);
    setM({
      selected: id, mode: null, history: [],
      q: ms.q && !matches(n, ms.q) ? '' : ms.q,
      level: ms.level && n.level !== ms.level ? '' : ms.level,
      channel: ms.channel && !under(id, ms.channel) ? '' : ms.channel,
      onlyHolding: ms.onlyHolding && !holds ? false : ms.onlyHolding,
      expanded: [...new Set([...(ms.expanded ?? scope.roots), ...ancestors(id)])],
    });
    setTab('member');
  };
  const descendantHolds = (id: string) => summarize([...scope.stock].filter((x) => under(x, id))).onHand > 0;
  const viewHolders = (productId: string, memberId: string) => {
    const channelOk = !ps.channel || under(memberId, ps.channel);
    const pool = [...scope.stock].filter((id) => !channelOk || !ps.channel || under(id, ps.channel));
    const onHand = pool.reduce((a, id) => a + (HOLDINGS[id]?.[productId]?.onHand ?? 0), 0);
    const memberHolds = [...scope.stock].filter((x) => under(x, memberId)).some((x) => (HOLDINGS[x]?.[productId]?.onHand ?? 0) > 0);
    setP({
      selected: productId, q: '', category: '',
      channel: channelOk ? ps.channel : '',
      hideZero: ps.hideZero && onHand > 0,
      mq: '', level: '', breakdown: '',
      onlyHolding: ps.onlyHolding && memberHolds,
      member: memberId,
      expanded: [...new Set([...(ps.expanded ?? scope.roots), ...ancestors(memberId)])],
    });
    setTab('product');
  };

  const filters: ReportFilters = tab === 'product'
    ? { productQuery: ps.q, category: ps.category, channel: ps.breakdown || ps.channel, memberQuery: ps.mq, level: ps.level, hideZero: ps.hideZero }
    : { productQuery: ms.pq, category: ms.category, channel: ms.channel, memberQuery: ms.q, level: ms.level, hideZero: ms.hideZero };

  const opts = scopeOptions(role);
  const groups = [...new Set(opts.map((o) => o.group ?? ''))];

  return (
    <div className="lp-scope flex min-h-0 flex-1 flex-col">
      <Toolbar className="flex-wrap gap-x-4 gap-y-2">
        <label className="flex min-w-0 items-center gap-2 text-[13px] text-lp-ink-2">
          <span className="shrink-0">Viewing</span>
          <select value={scopeKey} onChange={(e) => changeScope(e.target.value as ScopeKey)} aria-label="Viewing scope"
            className="h-[34px] max-w-[300px] cursor-pointer truncate rounded-[4px] border border-lp-line bg-lp-surface pl-3 pr-8 text-[13px] font-medium text-lp-ink outline-none hover:border-lp-line-strong focus-visible:border-lp-brand focus-visible:ring-2 focus-visible:ring-lp-brand-soft">
            {groups.map((g) => g
              ? <optgroup key={g} label={g}>{opts.filter((o) => o.group === g).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</optgroup>
              : opts.filter((o) => !o.group).map((o) => <option key={o.value} value={o.value}>{o.label}</option>))}
          </select>
        </label>

        <div className="flex items-center gap-2 rounded-[6px] border border-dashed border-lp-line-strong px-2 py-1" role="group" aria-label="Prototype controls">
          <Tip label="Prototype only. In production the role comes from the signed-in user, and the backend enforces what they can see.">
            <span className="flex cursor-help items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.04em] text-lp-ink-3"><FlaskConical size={12} />Prototype</span>
          </Tip>
          <Segmented size="sm" ariaLabel="Role" value={role} onChange={changeRole} options={[{ value: 'admin', label: 'Admin' }, { value: 'owner', label: 'Owner' }]} />
          <select aria-label="Simulate state" value={sim} onChange={(e) => setSim(e.target.value as Sim)}
            className="h-[26px] cursor-pointer rounded-[4px] border border-lp-line bg-lp-surface px-1.5 text-[12px] text-lp-ink-2 outline-none focus-visible:border-lp-brand">
            <option value="normal">Normal</option>
            <option value="loading">Loading</option>
            <option value="error">Error</option>
          </select>
        </div>

        <div className="ml-auto">{sim !== 'error' && !noStock && <ReportMenu scope={scope} filters={filters} />}</div>
      </Toolbar>

      <div className="lp-scroll @container min-h-0 flex-1 overflow-y-auto bg-lp-canvas px-6 py-5">
        {sim === 'error' ? (
          <div className="rounded-[8px] border border-lp-line bg-lp-surface">
            <Empty icon={<AlertTriangle size={18} />} title="We couldn’t load stock data"
              action={<Button variant="primary" icon={<RefreshCw size={14} />} onClick={() => { setSim('normal'); load(); }}>Try again</Button>}>
              Something went wrong while fetching inventory. Your filters are kept.
            </Empty>
          </div>
        ) : (
          <div className="flex flex-col gap-5">
            {/* summary */}
            <section aria-label="Summary" className="grid grid-cols-2 gap-3 @3xl:grid-cols-4">
              <Stat tone="ok" icon={<PackageCheck size={16} />} label="Products in stock" value={fmt(sum.productsInStock)} hint="Products with On hand above zero" loading={loading} />
              <Stat tone="brand" icon={<Boxes size={16} />} label="On hand" value={fmt(sum.onHand)} hint={METRIC_TIPS.onHand} loading={loading} brand />
              <Stat tone="warn" icon={<Layers size={16} />} label="Consumed" value={fmt(sum.consumed)} hint={METRIC_TIPS.consumed} loading={loading} />
              <Stat tone="violet" icon={<Users size={16} />} label="Members holding stock" value={<>{fmt(sum.holding)}<span className="ml-1.5 text-[14px] font-normal text-lp-ink-3">of {fmt(sum.members)}</span></>} hint="Members with at least one product on hand, out of the members in this scope" loading={loading} />
            </section>

            {!loading && noStock ? (
              <div className="rounded-[8px] border border-lp-line bg-lp-surface">
                <Empty icon={<PackageOpen size={18} />} title="No stock available"
                  action={role === 'owner' && scopeKey === 'own' ? <Button onClick={() => changeScope('own+team')}>View my stock & hierarchy</Button> : undefined}>
                  {role === 'owner' && scopeKey === 'own' ? 'You don’t hold any stock directly. Stock held by your hierarchy is available in the other views.' : 'There is no stock recorded for this viewing scope yet.'}
                </Empty>
              </div>
            ) : (
              <>
                <div role="tablist" aria-label="Explore by" className="flex gap-6 border-b border-lp-line">
                  {([['product', 'By Product'], ['member', 'By Member']] as const).map(([k, l]) => (
                    <button key={k} role="tab" type="button" aria-selected={tab === k} onClick={() => setTab(k)}
                      onKeyDown={(e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); setTab(tab === 'product' ? 'member' : 'product'); } }}
                      tabIndex={tab === k ? 0 : -1}
                      className={cx('-mb-px border-b-2 px-0.5 pb-2.5 text-[14px] transition-colors', tab === k ? 'border-lp-brand font-semibold text-lp-brand' : 'border-transparent text-lp-ink-2 hover:text-lp-ink')}>
                      {l}
                    </button>
                  ))}
                </div>
                <div role="tabpanel">
                  {tab === 'product'
                    ? <ByProduct scope={scope} s={ps} set={setP} onViewMember={viewMember} loading={loading} />
                    : <ByMember scope={scope} s={ms} set={setM} onViewHolders={viewHolders} loading={loading} />}
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

const matches = (n: { name: string; code: string }, q: string) => {
  const t = q.trim().toLowerCase();
  return n.name.toLowerCase().includes(t) || n.code.toLowerCase().includes(t);
};

const ICON_TONE = {
  ok: 'bg-lp-ok-soft text-lp-ok',
  brand: 'bg-lp-brand text-white',
  warn: 'bg-lp-warn-soft text-lp-warn',
  violet: 'bg-lp-violet-soft text-lp-violet',
} as const;

function Stat({ icon, label, value, hint, loading, brand, tone }: { icon: React.ReactNode; label: string; value: React.ReactNode; hint: string; loading: boolean; brand?: boolean; tone: keyof typeof ICON_TONE }) {
  return (
    <div className="flex min-w-0 flex-col gap-2 rounded-[8px] border border-lp-line bg-lp-surface px-4 py-3.5">
      <span className="flex items-center gap-2 text-[12.5px] text-lp-ink-2">
        <span className={cx('flex size-7 items-center justify-center rounded-[6px]', ICON_TONE[tone])}>{icon}</span>
        <Tip label={hint}><span className="cursor-help truncate">{label}</span></Tip>
      </span>
      {loading
        ? <span className="h-[26px] w-24 animate-pulse rounded bg-lp-surface-3 motion-reduce:animate-none" />
        : <span className={cx('text-[24px] font-semibold leading-none tabular-nums tracking-[-0.015em]', brand ? 'text-lp-brand' : 'text-lp-ink')}>{value}</span>}
    </div>
  );
}
