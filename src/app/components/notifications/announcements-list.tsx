// Announcement Center: overview, filters, list and timeline.
import React, { useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  Plus, Search, MoreHorizontal, Pencil, Copy, Pause, Play, Ban, Trash2, Bookmark, Eye, List, GanttChart, ArrowUpDown,
  Smartphone, Bell, Inbox, MessageSquare, Mail, Megaphone, RotateCcw, Lock,
} from 'lucide-react';
import type { Announcement, AnnStatus, AnnType } from './types';
import { effectiveStatus, simulate, metrics, windowOf, fmt, pct, audienceSummary, DAY } from './engine';
import { STATUS_META, TYPE_META, TYPE_ORDER, PRIORITY_META, ROLES_ADMIN } from './catalog';
import { useNotif, actions, currentRole } from './store';
import { windowText } from './composer';
import {
  Badge, Button, Input, Select, MenuRoot, MenuItem, MenuSep, Modal, Empty, Meter, cx, AnnIcon, Tip, SimTag, Segmented, Textarea, Field,
} from './ui';

type SortKey = 'updated' | 'start' | 'priority' | 'name' | 'reach';

export function AnnouncementsList({ onNew, onOpen, onEdit }: { onNew: (type?: AnnType) => void; onOpen: (id: string) => void; onEdit: (id: string) => void }) {
  const s = useNotif();
  const role = currentRole(s);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<AnnStatus | 'all'>('all');
  const [type, setType] = useState<AnnType | 'all'>('all');
  const [prio, setPrio] = useState<string>('all');
  const [sort, setSort] = useState<SortKey>('updated');
  const [view, setView] = useState<'list' | 'timeline'>('list');
  const [confirm, setConfirm] = useState<null | { kind: 'cancel' | 'delete' | 'pause'; a: Announcement }>(null);
  const [reason, setReason] = useState('');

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
      : sort === 'reach' ? y.m.targeted - x.m.targeted
      : Date.parse(y.a.updatedAt) - Date.parse(x.a.updatedAt));
  }, [scoped, q, status, type, prio, sort]);

  const live = scoped.filter((e) => e.eff === 'active');
  const pendingAck = live.filter((e) => e.a.type === 'policy').reduce((n, e) => n + e.m.pending + e.m.overdue, 0);
  const overdue = live.filter((e) => e.a.type === 'policy').reduce((n, e) => n + e.m.overdue, 0);
  const delivered = live.reduce((n, e) => n + e.m.delivered, 0);
  const views = live.reduce((n, e) => n + e.m.views, 0);
  const reachLive = new Set<string>();
  const kpis: { k: AnnStatus | 'all' | 'pending_ack'; label: string; value: string; sub: string; onClick: () => void; tone?: string }[] = [
    { k: 'active', label: 'Live now', value: String(counts.active ?? 0), sub: `${live.reduce((n, e) => n + e.m.targeted, 0).toLocaleString()} recipients`, onClick: () => setStatus('active') },
    { k: 'scheduled', label: 'Scheduled', value: String(counts.scheduled ?? 0), sub: nextStart(scoped.filter((e) => e.eff === 'scheduled').map((e) => e.a)), onClick: () => setStatus('scheduled') },
    { k: 'draft', label: 'Drafts & review', value: String((counts.draft ?? 0) + (counts.in_review ?? 0)), sub: counts.in_review ? `${counts.in_review} waiting for approval` : 'None waiting for approval', onClick: () => setStatus(counts.in_review ? 'in_review' : 'draft') },
    { k: 'pending_ack', label: 'Pending acknowledgements', value: pendingAck.toLocaleString(), sub: overdue ? `${overdue.toLocaleString()} overdue` : 'None overdue', onClick: () => { setStatus('active'); setType('policy'); }, tone: overdue ? 'bad' : undefined },
    { k: 'all', label: 'View rate · live', value: delivered ? pct(views / delivered) : '—', sub: `${views.toLocaleString()} of ${delivered.toLocaleString()} delivered`, onClick: () => { setStatus('active'); setSort('reach'); } },
  ];
  void reachLive;

  const statuses: (AnnStatus | 'all')[] = ['all', 'active', 'scheduled', 'in_review', 'paused', 'draft', 'expired', 'cancelled'];

  return (
    <div className="lp-scope lp-scroll h-full overflow-y-auto bg-lp-canvas text-lp-ink">
      <div className="mx-auto max-w-[1360px] px-6 py-5">
        {/* overview */}
        <div className="grid grid-cols-2 overflow-hidden rounded-[6px] border border-lp-line bg-lp-surface md:grid-cols-5">
          {kpis.map((k, i) => (
            <button key={k.label} onClick={k.onClick} className={cx('group px-4 py-3.5 text-left transition-colors hover:bg-lp-brand-tint', i > 0 && 'md:border-l md:border-lp-line', i % 2 === 1 && 'border-l border-lp-line md:border-l')}>
              <p className="text-[11.5px] text-lp-ink-3 group-hover:text-lp-brand">{k.label}</p>
              <p className={cx('mt-1 text-[22px] font-semibold leading-none tabular-nums', k.tone === 'bad' ? 'text-lp-bad' : 'text-lp-ink')}>{k.value}</p>
              <p className="mt-1 truncate text-[11px] text-lp-ink-3">{k.sub}</p>
            </button>
          ))}
        </div>

        {/* toolbar */}
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <div className="relative w-full max-w-[320px]">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-lp-ink-3" />
            <Input aria-label="Search announcements" placeholder="Search name, title or author" value={q} onChange={(e) => setQ(e.target.value)} className="pl-9" />
          </div>
          <Select aria-label="Type" value={type} onChange={(e) => setType(e.target.value as AnnType | 'all')} className="w-[170px]">
            <option value="all">All types</option>{TYPE_ORDER.map((t) => <option key={t} value={t}>{TYPE_META[t].label}</option>)}
          </Select>
          <Select aria-label="Priority" value={prio} onChange={(e) => setPrio(e.target.value)} className="w-[140px]">
            <option value="all">Any priority</option>{Object.entries(PRIORITY_META).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </Select>
          <div className="flex items-center gap-1.5">
            <ArrowUpDown size={14} className="text-lp-ink-3" />
            <Select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value as SortKey)} className="w-[160px]">
              <option value="updated">Recently updated</option><option value="start">Start date</option><option value="priority">Priority</option><option value="reach">Most recipients</option><option value="name">Name A–Z</option>
            </Select>
          </div>
          {(q || type !== 'all' || prio !== 'all' || status !== 'all') && <Button variant="ghost" size="sm" icon={<RotateCcw size={13} />} onClick={() => { setQ(''); setType('all'); setPrio('all'); setStatus('all'); }}>Clear filters</Button>}
          <div className="ms-auto flex items-center gap-2">
            <Segmented value={view} onChange={setView} ariaLabel="View" options={[{ value: 'list', label: <span className="inline-flex items-center gap-1.5"><List size={14} />List</span> }, { value: 'timeline', label: <span className="inline-flex items-center gap-1.5"><GanttChart size={14} />Timeline</span> }]} />
            {role.can.create && (
              <MenuRoot trigger={<Button variant="primary" icon={<Plus size={15} />}>New announcement</Button>}>
                {TYPE_ORDER.map((t) => <MenuItem key={t} icon={<AnnIcon name={TYPE_META[t].icon} size={14} />} hint={TYPE_META[t].automated ? 'Auto' : undefined} onSelect={() => onNew(t)}>{TYPE_META[t].label}</MenuItem>)}
              </MenuRoot>
            )}
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {statuses.filter((st) => st === 'all' || counts[st]).map((st) => (
            <button key={st} onClick={() => setStatus(st)} aria-pressed={status === st}
              className={cx('inline-flex h-[28px] items-center gap-1.5 rounded-full border px-3 text-[12px] transition-colors', status === st ? 'border-lp-brand bg-lp-brand text-lp-brand-ink' : 'border-lp-line bg-lp-surface text-lp-ink-2 hover:border-lp-line-strong')}>
              {st === 'all' ? 'All' : STATUS_META[st].label}<span className="tabular-nums opacity-75">{counts[st] ?? 0}</span>
            </button>
          ))}
          <span className="ms-auto flex items-center gap-2 text-[11.5px] text-lp-ink-3">
            {role.id === 'channel_manager' && <span className="inline-flex items-center gap-1"><Lock size={12} />Showing your scope: {role.scopeLabel}</span>}
            <SimTag />
          </span>
        </div>

        {view === 'timeline' ? <Timeline items={filtered.map((e) => ({ a: e.a, eff: e.eff }))} onOpen={onOpen} /> : (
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
                {filtered.map(({ a, eff, m, readOnly }) => (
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

function Timeline({ items, onOpen }: { items: { a: Announcement; eff: AnnStatus }[]; onOpen: (id: string) => void }) {
  const now = Date.now();
  const start = now - 7 * DAY; const days = 21; const end = start + days * DAY;
  const dayLabels = Array.from({ length: days }, (_, i) => start + i * DAY);
  const rows = items.filter((i) => !['draft', 'in_review'].includes(i.eff));
  const tone: Partial<Record<AnnStatus, string>> = { active: 'bg-lp-brand', scheduled: 'bg-lp-info/60 border border-dashed border-lp-info', paused: 'bg-lp-warn/70', expired: 'bg-lp-mute/40', cancelled: 'bg-lp-bad/40' };
  return (
    <div className="mt-3 overflow-x-auto rounded-[6px] border border-lp-line bg-lp-surface">
      <div className="min-w-[980px]">
        <div className="grid border-b border-lp-line" style={{ gridTemplateColumns: `240px repeat(${days}, 1fr)` }}>
          <div className="px-4 py-2 text-[11.5px] font-medium text-lp-ink-3">Announcement</div>
          {dayLabels.map((d) => <div key={d} className={cx('py-2 text-center text-[10.5px] tabular-nums', Math.abs(d + DAY / 2 - now) < DAY / 2 ? 'font-bold text-lp-brand' : 'text-lp-ink-3')}>{fmt(d, 'Asia/Riyadh', { time: false }).split(' ')[0]}</div>)}
        </div>
        <div className="relative">
          <div className="pointer-events-none absolute bottom-0 top-0 w-px bg-lp-bad" style={{ left: `calc(240px + (100% - 240px) * ${(now - start) / (end - start)})` }} aria-hidden />
          {rows.map(({ a, eff }) => {
            const w = windowOf(a);
            const s0 = Math.max(start, w.start ?? start), e0 = Math.min(end, w.end ?? end);
            const visible = e0 > s0;
            return (
              <button key={a.id} onClick={() => onOpen(a.id)} className="grid w-full items-center border-b border-lp-line text-left last:border-b-0 hover:bg-lp-brand-tint" style={{ gridTemplateColumns: `240px 1fr` }}>
                <span className="flex min-w-0 items-center gap-2 px-4 py-2.5 text-[12.5px]"><AnnIcon name={a.appearance.icon} size={13} className="shrink-0 text-lp-ink-3" /><span className="truncate text-lp-ink">{a.name}</span></span>
                <span className="relative block h-[36px]">
                  {visible && (
                    <Tip label={`${STATUS_META[eff].label} · ${windowText(a)}`}>
                      <span className={cx('absolute top-1/2 flex h-[18px] -translate-y-1/2 items-center overflow-hidden rounded-[4px] px-1.5 text-[10.5px] font-medium text-white', tone[eff] ?? 'bg-lp-mute/40')}
                        style={{ left: `${((s0 - start) / (end - start)) * 100}%`, width: `${Math.max(1.2, ((e0 - s0) / (end - start)) * 100)}%` }}>
                        <span className="truncate">{PRIORITY_META[a.priority].rank >= 2 ? PRIORITY_META[a.priority].label : ''}</span>
                      </span>
                    </Tip>
                  )}
                </span>
              </button>
            );
          })}
          {rows.length === 0 && <p className="px-4 py-10 text-center text-[12.5px] text-lp-ink-3">Nothing scheduled in these three weeks.</p>}
        </div>
        <div className="flex flex-wrap gap-4 border-t border-lp-line px-4 py-2.5 text-[11.5px] text-lp-ink-2">
          {(['active', 'scheduled', 'paused', 'expired', 'cancelled'] as AnnStatus[]).map((st) => <span key={st} className="inline-flex items-center gap-1.5"><span className={cx('h-[10px] w-[18px] rounded-[3px]', tone[st])} />{STATUS_META[st].label}</span>)}
          <span className="inline-flex items-center gap-1.5"><span className="h-[12px] w-px bg-lp-bad" />Now</span>
        </div>
      </div>
    </div>
  );
}
