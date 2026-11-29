// Audience targeting + shared rule builder.
import React, { useMemo, useState } from 'react';
import * as Menu from '@radix-ui/react-dropdown-menu';
import { Plus, Users, UsersRound, Filter, Globe, Search, Trash2, Save, ChevronDown, Check as CheckIcon, Lock, UserMinus, Eye, X } from 'lucide-react';
import type { Audience, AudienceMode, Rule, AdminRole, DirUser, AnnType, PlatformRule } from './types';
import { RULE_FIELDS, OPS_BY_KIND, fieldDef, GROUPS, APP_VERSIONS, opLabel } from './catalog';
import type { AudienceResult } from './engine';
import { DIRECTORY } from './directory';
import { useNotif, actions } from './store';
import { uid } from './seed';
import { Button, Chip, Field, Input, Select, Modal, Note, Toggle, cx, Badge, Tip } from './ui';

// ---------- multi pick ----------
export function MultiPick({ values, options, onChange, placeholder = 'Choose…', render }: { values: string[]; options: string[]; onChange: (v: string[]) => void; placeholder?: string; render?: (v: string) => string }) {
  const label = values.length === 0 ? placeholder : values.length <= 2 ? values.map((v) => (render ? render(v) : v)).join(', ') : `${values.length} selected`;
  return (
    <Menu.Root>
      <Menu.Trigger asChild>
        <button className="inline-flex h-[32px] min-w-[140px] max-w-[260px] items-center justify-between gap-2 rounded-[4px] border border-lp-line bg-lp-surface px-2.5 text-[12.5px] text-lp-ink hover:border-lp-line-strong">
          <span className={cx('truncate', values.length === 0 && 'text-lp-ink-3')}>{label}</span><ChevronDown size={13} className="shrink-0 text-lp-ink-3" />
        </button>
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content align="start" sideOffset={4} className="lp-scope lp-scroll z-[70] max-h-[280px] min-w-[220px] overflow-y-auto rounded-[6px] border border-lp-line bg-lp-surface p-1 text-lp-ink shadow-[var(--lp-shadow-pop)]">
          {options.map((o) => (
            <Menu.CheckboxItem key={o} checked={values.includes(o)} onSelect={(e) => e.preventDefault()}
              onCheckedChange={(c) => onChange(c ? [...values, o] : values.filter((v) => v !== o))}
              className="flex cursor-pointer items-center gap-2 rounded-[4px] px-2 py-1.5 text-[12.5px] outline-none data-[highlighted]:bg-lp-surface-3">
              <span className={cx('inline-flex size-[15px] items-center justify-center rounded-[3px] border', values.includes(o) ? 'border-lp-brand bg-lp-brand text-white' : 'border-lp-line-strong')}>
                {values.includes(o) && <CheckIcon size={11} strokeWidth={3} />}
              </span>
              {render ? render(o) : o}
            </Menu.CheckboxItem>
          ))}
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}

// ---------- rule builder ----------
export function describeRule(r: Rule) {
  const f = fieldDef(r.field);
  const v = Array.isArray(r.value) ? r.value.join(', ') : r.value === undefined ? '' : String(r.value);
  if (r.field === 'status' && r.op === 'is_set') return 'Active is set';
  return `${f?.label ?? r.field} ${opLabel(r.op)}${v ? ' ' + v : ''}`;
}

export function RuleBuilder({ rules, onChange, disabled }: { rules: Rule[]; onChange: (r: Rule[]) => void; disabled?: boolean }) {
  const update = (id: string, patch: Partial<Rule>) => onChange(rules.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const add = () => onChange([...rules, { id: uid('r'), field: 'channel', op: 'in', value: [] }]);
  return (
    <div className="flex flex-col gap-2">
      {rules.length === 0 && <p className="text-[12px] text-lp-ink-3">No rules yet. Everyone in your scope matches.</p>}
      {rules.map((r, i) => {
        const f = fieldDef(r.field);
        const ops = f ? (r.field === 'status' ? [{ op: 'is_set' as const, label: 'is active' }, ...OPS_BY_KIND.enum] : OPS_BY_KIND[f.kind]) : [];
        const needsValue = !['is_set', 'is_not_set', 'after_now', 'before_now'].includes(r.op);
        return (
          <div key={r.id} className="flex flex-wrap items-center gap-2 rounded-[5px] border border-lp-line bg-lp-surface-2 p-2">
            <span className="w-[34px] text-center text-[11px] font-semibold uppercase text-lp-ink-3">{i === 0 ? 'Where' : 'and'}</span>
            <Select aria-label="Field" value={r.field} disabled={disabled} className="!h-[32px] w-[190px] text-[12.5px]"
              onChange={(e) => { const nf = fieldDef(e.target.value)!; const op = e.target.value === 'status' ? 'is_set' : OPS_BY_KIND[nf.kind][0].op; update(r.id, { field: e.target.value, op, value: nf.kind === 'enum' || nf.kind === 'multi' ? [] : nf.kind === 'number' ? 0 : nf.kind === 'version' ? APP_VERSIONS[1] : undefined }); }}>
              {['User', 'Organisation', 'Device', 'Performance'].map((g) => (
                <optgroup key={g} label={g}>{RULE_FIELDS.filter((x) => x.group === g).map((x) => <option key={x.id} value={x.id}>{x.label}{x.stored === false ? ' (prerequisite)' : ''}</option>)}</optgroup>
              ))}
            </Select>
            <Select aria-label="Operator" value={r.op} disabled={disabled} className="!h-[32px] w-[150px] text-[12.5px]" onChange={(e) => update(r.id, { op: e.target.value as Rule['op'] })}>
              {ops.map((o) => <option key={o.op} value={o.op}>{o.label}</option>)}
            </Select>
            {needsValue && f && (f.kind === 'enum' || f.kind === 'multi') && (
              (r.op === 'eq' || r.op === 'neq')
                ? <Select aria-label="Value" value={String(Array.isArray(r.value) ? r.value[0] ?? '' : r.value ?? '')} className="!h-[32px] w-[180px] text-[12.5px]" onChange={(e) => update(r.id, { value: [e.target.value] })}>
                    <option value="">Choose…</option>{f.options!.map((o) => <option key={o} value={o}>{o}</option>)}
                  </Select>
                : <MultiPick values={Array.isArray(r.value) ? r.value : []} options={f.options!} onChange={(v) => update(r.id, { value: v })} />
            )}
            {needsValue && f?.kind === 'number' && <Input aria-label="Value" type="number" value={Number(r.value ?? 0)} onChange={(e) => update(r.id, { value: Number(e.target.value) })} className="!h-[32px] w-[90px]" />}
            {needsValue && f?.kind === 'version' && (
              <Select aria-label="Version" value={String(r.value ?? '')} className="!h-[32px] w-[110px]" onChange={(e) => update(r.id, { value: e.target.value })}>
                {APP_VERSIONS.map((v) => <option key={v}>{v}</option>)}
              </Select>
            )}
            {f?.stored === false && <Tip label="Backend prerequisite: this field is computed at login today and must become a stored field before it can be filtered on."><span><Badge tone="warn">Prerequisite</Badge></span></Tip>}
            {!disabled && <button aria-label="Remove rule" onClick={() => onChange(rules.filter((x) => x.id !== r.id))} className="ms-auto inline-flex size-[28px] items-center justify-center rounded-[4px] text-lp-ink-3 hover:bg-lp-bad-soft hover:text-lp-bad"><Trash2 size={14} /></button>}
          </div>
        );
      })}
      {!disabled && <div><Button size="sm" variant="ghost" icon={<Plus size={14} />} onClick={add}>Add rule</Button></div>}
      {rules.length > 0 && (
        <p className="text-[12px] leading-relaxed text-lp-ink-2">
          <span className="text-lp-ink-3">Reads as: </span>
          {rules.map((r, i) => <span key={r.id}>{i > 0 && <span className="text-lp-ink-3"> and </span>}<span className="rounded-[3px] bg-lp-surface-3 px-1.5 py-0.5 font-medium text-lp-ink">{describeRule(r)}</span></span>)}
        </p>
      )}
    </div>
  );
}

// ---------- platform table ----------
export function PlatformTable({ value, onChange, excluded }: { value: Audience['platforms']; onChange: (p: Audience['platforms']) => void; excluded: number }) {
  const set = (k: keyof Audience['platforms'], patch: Partial<PlatformRule>) => onChange({ ...value, [k]: { ...value[k], ...patch } });
  const none = !value.android.enabled && !value.ios.enabled && !value.huawei.enabled;
  return (
    <div>
      <div className="overflow-hidden rounded-[5px] border border-lp-line">
        <table className="w-full text-[12.5px]">
          <thead><tr className="bg-lp-head text-left text-[12px] text-lp-ink"><th className="px-3 py-2 font-medium">Platform</th><th className="px-3 py-2 font-medium">Show on it</th><th className="px-3 py-2 font-medium">Min app version</th><th className="px-3 py-2 font-medium">Min build</th></tr></thead>
          <tbody>
            {(['android', 'ios', 'huawei'] as const).map((k) => (
              <tr key={k} className="border-t border-lp-line">
                <td className="px-3 py-2 font-medium text-lp-ink">{k === 'ios' ? 'iOS' : k[0].toUpperCase() + k.slice(1)}</td>
                <td className="px-3 py-2"><input type="checkbox" aria-label={`Show on ${k}`} checked={value[k].enabled} onChange={(e) => set(k, { enabled: e.target.checked })} className="size-[15px] accent-[var(--lp-brand)]" /></td>
                <td className="px-3 py-2">
                  <Select aria-label={`${k} minimum version`} disabled={!value[k].enabled} value={value[k].minVersion} onChange={(e) => set(k, { minVersion: e.target.value })} className="!h-[30px] w-[120px] text-[12.5px]">
                    <option value="">Any version</option>{APP_VERSIONS.map((v) => <option key={v}>{v}</option>)}
                  </Select>
                </td>
                <td className="px-3 py-2"><Input aria-label={`${k} minimum build`} disabled={!value[k].enabled || !value[k].minVersion} placeholder="any" value={value[k].minBuild} onChange={(e) => set(k, { minBuild: e.target.value.replace(/\D/g, '') })} className="!h-[30px] w-[80px]" /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-[11.5px] leading-relaxed text-lp-ink-3">
        {none
          ? 'No platform ticked: every platform and version is eligible.'
          : 'Users below the minimum version, or on that version below the minimum build, do not receive it. An empty build means any build of that version. Example: 3.2.0 build 8 hides 3.2.0(7) and shows 3.2.1(1).'}
        {excluded > 0 && <span className="font-medium text-lp-warn"> {excluded.toLocaleString()} matching users are excluded by these rules.</span>}
      </p>
    </div>
  );
}

// ---------- user picker ----------
function UserPicker({ selected, onChange, pool, label }: { selected: string[]; onChange: (ids: string[]) => void; pool: DirUser[]; label: string }) {
  const [q, setQ] = useState('');
  const results = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return [];
    return pool.filter((u) => !selected.includes(u.id) && (u.name.toLowerCase().includes(s) || u.msisdn.includes(s) || u.id.toLowerCase().includes(s))).slice(0, 7);
  }, [q, pool, selected]);
  return (
    <div className="flex flex-col gap-2">
      <div className="relative">
        <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-lp-ink-3" />
        <Input aria-label={label} placeholder="Search by name, mobile number or user ID" value={q} onChange={(e) => setQ(e.target.value)} className="pl-9" />
        {results.length > 0 && (
          <div className="absolute inset-x-0 top-[40px] z-20 overflow-hidden rounded-[6px] border border-lp-line bg-lp-surface shadow-[var(--lp-shadow-pop)]">
            {results.map((u) => (
              <button key={u.id} onClick={() => { onChange([...selected, u.id]); setQ(''); }} className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-[12.5px] hover:bg-lp-surface-3">
                <span className="text-lp-ink">{u.name} <span className="text-lp-ink-3">· {u.msisdn}</span></span>
                <span className="text-[11.5px] text-lp-ink-3">{u.channel} · {u.branch}</span>
              </button>
            ))}
          </div>
        )}
      </div>
      {selected.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {selected.map((id) => { const u = DIRECTORY.find((x) => x.id === id); return <Chip key={id} onRemove={() => onChange(selected.filter((x) => x !== id))}>{u ? `${u.name} · ${u.msisdn}` : id}</Chip>; })}
        </div>
      )}
    </div>
  );
}

// ---------- recipients modal ----------
export function RecipientsModal({ open, onOpenChange, users, title, note }: { open: boolean; onOpenChange: (v: boolean) => void; users: DirUser[]; title: string; note?: string }) {
  const [q, setQ] = useState('');
  const [page, setPage] = useState(0);
  const filtered = useMemo(() => { const s = q.trim().toLowerCase(); return s ? users.filter((u) => u.name.toLowerCase().includes(s) || u.msisdn.includes(s) || u.branch.toLowerCase().includes(s) || u.id.toLowerCase().includes(s)) : users; }, [q, users]);
  const per = 12; const pages = Math.max(1, Math.ceil(filtered.length / per));
  const rows = filtered.slice(page * per, page * per + per);
  return (
    <Modal open={open} onOpenChange={onOpenChange} width={860} title={title} description={note ?? `${users.length.toLocaleString()} unique recipients. Each person is counted once, even if they match several groups or rules.`}
      footer={<><span className="me-auto text-[12px] text-lp-ink-3">Page {page + 1} of {pages}</span><Button size="sm" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</Button><Button size="sm" disabled={page >= pages - 1} onClick={() => setPage(page + 1)}>Next</Button></>}>
      <div className="relative mb-3">
        <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-lp-ink-3" />
        <Input aria-label="Search recipients" placeholder="Search name, number, ID or branch" value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} className="pl-9" />
      </div>
      <div className="overflow-hidden rounded-[5px] border border-lp-line">
        <table className="w-full text-[12.5px]">
          <thead><tr className="bg-lp-head text-left text-[12px] text-lp-ink">{['User', 'Channel', 'Region · branch', 'Role', 'Platform · app', 'Status'].map((h) => <th key={h} className="px-3 py-2 font-medium">{h}</th>)}</tr></thead>
          <tbody>
            {rows.map((u) => (
              <tr key={u.id} className="border-t border-lp-line">
                <td className="px-3 py-2"><p className="font-medium text-lp-ink">{u.name}</p><p className="text-[11px] text-lp-ink-3">{u.id} · {u.msisdn}</p></td>
                <td className="px-3 py-2 text-lp-ink-2">{u.channel}</td>
                <td className="px-3 py-2 text-lp-ink-2">{u.region} · {u.branch}</td>
                <td className="px-3 py-2 text-lp-ink-2">{u.role}</td>
                <td className="px-3 py-2 text-lp-ink-2">{u.platform === 'ios' ? 'iOS' : u.platform[0].toUpperCase() + u.platform.slice(1)} · {u.appVersion}({u.build})</td>
                <td className="px-3 py-2"><Badge tone={u.status === 'active' ? 'ok' : 'mute'}>{u.status}</Badge></td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={6} className="px-3 py-8 text-center text-lp-ink-3">No recipients match “{q}”.</td></tr>}
          </tbody>
        </table>
      </div>
    </Modal>
  );
}

// ---------- audience editor ----------
const MODES: { id: AudienceMode; label: string; hint: string; icon: React.ReactNode }[] = [
  { id: 'all', label: 'All users', hint: 'Every active user in your scope', icon: <Globe size={16} /> },
  { id: 'groups', label: 'User groups', hint: 'One or more saved groups', icon: <UsersRound size={16} /> },
  { id: 'users', label: 'Specific users', hint: 'Hand-picked people', icon: <Users size={16} /> },
  { id: 'filter', label: 'Matching a filter', hint: 'Rules, re-checked at each app open', icon: <Filter size={16} /> },
];

export function AudienceEditor({ audience, onChange, role, type, result }: { audience: Audience; onChange: (a: Audience) => void; role: AdminRole; type: AnnType; result: AudienceResult }) {
  const s = useNotif();
  const [showRecipients, setShowRecipients] = useState(false);
  const [showExclude, setShowExclude] = useState(audience.excludeGroups.length + audience.excludeUsers.length > 0);
  const [saveName, setSaveName] = useState('');
  const [saving, setSaving] = useState(false);
  const scopedPool = useMemo(() => DIRECTORY.filter((u) => (!role.scope.channels || role.scope.channels.includes(u.channel)) && (!role.scope.regions || role.scope.regions.includes(u.region))), [role]);
  const groupCounts = useMemo(() => Object.fromEntries(GROUPS.map((g) => [g, scopedPool.filter((u) => u.status === 'active' && u.groups.includes(g)).length])), [scopedPool]);
  const set = (patch: Partial<Audience>) => onChange({ ...audience, ...patch });

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center gap-2 rounded-[5px] border border-lp-line bg-lp-surface-2 px-3 py-2 text-[12px] text-lp-ink-2">
        <Lock size={13} className="text-lp-ink-3" />
        Your scope: <span className="font-semibold text-lp-ink">{role.scopeLabel}</span>
        <span className="text-lp-ink-3">· {result.inScopeTotal.toLocaleString()} active users. You can’t target anyone outside it.</span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[12px] text-lp-ink-3">Start from</span>
        <Select aria-label="Saved audience" value={audience.savedAudienceId ?? ''} className="!h-[32px] w-[280px] text-[12.5px]"
          onChange={(e) => { const sa = s.savedAudiences.find((x) => x.id === e.target.value); if (sa) onChange({ ...structuredClone(sa.audience), savedAudienceId: sa.id }); else set({ savedAudienceId: undefined }); }}>
          <option value="">A new audience</option>
          {s.savedAudiences.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </Select>
        {saving ? (
          <span className="flex items-center gap-1.5">
            <Input autoFocus aria-label="Audience name" placeholder="Audience name" value={saveName} onChange={(e) => setSaveName(e.target.value)} className="!h-[32px] w-[200px]" />
            <Button size="sm" variant="primary" disabled={!saveName.trim()} onClick={() => { const sa = actions.saveAudience(saveName.trim(), audience); set({ savedAudienceId: sa.id }); setSaving(false); setSaveName(''); }}>Save</Button>
            <Button size="sm" variant="ghost" onClick={() => setSaving(false)}>Cancel</Button>
          </span>
        ) : <Button size="sm" variant="ghost" icon={<Save size={14} />} onClick={() => setSaving(true)}>Save for reuse</Button>}
      </div>

      <div role="radiogroup" aria-label="Who receives it" className="grid grid-cols-2 gap-2 xl:grid-cols-4">
        {MODES.map((m) => (
          <button key={m.id} role="radio" aria-checked={audience.mode === m.id} onClick={() => set({ mode: m.id, savedAudienceId: undefined })}
            className={cx('flex flex-col items-start gap-1 rounded-[6px] border p-3 text-left transition-colors', audience.mode === m.id ? 'border-lp-brand bg-lp-brand-tint ring-1 ring-lp-brand' : 'border-lp-line bg-lp-surface hover:border-lp-line-strong')}>
            <span className={audience.mode === m.id ? 'text-lp-brand' : 'text-lp-ink-3'}>{m.icon}</span>
            <span className="text-[13px] font-semibold text-lp-ink">{m.label}</span>
            <span className="text-[11.5px] leading-snug text-lp-ink-3">{m.hint}</span>
          </button>
        ))}
      </div>

      {audience.mode === 'groups' && (
        <Field label="Groups" hint="People in several selected groups receive it once.">
          <div className="flex flex-wrap gap-1.5">
            {GROUPS.map((g) => (
              <Chip key={g} active={audience.groups.includes(g)} onClick={() => set({ groups: audience.groups.includes(g) ? audience.groups.filter((x) => x !== g) : [...audience.groups, g] })}>
                {g} <span className="tabular-nums opacity-70">{groupCounts[g].toLocaleString()}</span>
              </Chip>
            ))}
          </div>
        </Field>
      )}
      {audience.mode === 'users' && (
        <Field label="Users" hint={result.inactiveSelected > 0 ? `${result.inactiveSelected} selected users are inactive and will only see it if reactivated.` : 'Only users inside your scope appear in search.'}>
          <UserPicker selected={audience.users} onChange={(users) => set({ users })} pool={scopedPool} label="Search users" />
        </Field>
      )}
      {audience.mode === 'filter' && (
        <Field label="Match all of these rules" hint="Checked each time a user opens the app: people who start matching later also get it while it is active.">
          <RuleBuilder rules={audience.rules} onChange={(rules) => set({ rules })} />
        </Field>
      )}

      <div>
        <button onClick={() => setShowExclude(!showExclude)} className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-lp-brand hover:underline">
          <UserMinus size={14} />{showExclude ? 'Hide exclusions' : 'Exclude groups or people'}{(audience.excludeGroups.length + audience.excludeUsers.length) > 0 && ` (${audience.excludeGroups.length + audience.excludeUsers.length})`}
        </button>
        {showExclude && (
          <div className="mt-3 grid gap-4 rounded-[6px] border border-lp-line p-4 lg:grid-cols-2">
            <Field label="Exclude groups">
              <div className="flex flex-wrap gap-1.5">{GROUPS.map((g) => <Chip key={g} active={audience.excludeGroups.includes(g)} onClick={() => set({ excludeGroups: audience.excludeGroups.includes(g) ? audience.excludeGroups.filter((x) => x !== g) : [...audience.excludeGroups, g] })}>{g}</Chip>)}</div>
            </Field>
            <Field label="Exclude people"><UserPicker selected={audience.excludeUsers} onChange={(excludeUsers) => set({ excludeUsers })} pool={scopedPool} label="Search people to exclude" /></Field>
          </div>
        )}
      </div>

      <Field label="Platforms and minimum app version">
        <PlatformTable value={audience.platforms} onChange={(platforms) => set({ platforms })} excluded={result.excludedByPlatform} />
      </Field>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-[6px] border border-lp-line bg-lp-surface-2 px-4 py-3">
        <div>
          <p className="text-[22px] font-semibold leading-none text-lp-brand tabular-nums">{result.users.length.toLocaleString()}</p>
          <p className="mt-1 text-[11.5px] text-lp-ink-3">{type === 'password_expiry' ? 'match the filter (each receives it inside their own window)' : 'unique recipients right now'}</p>
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11.5px] text-lp-ink-2">
          {result.duplicatesMerged > 0 && <span>{result.duplicatesMerged.toLocaleString()} in several groups, counted once</span>}
          {result.excludedExplicitly > 0 && <span>{result.excludedExplicitly.toLocaleString()} excluded by you</span>}
          {result.excludedByPlatform > 0 && <span>{result.excludedByPlatform.toLocaleString()} below version or platform</span>}
          {result.outOfScope > 0 && <span className="text-lp-ink-3">{result.outOfScope.toLocaleString()} outside your scope, never targeted</span>}
        </div>
        <Button size="sm" className="ms-auto" icon={<Eye size={14} />} onClick={() => setShowRecipients(true)} disabled={result.users.length === 0}>Review recipients</Button>
      </div>
      {type === 'password_expiry' && <Note tone="info">Recipients are resolved by the trigger, per user, {`N days`} before each person’s own expiry date. The number above is everyone who matches the filter today.</Note>}
      <RecipientsModal open={showRecipients} onOpenChange={setShowRecipients} users={result.users} title="Recipients" />
    </div>
  );
}

export { X as CloseIcon };
