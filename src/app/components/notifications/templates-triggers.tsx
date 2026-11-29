// Notification templates and triggers: shared engine objects behind every notification type.
import React, { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Plus, Pencil, Trash2, Zap, Clock, ArrowLeft, Play, Info, Users, Palette as PaletteIcon, LayoutTemplate, Workflow, Lock } from 'lucide-react';
import type { NotificationTemplate, Trigger, ChannelKey, AnnType } from './types';
import { CHANNEL_META, TYPE_META, MODELS, EVENTS } from './catalog';
import { ruleMatches, fmt, rel, DAY, audienceSummary } from './engine';
import { DIRECTORY } from './directory';
import { useNotif, actions, currentRole } from './store';
import { uid } from './seed';
import { RuleBuilder, describeRule } from './audience';
import { Badge, Button, Panel, Segmented, Input, Select, Modal, Field, Textarea, Toggle, Note, Empty, Check, cx, AnnIcon, Tip, SimTag, Kv } from './ui';

const CATS: NotificationTemplate['category'][] = ['Announcement', 'User', 'Orders', 'Commission', 'Security'];
const SEV_TONE = { Low: 'mute', Mid: 'info', High: 'warn', Critical: 'bad' } as const;

export function TemplatesPage({ onUse }: { onUse: (type: AnnType, templateId: string) => void }) {
  const s = useNotif();
  const role = currentRole(s);
  const [cat, setCat] = useState<string>('all');
  const [edit, setEdit] = useState<NotificationTemplate | null>(null);
  const list = s.templates.filter((t) => cat === 'all' || t.category === cat);
  return (
    <div className="lp-scope lp-scroll h-full overflow-y-auto bg-lp-canvas text-lp-ink">
      <div className="mx-auto flex max-w-[1280px] flex-col gap-5 px-6 py-5">
        <div className="flex flex-wrap items-center gap-3">
          <p className="max-w-[640px] text-[12.5px] text-lp-ink-2">Templates are shared by every notification type. Announcement templates seed the composer with a type, look, button and behavior; others are used by triggers in their own modules.</p>
          <div className="ms-auto flex items-center gap-2">
            <SimTag />
            {role.can.create && <Button variant="primary" icon={<Plus size={15} />} onClick={() => setEdit({ id: uid('tpl'), name: '', category: 'Announcement', severity: 'Mid', channels: ['banner'], annType: 'general', description: '', builtIn: false, forceSend: false, triggerIds: [], updatedAt: new Date().toISOString() })}>New template</Button>}
          </div>
        </div>
        <Segmented value={cat} onChange={setCat} ariaLabel="Category" options={[{ value: 'all', label: 'All', count: s.templates.length }, ...CATS.map((c) => ({ value: c, label: c, count: s.templates.filter((t) => t.category === c).length }))]} />
        <div className="overflow-x-auto rounded-[6px] border border-lp-line bg-lp-surface">
          <table className="w-full min-w-[960px] text-[12.5px]">
            <thead><tr className="bg-lp-head text-left text-[12px] text-lp-ink">{['Template', 'Category', 'Severity', 'Channels', 'Triggers', 'Source', ''].map((h, i) => <th key={i} className="px-4 py-3 font-medium">{h}</th>)}</tr></thead>
            <tbody>
              {list.map((t) => (
                <tr key={t.id} className="border-t border-lp-line">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <span className="inline-flex size-[30px] shrink-0 items-center justify-center rounded-[6px] bg-lp-surface-3 text-lp-ink-2">{t.annType ? <AnnIcon name={TYPE_META[t.annType].icon} size={14} /> : <LayoutTemplate size={14} />}</span>
                      <div className="min-w-0"><p className="font-medium text-lp-ink">{t.name}</p><p className="max-w-[360px] truncate text-[11.5px] text-lp-ink-3">{t.description}</p></div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-lp-ink-2">{t.category}{t.annType && <span className="block text-[11px] text-lp-ink-3">{TYPE_META[t.annType].label}</span>}</td>
                  <td className="px-4 py-3"><Badge tone={SEV_TONE[t.severity]}>{t.severity}</Badge>{t.forceSend && <span className="ms-1.5 text-[11px] text-lp-ink-3">Force send</span>}</td>
                  <td className="px-4 py-3"><div className="flex flex-wrap gap-1">{t.channels.map((c) => <span key={c} className="rounded-[3px] bg-lp-surface-3 px-1.5 py-0.5 text-[11px] text-lp-ink-2">{CHANNEL_META[c].label}</span>)}</div></td>
                  <td className="px-4 py-3 text-lp-ink-2">{t.triggerIds.length ? t.triggerIds.map((id) => s.triggers.find((x) => x.id === id)?.name ?? id).join(', ') : '—'}</td>
                  <td className="px-4 py-3">{t.builtIn ? <Badge tone="mute">Built-in</Badge> : <Badge tone="brand">Custom</Badge>}</td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex justify-end gap-1.5">
                      {t.annType && role.can.create && <Button size="sm" variant="subtle" onClick={() => onUse(t.annType!, t.id)}>Use</Button>}
                      {!t.builtIn && role.can.edit && <Button size="sm" variant="ghost" aria-label="Edit template" icon={<Pencil size={13} />} onClick={() => setEdit(structuredClone(t))} />}
                      {!t.builtIn && role.can.edit && <Button size="sm" variant="ghost" aria-label="Delete template" icon={<Trash2 size={13} />} onClick={() => { actions.deleteTemplate(t.id); toast.success('Template deleted'); }} />}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <Panel title={<span className="inline-flex items-center gap-2"><Users size={15} />Saved audiences</span>} description="Reusable in any announcement’s Audience step.">
            {s.savedAudiences.length === 0 ? <p className="text-[12.5px] text-lp-ink-3">Save an audience from the composer to reuse it here.</p> : s.savedAudiences.map((a) => (
              <div key={a.id} className="flex items-center justify-between gap-3 border-b border-lp-line py-2.5 last:border-b-0">
                <div className="min-w-0"><p className="text-[12.5px] font-medium text-lp-ink">{a.name}</p><p className="truncate text-[11.5px] text-lp-ink-3">{audienceSummary(a.audience)}{a.audience.rules.length ? ` · ${a.audience.rules.map(describeRule).join(' and ')}` : ''}</p></div>
                {role.can.edit && <Button size="sm" variant="ghost" aria-label={`Delete ${a.name}`} icon={<Trash2 size={13} />} onClick={() => actions.deleteAudience(a.id)} />}
              </div>
            ))}
          </Panel>
          <Panel title={<span className="inline-flex items-center gap-2"><PaletteIcon size={15} />Saved looks</span>} description="Reusable appearance presets for the Look step.">
            {s.appearancePresets.map((p) => (
              <div key={p.id} className="flex items-center justify-between gap-3 border-b border-lp-line py-2.5 last:border-b-0">
                <span className="flex items-center gap-2 text-[12.5px] text-lp-ink"><AnnIcon name={p.appearance.icon} size={14} className="text-lp-ink-3" />{p.name}<span className="text-lp-ink-3">· {p.appearance.format} · {p.appearance.style}</span></span>
                {role.can.edit && <Button size="sm" variant="ghost" aria-label={`Delete ${p.name}`} icon={<Trash2 size={13} />} onClick={() => actions.deleteAppearance(p.id)} />}
              </div>
            ))}
          </Panel>
        </div>
      </div>

      <Modal open={!!edit} onOpenChange={(v) => !v && setEdit(null)} title={edit && s.templates.some((t) => t.id === edit.id) ? 'Edit template' : 'New template'} width={560}
        footer={<><Button variant="ghost" onClick={() => setEdit(null)}>Cancel</Button><Button variant="primary" disabled={!edit?.name.trim() || !edit?.channels.length} onClick={() => { actions.saveTemplate({ ...edit!, updatedAt: new Date().toISOString() }); setEdit(null); toast.success('Template saved'); }}>Save template</Button></>}>
        {edit && (
          <div className="flex flex-col gap-4">
            <Field label="Notification name"><Input autoFocus value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Category"><Select value={edit.category} onChange={(e) => setEdit({ ...edit, category: e.target.value as NotificationTemplate['category'] })}>{CATS.map((c) => <option key={c}>{c}</option>)}</Select></Field>
              <Field label="Severity"><Select value={edit.severity} onChange={(e) => setEdit({ ...edit, severity: e.target.value as NotificationTemplate['severity'] })}>{['Low', 'Mid', 'High', 'Critical'].map((c) => <option key={c}>{c}</option>)}</Select></Field>
              <Field label="Announcement type"><Select value={edit.annType ?? ''} disabled={edit.category !== 'Announcement'} onChange={(e) => setEdit({ ...edit, annType: (e.target.value || undefined) as AnnType | undefined })}><option value="">None</option>{Object.entries(TYPE_META).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select></Field>
            </div>
            <Field label="Channels">
              <div className="flex flex-wrap gap-4">{(Object.keys(CHANNEL_META) as ChannelKey[]).map((c) => <Check key={c} checked={edit.channels.includes(c)} onChange={(v) => setEdit({ ...edit, channels: v ? [...edit.channels, c] : edit.channels.filter((x) => x !== c) })} label={CHANNEL_META[c].label} />)}</div>
            </Field>
            <Toggle checked={edit.forceSend} onChange={(v) => setEdit({ ...edit, forceSend: v })} label="Force send immediately" hint="Skips batching and throttling." />
            <Field label="Description"><Textarea rows={2} value={edit.description} onChange={(e) => setEdit({ ...edit, description: e.target.value })} /></Field>
          </div>
        )}
      </Modal>
    </div>
  );
}

// ---------------- Triggers ----------------
function whenText(t: Trigger) {
  if (t.kind === 'event') return `On ${EVENTS.find((e) => e.id === t.event)?.label ?? t.event}`;
  const df = MODELS[t.model]?.dateFields.find((d) => d.id === t.dateField);
  const off = t.offsetDays === 0 ? 'on the date' : t.offsetDays < 0 ? `${Math.abs(t.offsetDays)} days before` : `${t.offsetDays} days after`;
  return `${MODELS[t.model]?.label ?? t.model} · ${df?.label ?? t.dateField} · ${off}`;
}

function matchCount(t: Trigger) {
  if (t.model !== 'user') return null;
  const now = Date.now();
  const base = DIRECTORY.filter((u) => t.rules.every((r) => ruleMatches(u, r, now)));
  if (t.kind !== 'time' || t.dateField !== 'password_expiry_date') return { matching: base.length, today: base.length };
  const target = Math.abs(t.offsetDays);
  const today = base.filter((u) => { const d = (Date.parse(u.passwordExpiry) - now) / DAY; return d > target - 1 && d <= target; }).length;
  return { matching: base.length, today };
}

export function TriggersPage({ focusId, onClearFocus }: { focusId: string | null; onClearFocus: () => void }) {
  const s = useNotif();
  const role = currentRole(s);
  const [editing, setEditing] = useState<Trigger | null>(() => (focusId ? structuredClone(s.triggers.find((t) => t.id === focusId) ?? null) : null));
  if (editing) return <TriggerEditor key={editing.id} initial={editing} readOnly={!role.can.triggers} onClose={() => { setEditing(null); onClearFocus(); }} />;
  return (
    <div className="lp-scope lp-scroll h-full overflow-y-auto bg-lp-canvas text-lp-ink">
      <div className="mx-auto flex max-w-[1280px] flex-col gap-4 px-6 py-5">
        <div className="flex flex-wrap items-center gap-3">
          <p className="max-w-[680px] text-[12.5px] text-lp-ink-2">Triggers decide when a template is sent and to whom. Time-based triggers fire relative to a date on a record; event triggers fire when something happens. Publishing an announcement fires <code className="rounded bg-lp-surface-3 px-1 text-[11.5px]">announcement.published</code>.</p>
          <div className="ms-auto flex items-center gap-2"><SimTag />
            {role.can.triggers ? <Button variant="primary" icon={<Plus size={15} />} onClick={() => setEditing({ id: uid('trg'), name: '', kind: 'time', active: false, templateId: s.templates[0].id, model: 'user', dateField: 'created_at', offsetDays: 0, event: 'user.created', rules: [], recipients: { mode: 'field_path', fieldPath: 'partner_id' }, dedup: { enabled: true, windowDays: 1 }, createdBy: role.person, updatedAt: new Date().toISOString() })}>New trigger</Button>
              : <Badge tone="mute"><Lock size={11} />Read only for your role</Badge>}
          </div>
        </div>
        <div className="overflow-x-auto rounded-[6px] border border-lp-line bg-lp-surface">
          <table className="w-full min-w-[980px] text-[12.5px]">
            <thead><tr className="bg-lp-head text-left text-[12px] text-lp-ink">{['Trigger', 'When', 'Template', 'Recipients', 'Dedup', 'Last run', 'Active'].map((h) => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}</tr></thead>
            <tbody>
              {s.triggers.map((t) => (
                <tr key={t.id} onClick={() => setEditing(structuredClone(t))} className="cursor-pointer border-t border-lp-line hover:bg-lp-brand-tint">
                  <td className="px-4 py-3"><span className="flex items-center gap-2.5"><span className="inline-flex size-[28px] items-center justify-center rounded-[6px] bg-lp-surface-3 text-lp-ink-2">{t.kind === 'time' ? <Clock size={14} /> : <Zap size={14} />}</span><span><span className="block font-medium text-lp-ink">{t.name}</span><span className="text-[11.5px] text-lp-ink-3">{t.kind === 'time' ? 'Time-based' : 'Event-based'}</span></span></span></td>
                  <td className="px-4 py-3 text-lp-ink-2">{whenText(t)}</td>
                  <td className="px-4 py-3 text-lp-ink-2">{s.templates.find((x) => x.id === t.templateId)?.name ?? '—'}</td>
                  <td className="px-4 py-3"><code className="rounded bg-lp-surface-3 px-1.5 py-0.5 text-[11.5px] text-lp-ink-2">{t.recipients.fieldPath}</code></td>
                  <td className="px-4 py-3 text-lp-ink-2">{t.dedup.enabled ? `${t.dedup.windowDays} day` : 'Off'}</td>
                  <td className="px-4 py-3 text-lp-ink-2">{t.lastRunAt ? rel(Date.parse(t.lastRunAt)) : 'Never'}</td>
                  <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}><Toggle checked={t.active} disabled={!role.can.triggers} onChange={() => { actions.toggleTrigger(t.id); toast.success(t.active ? 'Trigger deactivated' : 'Trigger activated'); }} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function TriggerEditor({ initial, onClose, readOnly }: { initial: Trigger; onClose: () => void; readOnly: boolean }) {
  const s = useNotif();
  const [t, setT] = useState<Trigger>(initial);
  const [tab, setTab] = useState<'recipients' | 'advanced' | 'logs'>('recipients');
  const model = MODELS[t.model];
  const df = model?.dateFields.find((d) => d.id === t.dateField);
  const tpl = s.templates.find((x) => x.id === t.templateId);
  const pathValid = model?.recipientPaths.some((p) => p.path === t.recipients.fieldPath);
  const counts = useMemo(() => matchCount(t), [t]);
  const logs = s.logs.filter((l) => l.sourceId === t.id);
  const isNew = !s.triggers.some((x) => x.id === t.id);
  const errors = [!t.name.trim() && 'Name the trigger.', t.recipients.mode === 'field_path' && !pathValid && `“${t.recipients.fieldPath}” is not a known recipient field on ${model?.label}.`, !tpl && 'Choose a template.'].filter(Boolean) as string[];
  const set = (p: Partial<Trigger>) => setT((x) => ({ ...x, ...p }));

  return (
    <div className="lp-scope lp-scroll h-full overflow-y-auto bg-lp-canvas text-lp-ink">
      <div className="mx-auto flex max-w-[1180px] flex-col gap-4 px-6 py-5">
        <div className="flex flex-wrap items-center gap-3">
          <button onClick={onClose} className="inline-flex items-center gap-1.5 text-[12.5px] text-lp-ink-2 hover:text-lp-brand"><ArrowLeft size={14} />Triggers</button>
          <div className="ms-auto flex items-center gap-2">
            {!isNew && <Button icon={<Play size={14} />} disabled={readOnly || !t.active} onClick={() => { actions.runTrigger(t.id, counts?.today ?? 12); toast.success('Trigger ran (simulated)', { description: 'See the Execution logs tab.' }); setTab('logs'); }}>Run now</Button>}
            <Button variant="primary" disabled={readOnly || errors.length > 0} onClick={() => { actions.saveTrigger(t); toast.success('Trigger saved'); onClose(); }}>Save trigger</Button>
          </div>
        </div>
        {readOnly && <Note tone="mute" icon={<Lock size={14} />}>Your role can view triggers but not change them.</Note>}
        {errors.length > 0 && !readOnly && <Note tone="bad">{errors.join(' ')}</Note>}

        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="flex flex-col gap-4">
            <Panel title="General">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Name"><Input disabled={readOnly} value={t.name} onChange={(e) => set({ name: e.target.value })} placeholder="e.g. Password expiry reminder" /></Field>
                <Field label="Trigger type"><Segmented value={t.kind} onChange={(v) => !readOnly && set({ kind: v })} options={[{ value: 'time', label: 'Time-based' }, { value: 'event', label: 'Event-based' }]} /></Field>
                <Field label="Notification template" hint={tpl ? `Channels: ${tpl.channels.map((c) => CHANNEL_META[c].label).join(' · ')}` : undefined}>
                  <Select disabled={readOnly} value={t.templateId} onChange={(e) => set({ templateId: e.target.value })}>{s.templates.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</Select>
                </Field>
                <div className="pt-6"><Toggle disabled={readOnly} checked={t.active} onChange={(v) => set({ active: v })} label="Active" hint="Inactive triggers never run." /></div>
              </div>
            </Panel>
            <Panel title="When">
              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Model"><Select disabled={readOnly} value={t.model} onChange={(e) => { const m = MODELS[e.target.value]; set({ model: e.target.value, dateField: m.dateFields[0].id, recipients: { ...t.recipients, fieldPath: m.recipientPaths[0].path }, event: EVENTS.find((x) => x.model === e.target.value)?.id ?? t.event }); }}>{Object.entries(MODELS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select></Field>
                {t.kind === 'time' ? (
                  <>
                    <Field label="Trigger date"><Select disabled={readOnly} value={t.dateField} onChange={(e) => set({ dateField: e.target.value })}>{model.dateFields.map((d) => <option key={d.id} value={d.id}>{d.label}{d.stored ? '' : ' (not stored)'}</option>)}</Select></Field>
                    <Field label="Delay (days)" hint="Negative = before the date."><Input disabled={readOnly} type="number" value={t.offsetDays} onChange={(e) => set({ offsetDays: Number(e.target.value) })} /></Field>
                  </>
                ) : (
                  <Field label="Event" className="sm:col-span-2"><Select disabled={readOnly} value={t.event} onChange={(e) => set({ event: e.target.value })}>{EVENTS.filter((x) => x.model === t.model).map((x) => <option key={x.id} value={x.id}>{x.label} · {x.id}</option>)}</Select></Field>
                )}
              </div>
              {t.kind === 'time' && df && !df.stored && <Note tone="warn" className="mt-4" icon={<Info size={14} />} title="One prerequisite">{df.label} must be a stored field on {model.label}. {df.note}</Note>}
            </Panel>
            <Panel title="Filter" description={t.model === 'user' ? 'Records must match all rules.' : `Rules apply to the users resolved from the ${model.label.toLowerCase()}.`}>
              <RuleBuilder rules={t.rules} onChange={(rules) => set({ rules })} disabled={readOnly} />
              {counts && <p className="mt-3 text-[12.5px] text-lp-ink-2">Matches <b className="text-lp-ink tabular-nums">{counts.matching.toLocaleString()}</b> users right now{t.kind === 'time' && t.dateField === 'password_expiry_date' && <> · <b className="text-lp-ink tabular-nums">{counts.today}</b> fire today</>}.</p>}
              {t.rules.some((r) => r.field === 'passwordExpiry') && <p className="mt-1 text-[12px] text-lp-ink-3">When a user changes their password the expiry date moves forward, the user stops matching and the banner is cleared (template: “Clear when not matching”).</p>}
            </Panel>
            <div>
              <div role="tablist" className="flex gap-1 border-b border-lp-line">
                {([['recipients', 'Recipients'], ['advanced', 'Advanced'], ['logs', `Execution logs · ${logs.length}`]] as const).map(([k, l]) => (
                  <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={cx('-mb-px border-b-2 px-3 py-2.5 text-[13px]', tab === k ? 'border-lp-brand font-semibold text-lp-brand' : 'border-transparent text-lp-ink-2 hover:text-lp-ink')}>{l}</button>
                ))}
              </div>
              <div className="rounded-b-[6px] border border-t-0 border-lp-line bg-lp-surface p-5">
                {tab === 'recipients' && (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Recipient mode"><Select disabled={readOnly} value={t.recipients.mode} onChange={(e) => set({ recipients: { ...t.recipients, mode: e.target.value as Trigger['recipients']['mode'] } })}><option value="field_path">Field path only</option><option value="audience">Announcement audience</option></Select></Field>
                    {t.recipients.mode === 'field_path' && (
                      <Field label="Partner field path" error={!pathValid ? `Not a recipient field on ${model.label}. Known: ${model.recipientPaths.map((p) => p.path).join(', ')}` : undefined} hint="Validated against the model’s fields; confirm with the backend before go-live.">
                        <Input disabled={readOnly} className="font-mono text-[12.5px]" list={`paths-${t.id}`} value={t.recipients.fieldPath} onChange={(e) => set({ recipients: { ...t.recipients, fieldPath: e.target.value.trim() } })} />
                        <datalist id={`paths-${t.id}`}>{model.recipientPaths.map((p) => <option key={p.path} value={p.path}>{p.label}</option>)}</datalist>
                      </Field>
                    )}
                    <Toggle disabled={readOnly} checked={t.dedup.enabled} onChange={(v) => set({ dedup: { ...t.dedup, enabled: v } })} label="Deduplication" hint="One delivery per recipient and template inside the window." />
                    {t.dedup.enabled && <Field label="Dedup window (days)"><Input disabled={readOnly} type="number" min={1} value={t.dedup.windowDays} onChange={(e) => set({ dedup: { ...t.dedup, windowDays: Number(e.target.value) } })} /></Field>}
                  </div>
                )}
                {tab === 'advanced' && (
                  <div className="flex flex-col gap-1">
                    <Kv k="Run schedule">{t.kind === 'time' ? 'Daily at 03:00 Riyadh (simulated)' : 'Immediately on event'}</Kv>
                    <Kv k="Batch size">500 recipients</Kv>
                    <Kv k="Retries">3 with back-off; failures logged</Kv>
                    <Kv k="Created by">{t.createdBy}</Kv>
                    <Kv k="Last changed">{fmt(t.updatedAt)}</Kv>
                  </div>
                )}
                {tab === 'logs' && (logs.length ? (
                  <ul className="flex flex-col divide-y divide-lp-line">
                    {logs.slice(0, 30).map((l) => (
                      <li key={l.id} className="flex items-start gap-3 py-2 text-[12.5px]">
                        <span className="w-[118px] shrink-0 tabular-nums text-lp-ink-3">{fmt(l.at)}</span>
                        <Badge tone={l.status === 'failed' ? 'bad' : l.status === 'sent' ? 'ok' : l.status === 'deduplicated' ? 'violet' : 'mute'}>{l.status}</Badge>
                        <span className="min-w-0 text-lp-ink-2">{l.channel && <b className="text-lp-ink">{CHANNEL_META[l.channel].label} · </b>}{l.reason}</span>
                      </li>
                    ))}
                  </ul>
                ) : <Empty title="No runs logged yet">Runs appear here with sent, skipped and failed counts.</Empty>)}
              </div>
            </div>
          </div>
          <aside className="flex flex-col gap-3">
            <Panel title="In plain words">
              <ul className="flex flex-col gap-3 text-[12.5px] leading-relaxed text-lp-ink-2">
                <li><b className="text-lp-ink">Fires</b> {t.kind === 'time' ? `${t.offsetDays < 0 ? `${Math.abs(t.offsetDays)} days before` : t.offsetDays > 0 ? `${t.offsetDays} days after` : 'on'} each record’s ${df?.label.toLowerCase() ?? 'date'}` : `when ${EVENTS.find((e) => e.id === t.event)?.label.toLowerCase() ?? t.event}`}{t.rules.length ? `, for ${t.rules.map(describeRule).join(' and ')}` : ''}.</li>
                <li><b className="text-lp-ink">Sends</b> “{tpl?.name}” via {tpl?.channels.map((c) => CHANNEL_META[c].label).join(', ')}.</li>
                <li><b className="text-lp-ink">Reaches</b> {t.recipients.mode === 'field_path' ? <>the partner at <code className="text-[11.5px]">{t.recipients.fieldPath}</code></> : 'the announcement’s audience'}.</li>
                <li><b className="text-lp-ink">Never twice</b> {t.dedup.enabled ? `inside ${t.dedup.windowDays} day${t.dedup.windowDays > 1 ? 's' : ''}` : ': off, so repeats are possible'}.</li>
                {tpl?.channels.includes('banner') && <li><b className="text-lp-ink">Counts down live</b>: the app keeps countdowns current, so the trigger doesn’t re-run daily.</li>}
                <li><b className="text-lp-ink">Logged</b>: every delivery shows in Execution Logs as sent, skipped or failed.</li>
              </ul>
            </Panel>
            <Note tone="mute" icon={<Workflow size={14} />}>Shared by: {s.templates.filter((x) => x.triggerIds.includes(t.id)).map((x) => x.name).join(', ') || 'no templates yet'}.</Note>
          </aside>
        </div>
      </div>
    </div>
  );
}

export { Tip };
