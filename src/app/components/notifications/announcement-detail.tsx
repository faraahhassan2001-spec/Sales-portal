// Announcement detail: performance, recipients, configuration, delivery log, activity.
import React, { useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  ArrowLeft, Pencil, Pause, Play, Ban, Copy, Bookmark, Download, MoreHorizontal, Search, ShieldCheck, ShieldX, ChevronDown,
  ChevronRight, Info, Lock, BarChart3, AlertTriangle, XCircle,
} from 'lucide-react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip as RTooltip } from 'recharts';
import type { Announcement, Lang } from './types';
import {
  simulate, metrics, series, breakdown, effectiveStatus, fmt, pct, REC_STATE, RecState, RecRow, toCsv, download, windowOf,
  audienceSummary, approvalReasons,
} from './engine';
import { TYPE_META, STATUS_META, PRIORITY_META, FORMAT_META, DISMISS_META, FREQUENCY_META, ENDS_META, placementLabel, CHANNEL_META, linkLabel, ACTION_META } from './catalog';
import { useNotif, actions, currentRole } from './store';
import { SAMPLE_USERS } from './directory';
import { PhonePreview } from './phone-preview';
import { windowText, windowParts } from './composer';
import {
  Badge, Button, Panel, Segmented, Input, Modal, Field, Textarea, MenuRoot, MenuItem, MenuSep, Kv, Note, Empty, cx, AnnIcon, SimTag, Tip,
} from './ui';

type Tab = 'performance' | 'recipients' | 'config' | 'log' | 'activity';

export function AnnouncementDetail({ id, onBack, onEdit, onOpen }: { id: string; onBack: () => void; onEdit: (id: string) => void; onOpen: (id: string) => void }) {
  const s = useNotif();
  const role = currentRole(s);
  const a = s.announcements.find((x) => x.id === id);
  const [tab, setTab] = useState<Tab>('performance');
  const [recState, setRecState] = useState<RecState | 'all'>('all');
  const [modal, setModal] = useState<null | 'pause' | 'resume' | 'cancel' | 'template' | 'reject' | 'approve'>(null);
  const [note, setNote] = useState('');
  const rows = useMemo(() => (a ? simulate(a, role) : []), [a, role]);
  const m = useMemo(() => metrics(rows), [rows]);
  if (!a) return <Empty title="Announcement not found" action={<Button onClick={onBack}>Back to announcements</Button>}>It may have been deleted.</Empty>;

  const eff = effectiveStatus(a);
  const outOfScope = role.id === 'channel_manager' && a.ownerScope !== 'channel_manager';
  const canManage = role.can.manage && !outOfScope;
  const canPause = canManage && (eff === 'active' || eff === 'scheduled');
  const canResume = canManage && eff === 'paused';
  const canCancel = canManage && ['active', 'scheduled', 'paused', 'in_review'].includes(eff);
  const pendingApproval = a.status === 'in_review';

  function exportRecipients(list: RecRow[]) {
    const head = ['User', 'User ID', 'Mobile', 'Channel', 'Region', 'Branch', 'State', 'Delivered', 'First shown', 'Dismissed', 'Button tapped', 'Acknowledged at', 'Policy version', 'Platform', 'App version'];
    const body = list.map((r) => [r.user.name, r.user.id, r.user.msisdn, r.user.channel, r.user.region, r.user.branch, REC_STATE[r.state].label, r.deliveredAt ? fmt(r.deliveredAt) : '', r.shownAt ? fmt(r.shownAt) : '', r.dismissedAt ? fmt(r.dismissedAt) : '', r.tappedAt ? fmt(r.tappedAt) : '', r.ackAt ? fmt(r.ackAt) : '', r.ackVersion ? `v${r.ackVersion}` : '', r.user.platform, `${r.user.appVersion}(${r.user.build})`]);
    download(`${a!.name.replace(/[^\w-]+/g, '_')}_recipients.csv`, toCsv([head, ...body]));
    toast.success(`Exported ${list.length.toLocaleString()} rows`, { description: 'CSV opens in Excel.' });
  }

  const statusActions = (
    <>
      {canPause && <Button size="sm" icon={<Pause size={14} />} onClick={() => setModal('pause')}>Pause</Button>}
      {canResume && <Button size="sm" icon={<Play size={14} />} onClick={() => setModal('resume')}>Resume</Button>}
      {canManage && role.can.edit && !['cancelled', 'expired'].includes(eff) && <Button size="sm" variant="primary" icon={<Pencil size={14} />} onClick={() => onEdit(a.id)}>Edit</Button>}
      <MenuRoot trigger={<Button size="sm" aria-label="More actions" icon={<MoreHorizontal size={15} />} />}>
        <MenuItem icon={<Copy size={14} />} disabled={!role.can.create} onSelect={() => { const c = actions.duplicate(a.id); if (c) { toast.success('Duplicated as a draft'); onEdit(c.id); } }}>Duplicate</MenuItem>
        <MenuItem icon={<Bookmark size={14} />} disabled={!role.can.create} onSelect={() => { setNote(a.name); setModal('template'); }}>Save as template</MenuItem>
        <MenuItem icon={<Download size={14} />} disabled={!role.can.export} onSelect={() => exportRecipients(rows)}>Export recipients</MenuItem>
        <MenuSep />
        <MenuItem icon={<Ban size={14} />} danger disabled={!canCancel} onSelect={() => { setNote(''); setModal('cancel'); }}>Cancel announcement</MenuItem>
      </MenuRoot>
    </>
  );

  return (
    <div className="lp-scope lp-scroll h-full overflow-y-auto bg-lp-canvas text-lp-ink">
      <div className="mx-auto max-w-[1280px] px-6 py-5">
        <button onClick={onBack} className="mb-3 inline-flex items-center gap-1.5 text-[12.5px] text-lp-ink-2 hover:text-lp-brand"><ArrowLeft size={14} />Announcements</button>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-start gap-3">
            <span className="mt-0.5 inline-flex size-[40px] shrink-0 items-center justify-center rounded-[8px] bg-lp-brand-tint text-lp-brand"><AnnIcon name={a.appearance.icon} size={19} /></span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-[19px] font-semibold text-lp-ink">{a.name || 'Untitled'}</h2>
                <Badge tone={STATUS_META[eff].tone} dot>{STATUS_META[eff].label}</Badge>
                <Badge tone="brand">{TYPE_META[a.type].label}</Badge>
                <Badge tone={PRIORITY_META[a.priority].tone}>{PRIORITY_META[a.priority].label}</Badge>
              </div>
              <p className="mt-1 text-[12.5px] text-lp-ink-2">{windowParts(a).date}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">{statusActions}</div>
        </div>

        {outOfScope && <Note className="mt-4" tone="mute" icon={<Lock size={14} />}>Created outside your scope ({role.scopeLabel}). You can view results for your users, but not change it.</Note>}
        {pendingApproval && (
          <div className="mt-4 flex flex-wrap items-center gap-3 rounded-[6px] border border-lp-violet/30 bg-lp-violet-soft px-4 py-3">
            <ShieldCheck size={18} className="text-lp-violet" />
            <div className="min-w-0 flex-1 text-[12.5px] text-lp-ink">
              <b>Waiting for approval</b> · requested by {a.approval?.requestedBy} {a.approval ? fmt(a.approval.requestedAt) : ''} · {approvalReasons(a, s.settings).join(', ') || 'policy'}
            </div>
            {role.can.approve
              ? <><Button size="sm" icon={<ShieldX size={14} />} onClick={() => { setNote(''); setModal('reject'); }}>Reject</Button><Button size="sm" variant="primary" icon={<ShieldCheck size={14} />} onClick={() => { setNote(''); setModal('approve'); }}>Approve & publish</Button></>
              : <span className="text-[12px] text-lp-ink-2">Only approvers can decide.</span>}
          </div>
        )}
        {a.approval?.decision === 'rejected' && a.status === 'draft' && <Note className="mt-4" tone="bad" icon={<ShieldX size={14} />} title={`Rejected by ${a.approval.decidedBy}`}>{a.approval.note || 'No note left.'}</Note>}

        <div role="tablist" className="mt-5 flex gap-1 border-b border-lp-line">
          {([['performance', 'Performance'], ['recipients', `Recipients · ${m.targeted.toLocaleString()}`], ['config', 'Configuration']] as [Tab, string][]).map(([k, l]) => (
            <button key={k} role="tab" aria-selected={tab === k} onClick={() => { setRecState('all'); setTab(k); }}
              className={cx('-mb-px border-b-2 px-3 py-2.5 text-[13px] transition-colors', tab === k ? 'border-lp-brand font-semibold text-lp-brand' : 'border-transparent text-lp-ink-2 hover:text-lp-ink')}>{l}</button>
          ))}
          <span className="ms-auto self-center"><SimTag /></span>
        </div>

        <div className="py-5">
          {tab === 'performance' && <Performance a={a} rows={rows} canSeePeople={role.can.recipients} onSeeAll={(st) => { setRecState(st); setTab('recipients'); }} />}
          {tab === 'recipients' && (role.can.recipients ? <Recipients key={recState} initialState={recState} a={a} rows={rows} onExport={role.can.export ? exportRecipients : undefined} /> : <Empty icon={<Lock size={18} />} title="Recipient details are restricted">Your role can see totals but not individual recipients.</Empty>)}
          {tab === 'config' && <Config a={a} />}
          {tab === 'log' && <DeliveryLog a={a} rows={rows} />}
          {tab === 'activity' && <Activity a={a} />}
        </div>
      </div>

      <Modal open={modal === 'pause'} onOpenChange={(v) => !v && setModal(null)} title="Pause this announcement?"
        description="It disappears from devices at their next app open. Recipients, stats and settings are kept, and you can resume any time."
        footer={<><Button variant="ghost" onClick={() => setModal(null)}>Keep live</Button><Button variant="primary" onClick={() => { actions.setStatus(a.id, 'paused', note || undefined); setModal(null); toast.success('Paused'); }}>Pause</Button></>}>
        <ul className="list-disc space-y-1 ps-5 text-[12.5px] text-lp-ink-2"><li>Pushes already sent stay on lock screens.</li><li>Inbox copies stay in users’ Notifications.</li>{a.type === 'policy' && <li>Acknowledgements already recorded are kept; reminders stop while paused.</li>}{a.type === 'password_expiry' && <li>The trigger keeps running but delivers nothing while paused.</li>}</ul>
        <Field label="Reason (optional, logged)" className="mt-3"><Input value={note} onChange={(e) => setNote(e.target.value)} /></Field>
      </Modal>
      <Modal open={modal === 'resume'} onOpenChange={(v) => !v && setModal(null)} title="Resume this announcement?"
        description={`It becomes visible again for eligible users at their next app open${windowOf(a).end && windowOf(a).end! < Date.now() ? '. Its end date has passed, so it will expire immediately.' : '.'}`}
        footer={<><Button variant="ghost" onClick={() => setModal(null)}>Not now</Button><Button variant="primary" onClick={() => { actions.setStatus(a.id, 'active'); setModal(null); toast.success('Resumed'); }}>Resume</Button></>}>
        <p className="text-[12.5px] text-lp-ink-2">People who dismissed it keep their dismissal. Nobody receives a second push.</p>
      </Modal>
      <Modal open={modal === 'cancel'} onOpenChange={(v) => !v && setModal(null)} title="Cancel this announcement?"
        description="Cancelling is permanent. It is cleared from every device at the next app open and can’t be resumed. Duplicate it if you need it again."
        footer={<><Button variant="ghost" onClick={() => setModal(null)}>Keep it</Button><Button variant="danger" disabled={!note.trim()} onClick={() => { actions.setStatus(a.id, 'cancelled', note); setModal(null); toast.success('Cancelled'); }}>Cancel announcement</Button></>}>
        <Field label="Reason" hint="Required. Shown in the activity log."><Textarea autoFocus rows={2} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
      </Modal>
      <Modal open={modal === 'template'} onOpenChange={(v) => !v && setModal(null)} title="Save as template" description="Keeps type, content, look, button and behavior."
        footer={<><Button variant="ghost" onClick={() => setModal(null)}>Cancel</Button><Button variant="primary" disabled={!note.trim()} onClick={() => { actions.templateFrom(a, note.trim(), `From “${a.name}”`); setModal(null); toast.success('Template saved'); }}>Save template</Button></>}>
        <Field label="Template name"><Input autoFocus value={note} onChange={(e) => setNote(e.target.value)} /></Field>
      </Modal>
      <Modal open={modal === 'approve' || modal === 'reject'} onOpenChange={(v) => !v && setModal(null)} title={modal === 'approve' ? 'Approve and publish?' : 'Reject this announcement?'}
        description={modal === 'approve' ? 'It goes live at its scheduled time for the full audience.' : 'It returns to the author as a draft with your note.'}
        footer={<><Button variant="ghost" onClick={() => setModal(null)}>Cancel</Button><Button variant={modal === 'approve' ? 'primary' : 'danger'} disabled={modal === 'reject' && !note.trim()} onClick={() => { actions.decide(a.id, modal === 'approve' ? 'approved' : 'rejected', note.trim()); setModal(null); toast.success(modal === 'approve' ? 'Approved' : 'Rejected'); }}>{modal === 'approve' ? 'Approve & publish' : 'Reject'}</Button></>}>
        <Field label={modal === 'approve' ? 'Note (optional)' : 'What should change?'}><Textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
      </Modal>
    </div>
  );
}

// ---------------- Performance ----------------
function Stat({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: 'bad' | 'warn' | 'ok' }) {
  return (
    <div className="min-w-0 border-lp-line px-4 py-3 [&:not(:last-child)]:border-r">
      <p title={label} className="truncate text-[11.5px] text-lp-ink-3">{label}</p>
      <p className={cx('mt-1 text-[20px] font-semibold leading-none tabular-nums', tone === 'bad' ? 'text-lp-bad' : tone === 'warn' ? 'text-lp-warn' : 'text-lp-ink')}>{value}</p>
      {sub && <p title={sub} className="mt-1 truncate text-[11px] text-lp-ink-3">{sub}</p>}
    </div>
  );
}

function Performance({ a, rows, canSeePeople, onSeeAll }: { a: Announcement; rows: RecRow[]; canSeePeople: boolean; onSeeAll: (s: RecState) => void }) {
  const m = metrics(rows);
  const data = series(rows, a);
  const isPolicy = a.type === 'policy' && a.policy.requiresAck;
  const hasAction = a.primaryAction.kind !== 'none';
  const actLabel = a.primaryAction.label.en || ACTION_META[a.primaryAction.kind].label;
  const started = rows.some((r) => r.state !== 'queued');

  const stats: { label: string; value: string; sub?: string; tone?: 'bad' | 'warn' | 'ok' }[] = [];
  // Same five stats for every announcement type, so rows read alike across the list.
  stats.push({ label: 'Targeted', value: Math.max(0, m.targeted - m.failed).toLocaleString() }); // failures are counted separately below
  stats.push({ label: 'Unique views', value: m.views.toLocaleString(), sub: `${pct(m.viewRate)} view rate` });
  stats.push({ label: 'Unread', value: m.unread.toLocaleString() });
  stats.push({ label: 'Dismissed', value: m.dismissed.toLocaleString() });
  stats.push({ label: 'Delivery failures', value: m.failed.toLocaleString(), tone: m.failed ? 'bad' : undefined });

  // The stat row shows for every status; before delivery starts it reads as zeros with no rates.
  const statRow = (
    <div className="grid overflow-hidden rounded-[6px] border border-lp-line bg-lp-surface" style={{ gridTemplateColumns: `repeat(${Math.min(stats.length, 7)}, minmax(0,1fr))` }}>
      {stats.slice(0, 7).map((st) => <Stat key={st.label} {...st} sub={started ? st.sub : undefined} />)}
    </div>
  );
  if (!started) {
    return (
      <div className="flex flex-col gap-4">
        {statRow}
        <Empty icon={<BarChart3 size={18} />} title="No delivery data yet">{a.status === 'draft' ? 'This is a draft. Publish it to start collecting results.' : a.status === 'in_review' ? 'Results start after it is approved and goes live.' : `It goes live ${windowText(a).split('→')[0].trim()}, and ${m.targeted.toLocaleString()} recipients are queued.`}</Empty>
      </div>
    );
  }

  const lineKeys = [{ k: 'views', l: 'Views', c: 'var(--lp-s1)' }, ...(isPolicy ? [{ k: 'acks', l: 'Acknowledgements', c: 'var(--lp-s2)' }] : hasAction ? [{ k: 'clicks', l: 'Button taps', c: 'var(--lp-s2)' }] : []), ...(a.behavior.dismissal === 'dismissible' ? [{ k: 'dismissals', l: 'Dismissals', c: 'var(--lp-s3)' }] : [])];

  return (
    <div className="flex flex-col gap-4">
      {statRow}
      {a.type === 'new_feature' && <Note tone="info" icon={<Info size={14} />}>“Tapped” counts button taps. Whether people actually used {linkLabel(a.feature.linkType)} needs a feature-used event from the app (backend prerequisite).</Note>}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Panel title="Engagement over time" description="Per day since it went live.">
          {data.length > 1 ? (
            <>
              <div className="mb-2 flex flex-wrap gap-4" aria-hidden>{lineKeys.map((k) => <span key={k.k} className="inline-flex items-center gap-1.5 text-[12px] text-lp-ink-2"><span className="h-[3px] w-[14px] rounded-full" style={{ background: k.c }} />{k.l}</span>)}</div>
              <div className="h-[230px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data} margin={{ top: 6, right: 8, bottom: 0, left: -12 }}>
                    <CartesianGrid stroke="var(--lp-grid)" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--lp-ink-3)' }} tickLine={false} axisLine={{ stroke: 'var(--lp-line)' }} minTickGap={18} />
                    <YAxis tick={{ fontSize: 11, fill: 'var(--lp-ink-3)' }} tickLine={false} axisLine={false} allowDecimals={false} />
                    <RTooltip cursor={{ stroke: 'var(--lp-line-strong)' }} contentStyle={{ background: 'var(--lp-surface)', border: '1px solid var(--lp-line)', borderRadius: 6, fontSize: 12, color: 'var(--lp-ink)' }} labelStyle={{ color: 'var(--lp-ink)', fontWeight: 600 }} />
                    {lineKeys.map((k) => <Line key={k.k} type="monotone" dataKey={k.k} name={k.l} stroke={k.c} strokeWidth={2} dot={false} activeDot={{ r: 5, strokeWidth: 2, stroke: 'var(--lp-surface)' }} />)}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </>
          ) : <p className="py-10 text-center text-[12.5px] text-lp-ink-3">Less than a day of data. The trend appears after the first full day.</p>}
        </Panel>
        <Panel title="Where recipients are now" description={`Each of the ${m.targeted.toLocaleString()} targeted recipients, counted once.`}>
          <OutcomeBar rows={rows} isPolicy={isPolicy} actLabel={hasAction ? actLabel : null} />
        </Panel>
      </div>

      <FollowUp rows={rows} isPolicy={isPolicy} canSeePeople={canSeePeople} onSeeAll={onSeeAll} />
    </div>
  );
}

// ---------------- Recipients ----------------
// The same four buckets for every type and status, matching the Performance stats:
// Live + Dismissed = Unique views, Not opened yet = Unread.
type Bucket = 'live' | 'not_opened' | 'dismissed' | 'failed';
const BUCKETS: { key: Bucket; label: string; tone: 'ok' | 'mute' | 'bad' }[] = [
  { key: 'live', label: 'Live', tone: 'ok' },
  { key: 'not_opened', label: 'Not opened yet', tone: 'mute' },
  { key: 'dismissed', label: 'Dismissed', tone: 'mute' },
  { key: 'failed', label: 'Delivery failed', tone: 'bad' },
];
function bucketOf(r: RecRow): Bucket | null {
  if (r.state === 'failed') return 'failed';
  if (r.state === 'queued') return null; // not sent yet: counted only under All
  if (r.state === 'dismissed') return 'dismissed';
  return r.shownAt ? 'live' : 'not_opened';
}

// Badge shows the bucket; the exact state (or failure reason) is in the tooltip.
function RecBadge({ r }: { r: RecRow }) {
  const b = BUCKETS.find((x) => x.key === bucketOf(r));
  return <Tip label={r.failReason ?? REC_STATE[r.state].label}><span><Badge tone={b?.tone ?? REC_STATE[r.state].tone}>{b?.label ?? REC_STATE[r.state].label}</Badge></span></Tip>;
}

function Recipients({ a, rows, onExport, initialState = 'all' }: { a: Announcement; rows: RecRow[]; onExport?: (r: RecRow[]) => void; initialState?: RecState | 'all' }) {
  // "See all" links from Performance can ask for an exact state (e.g. Overdue); it shows as an extra removable chip.
  const [state, setState] = useState<Bucket | RecState | 'all'>(initialState);
  const [q, setQ] = useState('');
  const [page, setPage] = useState(0);
  const counts = useMemo(() => { const c: Partial<Record<Bucket, number>> = {}; rows.forEach((r) => { const b = bucketOf(r); if (b) c[b] = (c[b] ?? 0) + 1; }); return c; }, [rows]);
  const isBucket = BUCKETS.some((b) => b.key === state);
  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    return rows.filter((r) => (state === 'all' || (isBucket ? bucketOf(r) === state : r.state === state)) && (!s || r.user.name.toLowerCase().includes(s) || r.user.msisdn.includes(s) || r.user.id.toLowerCase().includes(s)));
  }, [rows, state, isBucket, q]);
  const per = 15; const pages = Math.max(1, Math.ceil(filtered.length / per));
  const view = filtered.slice(page * per, page * per + per);
  const chip = (on: boolean) => cx('h-[28px] rounded-full border px-3 text-[12px]', on ? 'border-lp-brand bg-lp-brand text-lp-brand-ink' : 'border-lp-line bg-lp-surface text-lp-ink-2 hover:border-lp-line-strong');
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <button onClick={() => { setState('all'); setPage(0); }} className={chip(state === 'all')}>All <span className="tabular-nums opacity-80">{rows.length.toLocaleString()}</span></button>
        {BUCKETS.map((b) => (
          <button key={b.key} onClick={() => { setState(b.key); setPage(0); }} className={chip(state === b.key)}>
            {b.label} <span className="tabular-nums opacity-80">{(counts[b.key] ?? 0).toLocaleString()}</span>
          </button>
        ))}
        {state !== 'all' && !isBucket && (
          <button onClick={() => { setState('all'); setPage(0); }} className={chip(true)} aria-label={`Clear ${REC_STATE[state as RecState].label} filter`}>
            {REC_STATE[state as RecState].label} <span className="tabular-nums opacity-80">{filtered.length.toLocaleString()}</span> ×
          </button>
        )}
        <div className="relative ms-auto">
          <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-lp-ink-3" />
          <Input aria-label="Search recipients" placeholder="Name, number or ID" value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} className="w-[230px] pl-9" />
        </div>
        {onExport && <Button icon={<Download size={14} />} onClick={() => onExport(filtered)}>Export to Excel</Button>}
      </div>
      <div className="overflow-x-auto rounded-[6px] border border-lp-line bg-lp-surface">
        <table className="w-full min-w-[960px] text-[12.5px]">
          <thead><tr className="bg-lp-head text-left text-[12px] text-lp-ink">
            {['User', 'Channel', 'State', 'First shown', 'Dismissed', 'Button tapped', 'Platform · app'].map((h) => <th key={h} className="px-4 py-2.5 font-medium">{h}</th>)}
          </tr></thead>
          <tbody>
            {view.map((r) => (
              <tr key={r.user.id} className="border-t border-lp-line hover:bg-lp-brand-tint">
                <td className="px-4 py-2.5"><p className="font-medium text-lp-ink">{r.user.name}</p><p className="text-[11px] text-lp-ink-3">{r.user.id} · {r.user.msisdn}</p></td>
                <td className="px-4 py-2.5 text-lp-ink-2">{r.user.channel}</td>
                <td className="px-4 py-2.5"><RecBadge r={r} /></td>
                <td className="px-4 py-2.5 tabular-nums text-lp-ink-2">{r.shownAt ? fmt(r.shownAt) : '—'}</td>
                <td className="px-4 py-2.5 tabular-nums text-lp-ink-2">{r.dismissedAt ? fmt(r.dismissedAt) : '—'}</td>
                <td className="px-4 py-2.5 tabular-nums text-lp-ink-2">{r.tappedAt ? fmt(r.tappedAt) : '—'}</td>
                <td className="px-4 py-2.5 text-lp-ink-2">{r.user.platform === 'ios' ? 'iOS' : r.user.platform[0].toUpperCase() + r.user.platform.slice(1)} · {r.user.appVersion}</td>
              </tr>
            ))}
            {view.length === 0 && <tr><td colSpan={7} className="px-4 py-10 text-center text-lp-ink-3">No recipients in this state{q ? ` matching “${q}”` : ''}.</td></tr>}
          </tbody>
        </table>
        <div className="flex items-center justify-between border-t border-lp-line px-4 py-2.5 text-[12px] text-lp-ink-3">
          <span>Showing {filtered.length ? page * per + 1 : 0}–{Math.min(filtered.length, page * per + per)} of {filtered.length.toLocaleString()}</span>
          <span className="flex gap-2"><Button size="sm" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</Button><Button size="sm" disabled={page >= pages - 1} onClick={() => setPage(page + 1)}>Next</Button></span>
        </div>
      </div>
    </div>
  );
}

// ---------------- Configuration ----------------
function Config({ a }: { a: Announcement }) {
  const [lang, setLang] = useState<Lang>('en');
  const [dark, setDark] = useState(false);
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="grid gap-4 md:grid-cols-2">
        <Panel title="Content">
          <Kv k="Title">{a.title.en || a.title.ar || '—'}</Kv>
          <Kv k="Arabic"><span dir="rtl">{a.title.ar || 'Falls back to English'}</span></Kv>
          <Kv k="Category">{a.category.replace('_', ' ')}</Kv>
          <Kv k="Button">{a.primaryAction.kind === 'none' ? 'None' : `${a.primaryAction.label.en} → ${a.primaryAction.kind === 'screen' ? linkLabel(a.primaryAction.linkType) : ACTION_META[a.primaryAction.kind].label}`}</Kv>
        </Panel>
        <Panel title="Look">
          <Kv k="Presentation">{FORMAT_META[a.appearance.format].label}</Kv>
          <Kv k="Style">{a.appearance.style}</Kv>
          <Kv k="Severity">{PRIORITY_META[a.priority].label}</Kv>
        </Panel>
        <Panel title="Audience">
          <Kv k="Who">{audienceSummary(a.audience)}</Kv>
          {a.audience.mode === 'filter' && <Kv k="Rules">{a.audience.rules.length}</Kv>}
          <Kv k="Platforms">{(['android', 'ios', 'huawei'] as const).filter((p) => a.audience.platforms[p].enabled).map((p) => `${p === 'ios' ? 'iOS' : p} ${a.audience.platforms[p].minVersion || 'any'}${a.audience.platforms[p].minBuild ? `(${a.audience.platforms[p].minBuild})` : ''}`).join(', ') || 'All'}</Kv>
        </Panel>
        <Panel title="Schedule & delivery">
          <Kv k="Window">{windowText(a)}</Kv>
          <Kv k="Channels">{(['banner', 'push', 'inbox', 'sms', 'email'] as const).filter((k) => k === 'banner' ? a.channels.banner : a.channels[k].enabled).map((k) => CHANNEL_META[k].label).join(', ')}</Kv>
          <Kv k="Force send">{a.channels.forceSend ? 'Yes' : 'No'}</Kv>
        </Panel>
        <Panel title="Behavior" className="md:col-span-2">
          <div className="grid gap-x-8 md:grid-cols-2">
            <Kv k="Dismissal">{DISMISS_META[a.behavior.dismissal].label}</Kv>
            <Kv k="Frequency">{FREQUENCY_META[a.behavior.frequency]}</Kv>
            <Kv k="Ends">{ENDS_META[a.behavior.ends]}</Kv>
            <Kv k="Where">{a.behavior.placements.map(placementLabel).join(', ')}</Kv>
            <Kv k="Clear when not matching">{a.behavior.clearWhenNotMatching ? 'Yes' : 'No'}</Kv>
            <Kv k="Dedup">{a.behavior.dedup.enabled ? `${a.behavior.dedup.windowDays} day window` : 'Off'}</Kv>
          </div>
        </Panel>
      </div>
      <div className="flex flex-col items-center gap-3">
        <div className="flex gap-2"><Segmented size="sm" value={lang} onChange={setLang} options={[{ value: 'en', label: 'EN' }, { value: 'ar', label: 'AR' }]} /><Segmented size="sm" value={dark ? 'd' : 'l'} onChange={(v) => setDark(v === 'd')} options={[{ value: 'l', label: 'Light' }, { value: 'd', label: 'Dark' }]} /></div>
        <PhonePreview a={a} user={SAMPLE_USERS[0]} lang={lang} dark={dark} at={Date.now()} surface="inapp" placement={a.behavior.placements[0] ?? 'home_top'} />
      </div>
    </div>
  );
}

// ---------------- Delivery log ----------------
function DeliveryLog({ a, rows }: { a: Announcement; rows: RecRow[] }) {
  const s = useNotif();
  const [open, setOpen] = useState<string | null>(null);
  const derived = useMemo(() => {
    const out: { id: string; at: number; status: string; tone: 'ok' | 'bad' | 'mute' | 'info' | 'violet'; what: string; why: string[] }[] = [];
    rows.filter((r) => r.state === 'failed').slice(0, 12).forEach((r) => out.push({ id: 'f' + r.user.id, at: r.deliveredAt ?? Date.now(), status: 'Failed', tone: 'bad', what: `${r.user.name} · push`, why: [`Resolved via recipient_partner_ids → ${r.user.partnerId}`, r.failReason ?? 'Unknown', 'Banner still shows at next app open'] }));
    rows.filter((r) => r.state === 'cleared_not_matching' || r.state === 'cleared_action').slice(0, 8).forEach((r) => out.push({ id: 'c' + r.user.id, at: (r.tappedAt ?? r.shownAt ?? Date.now()) + 1000, status: 'Cleared', tone: 'info', what: `${r.user.name}`, why: [r.state === 'cleared_action' ? 'Button tapped and “clear after action” is on' : 'User no longer matches the filter (password changed)'] }));
    rows.filter((r) => r.shownAt).slice(0, 14).forEach((r) => out.push({ id: 's' + r.user.id, at: r.deliveredAt!, status: 'Sent', tone: 'ok', what: `${r.user.name} · banner${a.channels.push.enabled ? ' + push' : ''}`, why: [`Matched: ${audienceSummary(a.audience)}`, `Platform ${r.user.platform} ${r.user.appVersion}(${r.user.build}) passes version rules`, a.behavior.dedup.enabled ? `Dedup: first delivery in ${a.behavior.dedup.windowDays}-day window` : 'Dedup off'] }));
    return out.sort((x, y) => y.at - x.at);
  }, [rows, a]);
  const stored = s.logs.filter((l) => l.sourceId === a.id || l.reason.includes(a.name));
  return (
    <div className="overflow-hidden rounded-[6px] border border-lp-line bg-lp-surface">
      <div className="border-b border-lp-line px-4 py-3 text-[12px] text-lp-ink-3">Each row explains why a delivery was sent, skipped, cleared or failed. Uses the shared Execution Logs.</div>
      {[...stored.map((l) => ({ id: l.id, at: Date.parse(l.at), status: l.status[0].toUpperCase() + l.status.slice(1), tone: (l.status === 'failed' ? 'bad' : l.status === 'sent' ? 'ok' : l.status === 'cleared' ? 'info' : 'mute') as 'ok' | 'bad' | 'mute' | 'info', what: l.event, why: l.trace ?? [l.reason] })), ...derived].slice(0, 60).map((r) => (
        <div key={r.id} className="border-b border-lp-line last:border-b-0">
          <button onClick={() => setOpen(open === r.id ? null : r.id)} className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-[12.5px] hover:bg-lp-surface-2">
            {open === r.id ? <ChevronDown size={14} className="text-lp-ink-3" /> : <ChevronRight size={14} className="text-lp-ink-3" />}
            <span className="w-[120px] shrink-0 tabular-nums text-lp-ink-3">{fmt(r.at)}</span>
            <Badge tone={r.tone}>{r.status}</Badge>
            <span className="min-w-0 flex-1 truncate text-lp-ink">{r.what}</span>
            <span className="text-[11.5px] text-lp-brand">Why?</span>
          </button>
          {open === r.id && <ol className="mb-2 ml-[52px] mr-4 list-decimal space-y-1 rounded-[5px] bg-lp-surface-2 py-2 pl-8 pr-3 text-[12px] text-lp-ink-2">{r.why.map((w, i) => <li key={i}>{w}</li>)}</ol>}
        </div>
      ))}
      {derived.length + stored.length === 0 && <Empty title="Nothing delivered yet">Logs appear once it goes live.</Empty>}
    </div>
  );
}

function Activity({ a }: { a: Announcement }) {
  const s = useNotif();
  const list = s.audit.filter((e) => e.targetId === a.id);
  return (
    <ol className="relative ml-2 border-l border-lp-line">
      {list.map((e) => (
        <li key={e.id} className="mb-4 ml-5">
          <span className="absolute -left-[5px] mt-1.5 size-[9px] rounded-full border-2 border-lp-surface bg-lp-brand" />
          <p className="text-[13px] text-lp-ink"><b>{e.action}</b> · {e.actor} <span className="text-lp-ink-3">({e.role})</span></p>
          <p className="text-[11.5px] text-lp-ink-3">{fmt(e.at)}{e.detail ? ` · ${e.detail}` : ''}</p>
        </li>
      ))}
      {list.length === 0 && <li className="ml-5 text-[12.5px] text-lp-ink-3">No activity yet.</li>}
    </ol>
  );
}

// ---------------- Where recipients are now ----------------
// One 100% bar: every targeted recipient sits in exactly one segment, so the
// shares add up and a single failure stays visible.
type Seg = { key: string; label: string; n: number; bar: string; icon?: React.ReactNode };

function outcomeSegments(rows: RecRow[], isPolicy: boolean, actLabel: string | null): Seg[] {
  const c: Record<string, number> = {};
  const inc = (k: string) => { c[k] = (c[k] ?? 0) + 1; };
  for (const r of rows) {
    if (r.state === 'failed') inc('failed');
    else if (r.state === 'queued') inc('queued');
    else if (isPolicy) {
      if (r.state === 'acknowledged') inc('ack');
      else if (r.state === 'overdue') inc('overdue');
      else if (r.state === 'pending_seen' || (r.shownAt && r.state !== 'pending_not_opened')) inc('seen');
      else inc('unopened');
    } else if (r.tappedAt && actLabel) inc('tapped');
    else if (r.state === 'dismissed') inc('dismissed');
    else if (r.shownAt) inc('viewed');
    else inc('unopened');
  }
  const segs: Seg[] = isPolicy
    ? [
        { key: 'ack', label: 'Acknowledged', n: c.ack ?? 0, bar: 'bg-lp-ok' },
        { key: 'seen', label: 'Seen, not acknowledged', n: c.seen ?? 0, bar: 'bg-amber-400 dark:bg-amber-500' },
        { key: 'unopened', label: 'Not opened', n: c.unopened ?? 0, bar: 'bg-slate-300 dark:bg-slate-600' },
        { key: 'overdue', label: 'Overdue', n: c.overdue ?? 0, bar: 'bg-lp-bad', icon: <AlertTriangle size={12} className="text-lp-bad" /> },
        { key: 'queued', label: 'Queued', n: c.queued ?? 0, bar: 'bg-slate-200 dark:bg-slate-700' },
        { key: 'failed', label: 'Delivery failed', n: c.failed ?? 0, bar: 'bg-slate-700 dark:bg-slate-300', icon: <XCircle size={12} className="text-lp-ink-2" /> },
      ]
    : [
        ...(actLabel ? [{ key: 'tapped', label: `Tapped “${actLabel}”`, n: c.tapped ?? 0, bar: 'bg-blue-800 dark:bg-blue-300' }] : []),
        { key: 'viewed', label: actLabel ? 'Viewed, no tap' : 'Viewed', n: c.viewed ?? 0, bar: 'bg-blue-600 dark:bg-blue-500' },
        { key: 'dismissed', label: 'Viewed, then dismissed', n: c.dismissed ?? 0, bar: 'bg-blue-300 dark:bg-blue-800' },
        { key: 'unopened', label: 'Not opened', n: c.unopened ?? 0, bar: 'bg-slate-300 dark:bg-slate-600' },
        { key: 'queued', label: 'Queued', n: c.queued ?? 0, bar: 'bg-slate-200 dark:bg-slate-700' },
        { key: 'failed', label: 'Delivery failed', n: c.failed ?? 0, bar: 'bg-lp-bad', icon: <XCircle size={12} className="text-lp-bad" /> },
      ];
  return segs.filter((s) => s.n > 0);
}

const share = (n: number, total: number) => {
  if (!total || !n) return '0%';
  const p = (n / total) * 100;
  return p < 1 ? '<1%' : `${Math.round(p)}%`;
};

function OutcomeBar({ rows, isPolicy, actLabel }: { rows: RecRow[]; isPolicy: boolean; actLabel: string | null }) {
  const total = rows.length;
  const segs = outcomeSegments(rows, isPolicy, actLabel);
  const [hover, setHover] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex h-[14px] w-full gap-[2px] overflow-hidden rounded-[4px]" role="img" aria-label={segs.map((s) => `${s.label} ${s.n}`).join(', ')}>
        {segs.map((s) => (
          <div
            key={s.key}
            title={`${s.label}: ${s.n.toLocaleString()} (${share(s.n, total)})`}
            onMouseEnter={() => setHover(s.key)}
            onMouseLeave={() => setHover(null)}
            className={cx('h-full min-w-[4px] transition-opacity duration-150', s.bar, hover && hover !== s.key && 'opacity-40')}
            style={{ flexGrow: s.n, flexBasis: 0 }}
          />
        ))}
      </div>
      <ul className="flex flex-col">
        {segs.map((s) => (
          <li
            key={s.key}
            onMouseEnter={() => setHover(s.key)}
            onMouseLeave={() => setHover(null)}
            className={cx('flex items-center gap-2.5 border-t border-lp-line py-2 text-[12.5px] first:border-t-0 transition-opacity', hover && hover !== s.key && 'opacity-50')}
          >
            <span className={cx('size-[10px] shrink-0 rounded-[3px]', s.bar)} aria-hidden />
            <span className="flex min-w-0 flex-1 items-center gap-1.5 text-lp-ink">{s.icon}<span className="truncate">{s.label}</span></span>
            <b className="tabular-nums font-semibold text-lp-ink">{s.n.toLocaleString()}</b>
            <span className="w-[38px] text-right tabular-nums text-lp-ink-3">{share(s.n, total)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ---------------- Needs follow-up ----------------
// The people this announcement has not landed with yet, grouped by what to do
// next, with a jump to the filtered recipient list.
function FollowUp({ rows, isPolicy, canSeePeople, onSeeAll }: { rows: RecRow[]; isPolicy: boolean; canSeePeople: boolean; onSeeAll: (s: RecState) => void }) {
  const groups: { state: RecState; title: string; hint: string; tone: 'bad' | 'warn' | 'mute' }[] = isPolicy
    ? [
        { state: 'overdue', title: 'Overdue', hint: 'Past the deadline without acknowledging. Follow up directly.', tone: 'bad' },
        { state: 'pending_not_opened', title: 'Not opened', hint: 'Have not opened the policy yet.', tone: 'warn' },
        { state: 'pending_seen', title: 'Seen, not acknowledged', hint: 'Opened it but have not confirmed.', tone: 'warn' },
        { state: 'failed', title: 'Delivery failed', hint: 'Could not be reached. It shows when they next open the app.', tone: 'bad' },
      ]
    : [
        { state: 'not_opened', title: 'Not opened yet', hint: 'Received it but have not seen it in the app.', tone: 'mute' },
        { state: 'failed', title: 'Delivery failed', hint: 'Could not be reached. It shows when they next open the app.', tone: 'bad' },
      ];
  const filled = groups.map((g) => ({ ...g, people: rows.filter((r) => r.state === g.state) })).filter((g) => g.people.length > 0);
  const total = filled.reduce((n, g) => n + g.people.length, 0);

  return (
    <Panel title="Needs follow-up" description={total ? `${total.toLocaleString()} of ${rows.length.toLocaleString()} recipients have not been reached or have not responded yet.` : 'Everyone it was sent to has been reached.'}>
      {total === 0 ? (
        <p className="py-6 text-center text-[12.5px] text-lp-ink-3">Nothing to follow up on.</p>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {filled.map((g) => {
            const reasons = g.state === 'failed'
              ? Object.entries(g.people.reduce<Record<string, number>>((acc, r) => { const k = r.failReason ?? 'Unknown'; acc[k] = (acc[k] ?? 0) + 1; return acc; }, {}))
              : [];
            return (
              <div key={g.state} className="flex flex-col rounded-[6px] border border-lp-line p-3">
                <div className="flex items-baseline justify-between gap-2">
                  <span className={cx('text-[13px] font-semibold', g.tone === 'bad' ? 'text-lp-bad' : 'text-lp-ink')}>{g.title}</span>
                  <b className="text-[18px] font-semibold tabular-nums text-lp-ink">{g.people.length.toLocaleString()}</b>
                </div>
                <p className="mt-0.5 text-[11.5px] text-lp-ink-3">{g.hint}</p>
                {reasons.length > 0 && (
                  <ul className="mt-2 flex flex-col gap-0.5 text-[12px] text-lp-ink-2">
                    {reasons.map(([why, n]) => <li key={why} className="flex justify-between gap-2"><span className="truncate">{why}</span><span className="tabular-nums">{n}</span></li>)}
                  </ul>
                )}
                {canSeePeople && (
                  <>
                    <ul className="mt-2 flex flex-col border-t border-lp-line pt-2 text-[12px]">
                      {g.people.slice(0, 3).map((r) => (
                        <li key={r.user.id} className="flex items-center justify-between gap-2 py-0.5">
                          <span className="truncate text-lp-ink">{r.user.name}</span>
                          <span className="shrink-0 tabular-nums text-lp-ink-3">{r.user.msisdn}</span>
                        </li>
                      ))}
                    </ul>
                    {g.people.length > 3 && (
                      <button onClick={() => onSeeAll(g.state)} className="mt-2 self-start text-[12px] font-medium text-lp-brand hover:underline">
                        See all {g.people.length.toLocaleString()} →
                      </button>
                    )}
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}
    </Panel>
  );
}
