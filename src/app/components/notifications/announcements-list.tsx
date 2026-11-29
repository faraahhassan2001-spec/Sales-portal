// Announcement Center: overview, filters and list.
import React, { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  Plus, Search, MoreHorizontal, Pencil, Copy, Pause, Play, Ban, Trash2, Bookmark, Eye,
  Smartphone, Bell, Inbox, MessageSquare, Mail, Megaphone, RotateCcw, Lock, Radio, CalendarClock, ShieldCheck, Hourglass,
  ChevronDown, ChevronLeft, ChevronRight, Download,
} from 'lucide-react';
import type { Announcement, AnnStatus, AnnType } from './types';
import { effectiveStatus, simulate, metrics, windowOf, fmt, pct, rel, audienceSummary, DAY, toCsv, download } from './engine';
import { STATUS_META, TYPE_META, TYPE_ORDER, PRIORITY_META, ROLES_ADMIN } from './catalog';
import type { Tone } from './catalog';
import { useNotif, actions, currentRole } from './store';
import { windowText } from './composer';
import {
  Badge, Button, Input, Select, MenuRoot, MenuItem, MenuSep, Modal, Empty, Meter, cx, AnnIcon, Tip, SimTag, Textarea, Field, TONE,
} from './ui';

type SortKey = 'updated' | 'start' | 'end' | 'priority' | 'name' | 'reach';

export function AnnouncementsList({ onNew, onOpen, onEdit }: { onNew: (type?: AnnType) => void; onOpen: (id: string) => void; onEdit: (id: string) => void }) {
  const s = useNotif();
  const role = currentRole(s);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<AnnStatus | 'all'>('all');
  const [type, setType] = useState<AnnType | 'all'>('all');
  const [prio, setPrio] = useState<string>('all');
  const [sort, setSort] = useState<SortKey>('updated');
  const [confirm, setConfirm] = useState<null | { kind: 'cancel' | 'delete' | 'pause'; a: Announcement }>(null);
  const [reason, setReason] = useState('');
  const [page, setPage] = useState(0);
  useEffect(() => { setPage(0); }, [status, type, prio, sort]);

  const now = Date.now();
  const enriched = useMemo(() => s.announcements.map((a) => {
    const eff = effectiveStatus(a, now);
    const rows = simulate(a, role, now);
    const m = metrics(rows);
    const visibleToRole = role.id !== 'channel_manager' || a.ownerScope === 'channel_manager' || rows.length > 0;
    const readOnly = role.id === 'channel_manager' && a.ownerScope !== 'channel_manager';
    return { a, eff, m, visibleToRole, readOnly };
  }), [s.announcements, role, now]);

  const scoped = enriched.filter((e) => e.visibleToRole);
  const counts = useMemo(() => { const c: Record<string, number> = { all: scoped.length }; scoped.forEach((e) => { c[e.eff] = (c[e.eff] ?? 0) + 1; }); return c; }, [scoped]);
  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    const list = scoped.filter((e) => (status === 'all' || e.eff === status) && (type === 'all' || e.a.type === type) && (prio === 'all' || e.a.priority === prio)
      && (!t || e.a.name.toLowerCase().includes(t) || e.a.title.en.toLowerCase().includes(t) || e.a.title.ar.includes(t) || e.a.createdBy.toLowerCase().includes(t)));
    const start = (x: Announcement) => windowOf(x).start ?? Infinity;
    return list.sort((x, y) => sort === 'name' ? x.a.name.localeCompare(y.a.name)
      : sort === 'priority' ? PRIORITY_META[y.a.priority].rank - PRIORITY_META[x.a.priority].rank
      : sort === 'start' ? start(x.a) - start(y.a)
      : sort === 'end' ? (windowOf(x.a).end ?? Infinity) - (windowOf(y.a).end ?? Infinity)
      : sort === 'reach' ? y.m.targeted - x.m.targeted
      : Date.parse(y.a.updatedAt) - Date.parse(x.a.updatedAt));
  }, [scoped, q, status, type, prio, sort]);

  const live = scoped.filter((e) => e.eff === 'active');
  const pendingAck = live.filter((e) => e.a.type === 'policy').reduce((n, e) => n + e.m.pending + e.m.overdue, 0);
  const overdue = live.filter((e) => e.a.type === 'policy').reduce((n, e) => n + e.m.overdue, 0);
  const ending = live
    .filter((e) => { const end = windowOf(e.a).end; return end !== null && end > now && end <= now + 7 * DAY; })
    .sort((x, y) => windowOf(x.a).end! - windowOf(y.a).end!);
  const acked = live.filter((e) => e.a.type === 'policy').reduce((n, e) => n + e.m.acknowledged, 0);
  const ackRate = acked + pendingAck ? acked / (acked + pendingAck) : 0;
  const nextSched = scoped.filter((e) => e.eff === 'scheduled').map((e) => windowOf(e.a).start).filter((x): x is number => x !== null && x > now).sort((x, y) => x - y)[0];
  const kpis: { label: string; value: string; unit: string; sub: React.ReactNode; icon: React.ReactNode; tone: Tone; pulse?: boolean; extra?: React.ReactNode; active: boolean; onClick: () => void }[] = [
    {
      label: 'Live now', value: String(counts.active ?? 0), unit: 'announcements', icon: <Radio size={15} />, tone: 'ok', pulse: (counts.active ?? 0) > 0,
      sub: <>Reaching <b className="font-semibold text-lp-ink">{live.reduce((n, e) => n + e.m.targeted, 0).toLocaleString()}</b> recipients</>,
      active: status === 'active' && type === 'all' && sort === 'updated',
      onClick: () => { setStatus('active'); setType('all'); setSort('updated'); },
    },
    {
      label: 'Scheduled', value: String(counts.scheduled ?? 0), unit: 'queued', icon: <CalendarClock size={15} />, tone: 'info',
      sub: nextSched ? <>Next <b className="font-semibold text-lp-ink">{rel(nextSched, now)}</b> · {fmt(nextSched)}</> : 'Nothing queued',
      active: status === 'scheduled',
      onClick: () => { setStatus('scheduled'); setType('all'); setSort('start'); },
    },
    {
      label: 'Unacknowledged', value: pendingAck.toLocaleString(), unit: 'people', icon: <ShieldCheck size={15} />, tone: overdue ? 'bad' : 'warn',
      extra: <Meter value={ackRate} tone="ok" className="!h-[4px]" />,
      sub: <><b className="font-semibold text-lp-ink">{pct(ackRate)}</b> acknowledged{overdue ? <> · <span className="font-semibold text-lp-bad">{overdue.toLocaleString()} overdue</span></> : null}</>,
      active: status === 'active' && type === 'policy',
      onClick: () => { setStatus('active'); setType('policy'); setSort('updated'); },
    },
    {
      label: 'Ending this week', value: String(ending.length), unit: ending.length === 1 ? 'announcement' : 'announcements', icon: <Hourglass size={15} />, tone: 'violet',
      sub: ending.length ? <>Next <b className="font-semibold text-lp-ink">{rel(windowOf(ending[0].a).end!, now)}</b> · {ending[0].a.name}</> : 'Nothing ends in the next 7 days',
      active: sort === 'end',
      onClick: () => { setStatus('active'); setType('all'); setSort('end'); },
    },
  ];

  const statuses: (AnnStatus | 'all')[] = ['all', 'active', 'scheduled', 'in_review', 'paused', 'draft', 'expired', 'cancelled'];
  const hasFilters = !!(q || type !== 'all' || prio !== 'all' || status !== 'all' || sort !== 'updated');
  const clearFilters = () => { setQ(''); setType('all'); setPrio('all'); setStatus('all'); setSort('updated'); };

  // pagination (resets when the result set changes)
  const PER = 20;
  const pages = Math.max(1, Math.ceil(filtered.length / PER));
  const safePage = Math.min(page, pages - 1);
  const pageRows = filtered.slice(safePage * PER, safePage * PER + PER);
  const from = filtered.length ? safePage * PER + 1 : 0;
  const to = Math.min(filtered.length, safePage * PER + PER);

  function exportList() {
    const head = ['Name', 'Type', 'Status', 'Priority', 'Audience', 'Recipients', 'Window', 'Views', 'View rate'];
    const body = filtered.map(({ a, eff, m }) => [a.name, TYPE_META[a.type].label, STATUS_META[eff].label, PRIORITY_META[a.priority].label, audienceSummary(a.audience), m.targeted, windowText(a), m.views, pct(m.viewRate)]);
    download('announcements.csv', toCsv([head, ...body]));
    toast.success(`Exported ${filtered.length} announcements`, { description: 'CSV opens in Excel.' });
  }

  return (
    <div className="lp-scope lp-scroll h-full overflow-y-auto bg-lp-canvas text-lp-ink">
      {/* action header (same pattern as the Portal's list pages) */}
      <div className="sticky top-0 z-20 flex h-[48px] shrink-0 items-center justify-between gap-3 border-b border-lp-line bg-lp-surface px-6">
        <div className="flex h-[32px] w-full max-w-[340px] items-center rounded-[4px] border border-lp-line bg-lp-surface transition-colors focus-within:border-lp-brand">
          <Search size={14} className="ml-3 mr-2 shrink-0 text-lp-ink-3" />
          <input aria-label="Search announcements" placeholder="Search..." value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }}
            className="h-full min-w-0 flex-1 bg-transparent pr-3 text-[13px] text-lp-ink outline-none placeholder:text-lp-ink-3 focus-visible:outline-none" />
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <MenuRoot trigger={
            <button className="flex h-[32px] items-center gap-2 rounded-[4px] border border-lp-brand px-3 text-[13px] font-medium text-lp-brand transition-colors hover:bg-lp-brand-tint">
              Operations <ChevronDown size={14} />
            </button>
          }>
            <MenuItem icon={<Download size={14} />} disabled={!role.can.export || filtered.length === 0} onSelect={exportList}>Export list</MenuItem>
            <MenuItem icon={<RotateCcw size={14} />} disabled={!hasFilters} onSelect={clearFilters}>Clear filters</MenuItem>
          </MenuRoot>
          {role.can.create && (
            <MenuRoot trigger={<button className="h-[32px] rounded-[4px] bg-lp-brand px-4 text-[13px] font-semibold text-lp-brand-ink shadow-sm transition-colors hover:bg-lp-brand-hover active:scale-[0.98]">Create</button>}>
              {TYPE_ORDER.map((t) => <MenuItem key={t} icon={<AnnIcon name={TYPE_META[t].icon} size={14} />} hint={TYPE_META[t].automated ? 'Auto' : undefined} onSelect={() => onNew(t)}>{TYPE_META[t].label}</MenuItem>)}
            </MenuRoot>
          )}
          <div className="ml-2 flex h-[24px] items-center gap-4 border-l border-lp-line pl-4">
            <span className="text-[12px] tabular-nums text-lp-ink-2">{from}-{to} / {filtered.length}</span>
            <div className="flex items-center gap-1">
              <button aria-label="Previous page" disabled={safePage === 0} onClick={() => setPage(safePage - 1)} className="flex size-[28px] items-center justify-center rounded-[4px] border border-lp-line text-lp-ink-2 transition-colors hover:text-lp-ink disabled:cursor-not-allowed disabled:opacity-40"><ChevronLeft size={16} /></button>
              <button aria-label="Next page" disabled={safePage >= pages - 1} onClick={() => setPage(safePage + 1)} className="flex size-[28px] items-center justify-center rounded-[4px] border border-lp-line text-lp-ink-2 transition-colors hover:text-lp-ink disabled:cursor-not-allowed disabled:opacity-40"><ChevronRight size={16} /></button>
            </div>
          </div>
        </div>
      </div>
      <div className="mx-auto max-w-[1360px] px-6 py-5">
        {/* overview */}
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
          {kpis.map((k, i) => (
            <button key={k.label} onClick={k.onClick} aria-pressed={k.active}
              className={cx('group relative flex min-w-0 flex-col gap-3 overflow-hidden rounded-[12px] border bg-lp-surface px-5 py-4 text-left shadow-[0_1px_2px_rgba(0,11,37,0.04)] transition-[border-color,box-shadow,background-color]',
                k.active ? 'border-lp-brand bg-lp-brand-tint' : 'border-lp-line hover:border-lp-line-strong hover:shadow-[var(--lp-shadow)]')}>
              <span className="flex items-center justify-between gap-2">
                <span className="flex min-w-0 items-center gap-2.5">
                  <span className={cx('relative inline-flex size-[28px] shrink-0 items-center justify-center rounded-[7px]', TONE[k.tone])}>
                    {k.icon}
                    {k.pulse && <span className="absolute -right-0.5 -top-0.5 flex size-[8px]"><span className="absolute inline-flex size-full animate-ping rounded-full bg-lp-ok opacity-60 motion-reduce:animate-none" /><span className="relative inline-flex size-[8px] rounded-full border border-lp-surface bg-lp-ok" /></span>}
                  </span>
                  <span className={cx('truncate text-[12.5px] font-medium', k.active ? 'text-lp-brand' : 'text-lp-ink-2')}>{k.label}</span>
                </span>
              </span>
              <span className="flex items-baseline gap-1.5">
                <span className="text-[28px] font-semibold leading-none tracking-[-0.02em] tabular-nums text-lp-ink">{k.value}</span>
                <span className="text-[12px] text-lp-ink-3">{k.unit}</span>
              </span>
              {k.extra}
              <span className="truncate text-[11.5px] text-lp-ink-2">{k.sub}</span>
              {k.active && <span className="absolute inset-x-0 bottom-0 h-[2px] bg-lp-brand" aria-hidden />}
            </button>
          ))}
        </div>

        {/* toolbar */}
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <Select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value as AnnStatus | 'all')} className="w-[160px]">
            {statuses.filter((st) => st === 'all' || counts[st] || st === status).map((st) => (
              <option key={st} value={st}>{st === 'all' ? 'All statuses' : STATUS_META[st].label} ({counts[st] ?? 0})</option>
            ))}
          </Select>
          <Select aria-label="Type" value={type} onChange={(e) => setType(e.target.value as AnnType | 'all')} className="w-[170px]">
            <option value="all">All types</option>{TYPE_ORDER.map((t) => <option key={t} value={t}>{TYPE_META[t].label}</option>)}
          </Select>
          <Select aria-label="Priority" value={prio} onChange={(e) => setPrio(e.target.value)} className="w-[140px]">
            <option value="all">Any priority</option>{Object.entries(PRIORITY_META).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </Select>
          {hasFilters && <Button variant="ghost" size="sm" icon={<RotateCcw size={13} />} onClick={clearFilters}>Clear filters</Button>}
          <div className="ms-auto flex items-center gap-3">
            {role.id === 'channel_manager' && <span className="inline-flex items-center gap-1 text-[11.5px] text-lp-ink-3"><Lock size={12} />Your scope: {role.scopeLabel}</span>}
            <SimTag />
          </div>
        </div>

        {(
          <div className="mt-3 overflow-x-auto rounded-[6px] border border-lp-line bg-lp-surface">
            <table className="w-full min-w-[1080px]">
              <thead>
                <tr className="bg-lp-head text-left text-[12px] text-lp-ink">
                  <th className="px-4 py-3 font-medium">Announcement</th>
                  <th className="px-3 py-3 font-medium">Status</th>
                  <th className="px-3 py-3 font-medium">Priority</th>
                  <th className="px-3 py-3 font-medium">Audience</th>
                  <th className="px-3 py-3 font-medium">Window</th>
                  <th className="px-3 py-3 font-medium">Channels</th>
                  <th className="px-3 py-3 font-medium">Performance</th>
                  <th className="w-[52px] px-3 py-3"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map(({ a, eff, m, readOnly }) => (
                  <tr key={a.id} onClick={() => (a.status === 'draft' && !readOnly ? onEdit(a.id) : onOpen(a.id))} className="cursor-pointer border-t border-lp-line text-[12.5px] transition-colors hover:bg-lp-brand-tint">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <span className={cx('inline-flex size-[32px] shrink-0 items-center justify-center rounded-[6px]', eff === 'active' ? 'bg-lp-brand-soft text-lp-brand' : 'bg-lp-surface-3 text-lp-ink-3')}><AnnIcon name={a.appearance.icon} size={15} /></span>
                        <div className="min-w-0">
                          <p className="flex items-center gap-1.5 truncate font-medium text-lp-ink">{a.name || 'Untitled'}{readOnly && <Tip label="Outside your scope: read only"><Lock size={11} className="text-lp-ink-3" /></Tip>}</p>
                          <p className="max-w-[260px] truncate text-[11.5px] text-lp-ink-3">{TYPE_META[a.type].label} · {a.title.en || a.title.ar || 'No title yet'}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3"><Tip label={STATUS_META[eff].hint}><span><Badge tone={STATUS_META[eff].tone} dot>{STATUS_META[eff].label}</Badge></span></Tip></td>
                    <td className="px-3 py-3"><span className={cx('text-[12px] font-medium', a.priority === 'critical' ? 'text-lp-bad' : a.priority === 'high' ? 'text-lp-warn' : 'text-lp-ink-2')}>{PRIORITY_META[a.priority].label}</span></td>
                    <td className="px-3 py-3"><p className="max-w-[170px] truncate text-lp-ink" title={audienceSummary(a.audience)}>{audienceSummary(a.audience)}</p><p className="text-[11.5px] tabular-nums text-lp-ink-3">{m.targeted.toLocaleString()} {a.type === 'password_expiry' ? 'in window' : 'recipients'}</p></td>
                    <td className="px-3 py-3 text-[12px] text-lp-ink-2"><span className="block max-w-[170px] truncate" title={windowText(a)}>{windowText(a)}</span></td>
                    <td className="px-3 py-3"><ChannelIcons a={a} /></td>
                    <td className="w-[140px] px-3 py-3"><PerfCell a={a} m={m} eff={eff} /></td>
                    <td className="px-3 py-3" onClick={(e) => e.stopPropagation()}>
                      <MenuRoot trigger={<button aria-label={`Actions for ${a.name}`} className="inline-flex size-[30px] items-center justify-center rounded-[4px] text-lp-ink-2 hover:bg-lp-surface-3"><MoreHorizontal size={16} /></button>}>
                        <MenuItem icon={<Eye size={14} />} onSelect={() => onOpen(a.id)}>Open</MenuItem>
                        <MenuItem icon={<Pencil size={14} />} disabled={readOnly || !role.can.edit || ['cancelled', 'expired'].includes(eff)} onSelect={() => onEdit(a.id)}>Edit</MenuItem>
                        <MenuItem icon={<Copy size={14} />} disabled={!role.can.create} onSelect={() => { const c = actions.duplicate(a.id); if (c) { toast.success('Duplicated as a draft'); onEdit(c.id); } }}>Duplicate</MenuItem>
                        <MenuItem icon={<Bookmark size={14} />} disabled={!role.can.create} onSelect={() => { actions.templateFrom(a, `${a.name} template`, `From “${a.name}”`); toast.success('Saved as template'); }}>Save as template</MenuItem>
                        <MenuSep />
                        {eff === 'paused'
                          ? <MenuItem icon={<Play size={14} />} disabled={readOnly || !role.can.manage} onSelect={() => { actions.setStatus(a.id, 'active'); toast.success('Resumed'); }}>Resume</MenuItem>
                          : <MenuItem icon={<Pause size={14} />} disabled={readOnly || !role.can.manage || !['active', 'scheduled'].includes(eff)} onSelect={() => setConfirm({ kind: 'pause', a })}>Pause</MenuItem>}
                        <MenuItem icon={<Ban size={14} />} danger disabled={readOnly || !role.can.manage || !['active', 'scheduled', 'paused', 'in_review'].includes(eff)} onSelect={() => { setReason(''); setConfirm({ kind: 'cancel', a }); }}>Cancel</MenuItem>
                        {a.status === 'draft' && <MenuItem icon={<Trash2 size={14} />} danger disabled={readOnly || !role.can.edit} onSelect={() => setConfirm({ kind: 'delete', a })}>Delete draft</MenuItem>}
                      </MenuRoot>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filtered.length === 0 && (
              scoped.length === 0
                ? <Empty icon={<Megaphone size={18} />} title="No announcements yet" action={role.can.create && <Button variant="primary" icon={<Plus size={15} />} onClick={() => onNew()}>Create your first announcement</Button>}>Announcements show up in the dealer app as banners, cards or pop-ups, with push and inbox copies if you want them.</Empty>
                : <Empty icon={<Search size={18} />} title="Nothing matches these filters" action={<Button onClick={() => { setQ(''); setType('all'); setPrio('all'); setStatus('all'); }}>Clear filters</Button>}>Try another status or search term.</Empty>
            )}
          </div>
        )}
        <p className="mt-3 text-[11.5px] text-lp-ink-3">Signed in as {role.person} · {ROLES_ADMIN[role.id].name}. Change the demo role in Notification Settings.</p>
      </div>

      <Modal open={confirm?.kind === 'pause'} onOpenChange={(v) => !v && setConfirm(null)} title={`Pause “${confirm?.a.name}”?`} description="Hidden from devices at their next app open. Stats and recipients are kept; resume any time."
        footer={<><Button variant="ghost" onClick={() => setConfirm(null)}>Keep live</Button><Button variant="primary" onClick={() => { actions.setStatus(confirm!.a.id, 'paused'); setConfirm(null); toast.success('Paused'); }}>Pause</Button></>}><p className="text-[12.5px] text-lp-ink-2">Pushes already sent stay on lock screens.</p></Modal>
      <Modal open={confirm?.kind === 'cancel'} onOpenChange={(v) => !v && setConfirm(null)} title={`Cancel “${confirm?.a.name}”?`} description="Permanent. Cleared from every device at the next app open. Duplicate it if you need it again."
        footer={<><Button variant="ghost" onClick={() => setConfirm(null)}>Keep it</Button><Button variant="danger" disabled={!reason.trim()} onClick={() => { actions.setStatus(confirm!.a.id, 'cancelled', reason); setConfirm(null); toast.success('Cancelled'); }}>Cancel announcement</Button></>}>
        <Field label="Reason" hint="Required. Shown in the activity log."><Textarea autoFocus rows={2} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
      </Modal>
      <Modal open={confirm?.kind === 'delete'} onOpenChange={(v) => !v && setConfirm(null)} title={`Delete draft “${confirm?.a.name}”?`} description="The draft is removed permanently. Nobody has seen it, so no users are affected."
        footer={<><Button variant="ghost" onClick={() => setConfirm(null)}>Keep draft</Button><Button variant="danger" onClick={() => { actions.remove(confirm!.a.id); setConfirm(null); toast.success('Draft deleted'); }}>Delete draft</Button></>}><p className="text-[12.5px] text-lp-ink-2">This can’t be undone.</p></Modal>
    </div>
  );
}

function nextStart(list: Announcement[]) {
  const starts = list.map((a) => windowOf(a).start).filter((x): x is number => x !== null && x > Date.now()).sort((x, y) => x - y);
  return starts.length ? `Next ${fmt(starts[0])}` : 'Nothing queued';
}

function ChannelIcons({ a }: { a: Announcement }) {
  const items = [
    { on: a.channels.banner, i: <Smartphone size={14} />, l: 'App Banner' },
    { on: a.channels.push.enabled, i: <Bell size={14} />, l: 'Push' },
    { on: a.channels.inbox.enabled, i: <Inbox size={14} />, l: 'App Inbox' },
    { on: a.channels.sms.enabled, i: <MessageSquare size={14} />, l: 'SMS' },
    { on: a.channels.email.enabled, i: <Mail size={14} />, l: 'Email' },
  ].filter((x) => x.on);
  return <span className="flex items-center gap-1.5 text-lp-ink-2">{items.map((x) => <Tip key={x.l} label={x.l}><span aria-label={x.l}>{x.i}</span></Tip>)}</span>;
}

function PerfCell({ a, m, eff }: { a: Announcement; m: ReturnType<typeof metrics>; eff: AnnStatus }) {
  if (['draft', 'in_review'].includes(eff) || m.delivered === 0) return <span className="text-[11.5px] text-lp-ink-3">{eff === 'scheduled' ? 'Queued' : '—'}</span>;
  if (a.type === 'policy' && a.policy.requiresAck) {
    return (
      <Tip label={`${m.acknowledged.toLocaleString()} acknowledged · ${m.pending.toLocaleString()} pending · ${m.overdue.toLocaleString()} overdue`}>
        <div><div className="mb-1 flex justify-between text-[11.5px]"><span className="text-lp-ink-2">Acknowledged</span><span className="font-semibold tabular-nums text-lp-ink">{pct(m.ackRate)}</span></div><Meter value={m.ackRate} tone={m.overdue ? 'warn' : 'ok'} /></div>
      </Tip>
    );
  }
  return (
    <Tip label={`${m.views.toLocaleString()} views of ${m.delivered.toLocaleString()} delivered${a.primaryAction.kind !== 'none' ? ` · ${pct(m.ctr)} click-through` : ''}`}>
      <div><div className="mb-1 flex justify-between text-[11.5px]"><span className="text-lp-ink-2">Viewed</span><span className="font-semibold tabular-nums text-lp-ink">{pct(m.viewRate)}</span></div><Meter value={m.viewRate} /></div>
    </Tip>
  );
}

