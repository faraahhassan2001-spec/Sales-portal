// Execution logs (shared) and Notification settings (governance).
import React, { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Search, Download, ChevronDown, ChevronRight, RotateCcw, ShieldCheck, CircleCheck, CircleDashed, TriangleAlert, Lock, Check as CheckIcon, Minus } from 'lucide-react';
import type { ExecLog, RoleId } from './types';
import { ROLES_ADMIN, QUIET_SCREENS, LINK_TYPES, PLACEHOLDERS, TYPE_META, CHANNEL_META } from './catalog';
import { simulate, metrics, effectiveStatus, fmt, toCsv, download, DAY } from './engine';
import { useNotif, actions, currentRole } from './store';
import { Badge, Button, Panel, Segmented, Input, Select, Toggle, Check, Note, Empty, Modal, cx, SimTag } from './ui';

export function LogsPage() {
  const s = useNotif();
  const role = currentRole(s);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('all');
  const [source, setSource] = useState('all');
  const [range, setRange] = useState<'1' | '7' | '30'>('7');
  const [open, setOpen] = useState<string | null>(null);

  const all = useMemo(() => {
    const derived: ExecLog[] = [];
    for (const a of s.announcements) {
      const eff = effectiveStatus(a);
      if (['draft', 'in_review'].includes(eff) || !a.publishedAt) continue;
      const m = metrics(simulate(a, role));
      if (!m.delivered && !m.failed) continue;
      const at = a.publishedAt;
      derived.push({ id: `d-${a.id}`, at, source: 'announcement', sourceId: a.id, sourceName: a.name, event: 'delivery.summary', channel: 'banner', status: 'sent', reason: `${m.delivered.toLocaleString()} delivered · ${m.views.toLocaleString()} seen`, trace: ['Event announcement.published', 'Template: Announcement delivery (shared)', 'Recipients via recipient_partner_ids', `Dedup ${a.behavior.dedup.enabled ? 'on' : 'off'}`] });
      if (m.failed) derived.push({ id: `f-${a.id}`, at, source: 'announcement', sourceId: a.id, sourceName: a.name, event: 'notification.send', channel: 'push', status: 'failed', reason: `${m.failed} push deliveries failed (expired tokens / unreachable devices). Banner still shows at next app open.` });
      if (m.cleared) derived.push({ id: `c-${a.id}`, at: new Date(Date.parse(at) + DAY).toISOString(), source: 'announcement', sourceId: a.id, sourceName: a.name, event: 'banner.cleared', status: 'cleared', reason: `${m.cleared} cleared automatically (${a.type === 'password_expiry' ? 'no longer matching: password changed' : 'after button tap'}).` });
    }
    return [...s.logs, ...derived].sort((x, y) => Date.parse(y.at) - Date.parse(x.at));
  }, [s.logs, s.announcements, role]);

  const since = Date.now() - Number(range) * DAY;
  const list = all.filter((l) => Date.parse(l.at) >= since && (status === 'all' || l.status === status) && (source === 'all' || l.source === source)
    && (!q.trim() || (l.sourceName + l.reason + l.event + (l.recipient ?? '')).toLowerCase().includes(q.trim().toLowerCase())));
  const counts = list.reduce<Record<string, number>>((m, l) => { m[l.status] = (m[l.status] ?? 0) + 1; return m; }, {});

  return (
    <div className="lp-scope lp-scroll h-full overflow-y-auto bg-lp-canvas text-lp-ink">
      <div className="mx-auto flex max-w-[1280px] flex-col gap-4 px-6 py-5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full max-w-[300px]"><Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-lp-ink-3" /><Input aria-label="Search logs" placeholder="Search source, reason or recipient" value={q} onChange={(e) => setQ(e.target.value)} className="pl-9" /></div>
          <Select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)} className="w-[160px]"><option value="all">Any status</option>{['sent', 'resolved', 'deduplicated', 'skipped', 'cleared', 'failed'].map((x) => <option key={x} value={x}>{x[0].toUpperCase() + x.slice(1)}</option>)}</Select>
          <Select aria-label="Source" value={source} onChange={(e) => setSource(e.target.value)} className="w-[160px]"><option value="all">Any source</option><option value="trigger">Triggers</option><option value="announcement">Announcements</option></Select>
          <Segmented value={range} onChange={setRange} ariaLabel="Range" options={[{ value: '1', label: '24 h' }, { value: '7', label: '7 days' }, { value: '30', label: '30 days' }]} />
          <div className="ms-auto flex items-center gap-2"><SimTag />{role.can.export && <Button icon={<Download size={14} />} onClick={() => { download('execution_logs.csv', toCsv([['Time', 'Source', 'Name', 'Event', 'Channel', 'Status', 'Recipient', 'Reason'], ...list.map((l) => [fmt(l.at), l.source, l.sourceName, l.event, l.channel ?? '', l.status, l.recipient ?? '', l.reason])])); toast.success(`Exported ${list.length} log rows`); }}>Export</Button>}</div>
        </div>
        <div className="flex flex-wrap gap-4 text-[12px] text-lp-ink-2">{Object.entries(counts).map(([k, v]) => <span key={k}><b className="tabular-nums text-lp-ink">{v}</b> {k}</span>)}</div>
        <div className="overflow-hidden rounded-[6px] border border-lp-line bg-lp-surface">
          <div className="grid grid-cols-[28px_130px_110px_minmax(0,1fr)_minmax(0,1.6fr)] gap-3 bg-lp-head px-4 py-2.5 text-[12px] font-medium text-lp-ink"><span /><span>Time</span><span>Status</span><span>Source</span><span>What happened</span></div>
          {list.slice(0, 120).map((l) => (
            <div key={l.id} className="border-t border-lp-line">
              <button onClick={() => setOpen(open === l.id ? null : l.id)} className="grid w-full grid-cols-[28px_130px_110px_minmax(0,1fr)_minmax(0,1.6fr)] items-center gap-3 px-4 py-2.5 text-left text-[12.5px] hover:bg-lp-surface-2">
                {open === l.id ? <ChevronDown size={14} className="text-lp-ink-3" /> : <ChevronRight size={14} className="text-lp-ink-3" />}
                <span className="tabular-nums text-lp-ink-3">{fmt(l.at)}</span>
                <span><Badge tone={l.status === 'failed' ? 'bad' : l.status === 'sent' ? 'ok' : l.status === 'deduplicated' ? 'violet' : l.status === 'cleared' ? 'info' : 'mute'}>{l.status}</Badge></span>
                <span className="min-w-0 truncate"><span className="text-lp-ink">{l.sourceName}</span><span className="text-lp-ink-3"> · {l.source}</span></span>
                <span className="min-w-0 truncate text-lp-ink-2">{l.channel && <b className="text-lp-ink">{CHANNEL_META[l.channel].label}: </b>}{l.reason}</span>
              </button>
              {open === l.id && (
                <div className="mb-3 ml-[56px] mr-4 rounded-[5px] bg-lp-surface-2 p-3 text-[12px] text-lp-ink-2">
                  <p><b className="text-lp-ink">Event</b> <code>{l.event}</code>{l.recipient && <> · <b className="text-lp-ink">Recipient</b> {l.recipient}</>}</p>
                  <p className="mt-1">{l.reason}</p>
                  {l.trace && <ol className="mt-2 list-decimal space-y-0.5 ps-5">{l.trace.map((x, i) => <li key={i}>{x}</li>)}</ol>}
                </div>
              )}
            </div>
          ))}
          {list.length === 0 && <Empty title="No log entries in this range">Widen the time range or clear filters.</Empty>}
        </div>
      </div>
    </div>
  );
}

// ---------------- Settings ----------------
const PERMS: [keyof (typeof ROLES_ADMIN)['super_admin']['can'], string][] = [
  ['create', 'Create & edit drafts'], ['publish', 'Publish'], ['approve', 'Approve'], ['manage', 'Pause / cancel'], ['analytics', 'Analytics'], ['recipients', 'Recipient detail'], ['export', 'Export'], ['triggers', 'Manage triggers'], ['settings', 'Settings'],
];

const PREREQS: { state: 'simulated' | 'missing' | 'verify'; title: string; detail: string }[] = [
  { state: 'simulated', title: 'Notifications API', detail: 'Announcements, templates, triggers and logs are stored in this browser (localStorage). Connect the backend service to make them real.' },
  { state: 'missing', title: 'Stored password_expiry_date on Users', detail: 'Today it is computed at login from the last password update + password_security expiry days. Password-expiry triggers and {days_left} need a stored field.' },
  { state: 'missing', title: 'Machine translation (English → Arabic)', detail: 'Admins write English only and Arabic is generated automatically. This build simulates it with known phrases and a glossary; production needs a translation service called from the backend.' },
  { state: 'missing', title: 'Feature-used app event', detail: 'New-feature analytics record button taps. Proving the feature was used needs the app to send an event when the screen completes its task.' },
  { state: 'verify', title: 'Recipient field paths', detail: 'partner_id (User) and recipient_partner_ids (Announcement) are validated against a local model registry. Confirm the real paths with the backend team.' },
  { state: 'verify', title: 'Link Types registry', detail: 'Mirrors the push-notification Link Types with each screen’s first app version. Keep in sync when screens ship.' },
  { state: 'simulated', title: 'Delivery, views, taps & acknowledgements', detail: 'Recipient-level tracking is generated deterministically from a 2,400-user sample directory.' },
];
const QUESTIONS = [
  'Does “All dealer app users” include inactive or suspended users? This build targets active users only.',
  'Are SMS and Email allowed for announcements, or only for transactional templates? Both are available here, off by default.',
  'Huawei builds: does the build number follow the same scheme as Android?',
  'How long should App Inbox copies be kept after the banner ends?',
  'Who approves announcements created by channel managers: any super admin, or the channel’s own head?',
  'Should a policy’s reminder push respect quiet hours, or always use force send?',
];

export function SettingsPage() {
  const s = useNotif();
  const role = currentRole(s);
  const canEdit = role.can.settings;
  const st = s.settings;
  const [resetOpen, setResetOpen] = useState(false);
  return (
    <div className="lp-scope lp-scroll h-full overflow-y-auto bg-lp-canvas text-lp-ink">
      <div className="mx-auto flex max-w-[1180px] flex-col gap-5 px-6 py-5">
        <Panel title="Viewing as" description="Demo only: switch roles to see how permissions and scope change what an admin can do and who they can reach.">
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
            {(Object.keys(ROLES_ADMIN) as RoleId[]).map((id) => {
              const r = ROLES_ADMIN[id];
              return (
                <button key={id} onClick={() => { actions.switchRole(id); toast.success(`Now viewing as ${r.person}`); }} aria-pressed={st.roleId === id}
                  className={cx('rounded-[6px] border p-3 text-left transition-colors', st.roleId === id ? 'border-lp-brand bg-lp-brand-tint ring-1 ring-lp-brand' : 'border-lp-line hover:border-lp-line-strong')}>
                  <p className="text-[13px] font-semibold text-lp-ink">{r.person}</p>
                  <p className="text-[12px] text-lp-ink-2">{r.name}</p>
                  <p className="mt-1.5 text-[11.5px] text-lp-ink-3">{r.scopeLabel}</p>
                </button>
              );
            })}
          </div>
        </Panel>

        <Panel title={<span className="inline-flex items-center gap-2"><ShieldCheck size={15} />Approval workflow</span>} description="Off by default. When on, matching announcements wait for an approver before anything is delivered."
          actions={!canEdit && <Badge tone="mute"><Lock size={11} />Super admin only</Badge>}>
          <Toggle disabled={!canEdit} checked={st.approvalEnabled} onChange={(v) => actions.updateSettings({ approvalEnabled: v }, `Approval workflow ${v ? 'on' : 'off'}`)} label="Require approval before publishing" hint="Approvers publish directly; everyone else submits for review." />
          <div className={cx('mt-4 grid gap-3 sm:grid-cols-2', !st.approvalEnabled && 'opacity-50')}>
            <Check disabled={!canEdit || !st.approvalEnabled} checked={st.approvalRules.critical} onChange={(v) => actions.updateSettings({ approvalRules: { ...st.approvalRules, critical: v } }, `Approval for critical: ${v}`)} label="Critical priority" />
            <Check disabled={!canEdit || !st.approvalEnabled} checked={st.approvalRules.allUsers} onChange={(v) => actions.updateSettings({ approvalRules: { ...st.approvalRules, allUsers: v } }, `Approval for all users: ${v}`)} label="Targets all users" />
            <Check disabled={!canEdit || !st.approvalEnabled} checked={st.approvalRules.blocking} onChange={(v) => actions.updateSettings({ approvalRules: { ...st.approvalRules, blocking: v } }, `Approval for interruptive formats: ${v}`)} label="Pop-up or full-screen formats" />
            <Check disabled={!canEdit || !st.approvalEnabled} checked={st.approvalRules.everything} onChange={(v) => actions.updateSettings({ approvalRules: { ...st.approvalRules, everything: v } }, `Approval for everything: ${v}`)} label="Every announcement" />
          </div>
        </Panel>

        <Panel title="Roles & permissions" description="What each role can do. Scope limits who they can see and target.">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-[12.5px]">
              <thead><tr className="text-left text-[11.5px] text-lp-ink-3"><th className="pb-2 font-medium">Role</th><th className="pb-2 font-medium">Scope</th>{PERMS.map(([, l]) => <th key={l} className="pb-2 text-center font-medium">{l}</th>)}</tr></thead>
              <tbody>
                {(Object.keys(ROLES_ADMIN) as RoleId[]).map((id) => (
                  <tr key={id} className={cx('border-t border-lp-line', st.roleId === id && 'bg-lp-brand-tint')}>
                    <td className="py-2 font-medium text-lp-ink">{ROLES_ADMIN[id].name}</td>
                    <td className="py-2 text-lp-ink-2">{ROLES_ADMIN[id].scopeLabel}</td>
                    {PERMS.map(([k, l]) => <td key={l} className="py-2 text-center">{ROLES_ADMIN[id].can[k] ? <CheckIcon size={15} className="inline text-lp-ok" aria-label="Allowed" /> : <Minus size={15} className="inline text-lp-ink-3" aria-label="Not allowed" />}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>

        <div className="grid gap-5 lg:grid-cols-2">
          <Panel title="Quiet screens" description="Pop-ups and full-screen announcements never interrupt these. Banners still show.">
            <div className="flex flex-col gap-2.5">
              {QUIET_SCREENS.map((q) => <Check key={q.id} disabled={!canEdit} checked={st.quietScreens.includes(q.id)} onChange={(v) => actions.updateSettings({ quietScreens: v ? [...st.quietScreens, q.id] : st.quietScreens.filter((x) => x !== q.id) }, `Quiet screen ${q.label}: ${v}`)} label={q.label} />)}
            </div>
            <div className="mt-4 flex items-center gap-3 text-[12.5px] text-lp-ink-2">
              Max pop-ups per session
              <Select disabled={!canEdit} value={st.maxPopupsPerSession} onChange={(e) => actions.updateSettings({ maxPopupsPerSession: Number(e.target.value) }, `Max pop-ups ${e.target.value}`)} className="!h-[32px] w-[80px]">{[1, 2, 3].map((n) => <option key={n}>{n}</option>)}</Select>
            </div>
          </Panel>
          <Panel title="Announcement types" description="Each type is a notification type with its own logic. New types plug into the same templates, triggers and logs.">
            <ul className="flex flex-col gap-2">{Object.values(TYPE_META).map((t) => <li key={t.label} className="text-[12.5px]"><b className="text-lp-ink">{t.label}</b> <span className="text-lp-ink-3">· {t.logic.join(' · ')}</span></li>)}</ul>
          </Panel>
        </div>

        <Panel title="Integration status" description="What is real, what is simulated, and what the backend still needs. Nothing here is assumed to exist.">
          <ul className="flex flex-col divide-y divide-lp-line">
            {PREREQS.map((p) => (
              <li key={p.title} className="flex items-start gap-3 py-3">
                {p.state === 'missing' ? <TriangleAlert size={16} className="mt-0.5 shrink-0 text-lp-warn" /> : p.state === 'verify' ? <CircleDashed size={16} className="mt-0.5 shrink-0 text-lp-info" /> : <CircleCheck size={16} className="mt-0.5 shrink-0 text-lp-violet" />}
                <div className="min-w-0 flex-1"><p className="text-[13px] font-medium text-lp-ink">{p.title}</p><p className="text-[12px] leading-snug text-lp-ink-2">{p.detail}</p></div>
                <Badge tone={p.state === 'missing' ? 'warn' : p.state === 'verify' ? 'info' : 'violet'}>{p.state === 'missing' ? 'Backend prerequisite' : p.state === 'verify' ? 'Verify' : 'Simulated'}</Badge>
              </li>
            ))}
          </ul>
        </Panel>

        <div className="grid gap-5 lg:grid-cols-2">
          <Panel title="Open questions" description="Requirements that need a business decision. Current behavior is noted.">
            <ol className="list-decimal space-y-2 ps-5 text-[12.5px] leading-snug text-lp-ink-2">{QUESTIONS.map((q) => <li key={q}>{q}</li>)}</ol>
          </Panel>
          <Panel title="Placeholders" description="Available variables and where their values come from.">
            <ul className="flex flex-col gap-1.5 text-[12px]">{PLACEHOLDERS.map((p) => <li key={p.key} className="flex items-baseline gap-2"><code className="rounded bg-lp-surface-3 px-1.5 text-lp-brand">{`{${p.key}}`}</code><span className="text-lp-ink-2">{p.label}</span>{p.live && <Badge tone="info">Live</Badge>}{p.prerequisite && <Badge tone="warn">Prerequisite</Badge>}</li>)}</ul>
          </Panel>
        </div>

        <Panel title="Link Types" description="Destinations shared with push notifications.">
          <div className="grid gap-x-8 gap-y-1 text-[12.5px] sm:grid-cols-2 lg:grid-cols-3">{LINK_TYPES.map((l) => <p key={l.id} className="flex justify-between border-b border-lp-line py-1.5"><span className="text-lp-ink">{l.label}</span><span className="text-lp-ink-3">app {l.minVersion}+</span></p>)}</div>
        </Panel>

        <div className="flex items-center justify-between rounded-[6px] border border-dashed border-lp-line-strong px-4 py-3">
          <p className="text-[12.5px] text-lp-ink-2">Demo data lives in this browser. Reset it to the original sample set at any time.</p>
          <Button variant="danger" icon={<RotateCcw size={14} />} onClick={() => setResetOpen(true)}>Reset demo data</Button>
        </div>
      </div>
      <Modal open={resetOpen} onOpenChange={setResetOpen} title="Reset demo data?" description="Removes every announcement, template, trigger and log you created in this browser and restores the sample set. This can’t be undone."
        footer={<><Button variant="ghost" onClick={() => setResetOpen(false)}>Cancel</Button><Button variant="danger" onClick={() => { actions.reset(); setResetOpen(false); toast.success('Demo data restored'); }}>Reset</Button></>}><Note tone="warn">Only affects this browser.</Note></Modal>
    </div>
  );
}
