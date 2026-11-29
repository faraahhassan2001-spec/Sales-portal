// Composer step panels. Each panel edits one slice of the announcement.
import React, { useMemo, useRef, useState } from 'react';
import {
  Bold, Italic, List, Link2, Paperclip, Trash2, Braces, Clock, Zap, ArrowRight, Info, Copy, Image as ImageIcon, Save,
} from 'lucide-react';
import type { Announcement, Lang, LText, AnnType, Format, StyleKey, ActionKind, Priority, Category, Behavior } from './types';
import {
  TYPE_META, TYPE_ORDER, CATEGORY_LABEL, PRIORITY_META, FORMAT_META, FORMAT_ORDER, STYLE_META, STYLE_KEYS, ICONS,
  ACTION_META, LINK_TYPES, DOCUMENTS, PLACEMENTS, AFTER_DISMISS_META, FREQUENCY_META, ENDS_META, DISMISS_META, TIMEZONES,
  QUIET_SCREENS, MODELS,
} from './catalog';
import {
  maintenanceWindow, fmt, fmtTime, placeholdersFor, renderedLength, textLimits, contrast, localToUtc, DAY, windowOf, utcToLocal, daysInRange,
} from './engine';
import { useNotif, actions } from './store';
import { toArabic, autoLt } from './translate';
import {
  AnnIcon, Button, Check, Chip, Field, Input, Note, Radio, Segmented, Select, Textarea, Toggle, Tip, cx, Badge, Panel, SubSection,
} from './ui';

export interface StepProps {
  a: Announcement;
  set: (fn: (a: Announcement) => Announcement) => void;
  locked: boolean; // type and identity fixed once published
  onGoTrigger?: (id: string) => void;
}

// Admins write English only; Arabic is generated automatically (see translate.ts).
const LANGS: { id: Lang; label: string }[] = [{ id: 'en', label: 'English' }];
const setLt = (t: LText, l: Lang, v: string): LText => (l === 'en' ? { en: v, ar: toArabic(v) } : { ...t, [l]: v });

// ---------- shared editors ----------
function BilingualRow({ label, value, onChange, max, multiline, hint, placeholder, refFor, onFocusKey, keyBase, rows = 2 }: {
  label: string; value: LText; onChange: (v: LText) => void; max?: number; multiline?: boolean; hint?: string; placeholder?: LText;
  refFor?: (key: string) => (el: HTMLInputElement | HTMLTextAreaElement | null) => void; onFocusKey?: (key: string) => void; keyBase?: string; rows?: number;
}) {
  return (
    <div className="grid gap-3">
      {LANGS.map((l) => {
        const key = keyBase ? `${keyBase}.${l.id}` : undefined;
        const common = {
          dir: l.id === 'ar' ? 'rtl' as const : 'ltr' as const,
          lang: l.id,
          value: value[l.id],
          placeholder: placeholder?.[l.id],
          onFocus: () => key && onFocusKey?.(key),
          invalid: !!max && renderedLength(value[l.id]) > max,
        };
        return (
          <Field key={l.id} label={label} counter={max ? { n: renderedLength(value[l.id]), max } : undefined} hint={hint}>
            {multiline
              ? <Textarea {...common} rows={rows} ref={key && refFor ? refFor(key) : undefined} onChange={(e) => onChange(setLt(value, l.id, e.target.value))} />
              : <Input {...common} ref={key && refFor ? refFor(key) as (el: HTMLInputElement | null) => void : undefined} onChange={(e) => onChange(setLt(value, l.id, e.target.value))} />}
          </Field>
        );
      })}
    </div>
  );
}

function RichEditor({ value, onChange, label, hint, refFor, onFocusKey, keyBase }: { value: LText; onChange: (v: LText) => void; label: string; hint?: string; refFor?: StepRefs['refFor']; onFocusKey?: (k: string) => void; keyBase: string }) {
  const local = useRef<Record<string, HTMLTextAreaElement | null>>({});
  const wrap = (l: Lang, before: string, after = before, placeholder = 'text') => {
    const el = local.current[l]; const v = value[l];
    const s = el?.selectionStart ?? v.length, e = el?.selectionEnd ?? v.length;
    const sel = v.slice(s, e) || placeholder;
    onChange(setLt(value, l, v.slice(0, s) + before + sel + after + v.slice(e)));
    requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(s + before.length, s + before.length + sel.length); });
  };
  const bullet = (l: Lang) => { const el = local.current[l]; const v = value[l]; const s = el?.selectionStart ?? v.length; const ls = v.lastIndexOf('\n', s - 1) + 1; onChange(setLt(value, l, v.slice(0, ls) + '- ' + v.slice(ls))); };
  return (
    <div className="grid gap-3">
      {LANGS.map((l) => (
        <Field key={l.id} label={label} hint={hint}>
          <div className="overflow-hidden rounded-[4px] border border-lp-line focus-within:border-lp-brand focus-within:ring-2 focus-within:ring-lp-brand-soft">
            <div className="flex items-center gap-0.5 border-b border-lp-line bg-lp-surface-2 px-1.5 py-1">
              {[{ i: <Bold size={13} />, t: 'Bold', f: () => wrap(l.id, '**') }, { i: <Italic size={13} />, t: 'Italic', f: () => wrap(l.id, '*') }, { i: <List size={13} />, t: 'Bullet', f: () => bullet(l.id) }, { i: <Link2 size={13} />, t: 'Link', f: () => wrap(l.id, '[', '](https://)', 'link text') }].map((b) => (
                <Tip key={b.t} label={b.t}><button type="button" aria-label={b.t} onClick={b.f} className="inline-flex size-[26px] items-center justify-center rounded-[3px] text-lp-ink-2 hover:bg-lp-surface-3 hover:text-lp-ink">{b.i}</button></Tip>
              ))}
            </div>
            <textarea dir={l.id === 'ar' ? 'rtl' : 'ltr'} lang={l.id} rows={6} value={value[l.id]}
              ref={(el) => { local.current[l.id] = el; refFor?.(`${keyBase}.${l.id}`)(el); }}
              onFocus={() => onFocusKey?.(`${keyBase}.${l.id}`)}
              onChange={(e) => onChange(setLt(value, l.id, e.target.value))}
              className="block w-full resize-y bg-lp-surface px-3 py-2 text-[13px] leading-relaxed text-lp-ink focus:outline-none" />
          </div>
        </Field>
      ))}
    </div>
  );
}

export interface StepRefs { refFor: (key: string) => (el: HTMLInputElement | HTMLTextAreaElement | null) => void; onFocusKey: (key: string) => void }

function PlaceholderBar({ type, onInsert }: { type: AnnType; onInsert: (token: string) => void }) {
  const list = placeholdersFor(type);
  return (
    <div className="flex flex-wrap items-center gap-1.5 rounded-[5px] border border-dashed border-lp-line-strong bg-lp-surface-2 px-3 py-2">
      <span className="me-1 inline-flex items-center gap-1.5 text-[12px] font-medium text-lp-ink-2"><Braces size={13} />Insert at cursor</span>
      {list.map((p) => (
        <Tip key={p.key} label={<span><b>{p.label}</b><br />Source: {p.source}<br />Example: {p.example}{p.live ? <><br />Counts down live in the app.</> : null}{p.prerequisite ? <><br />Prerequisite: {p.prerequisite}</> : null}</span>}>
          <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => onInsert(`{${p.key}}`)}
            className="inline-flex h-[24px] items-center gap-1 rounded-[3px] border border-lp-line bg-lp-surface px-2 font-mono text-[11.5px] text-lp-brand hover:border-lp-brand">
            {`{${p.key}}`}{p.live && <Clock size={10} className="text-lp-ink-3" />}
          </button>
        </Tip>
      ))}
    </div>
  );
}

// ---------- 1. Setup ----------
export function SetupStep({ a, set, locked, onGoTrigger, onTypeChange }: StepProps & { onTypeChange: (t: AnnType) => void }) {
  const s = useNotif();
  const tz = a.schedule.timezone;
  const w = a.type === 'maintenance' ? maintenanceWindow(a) : null;
  const trigger = s.triggers.find((t) => t.id === a.password.triggerId);
  return (
    <div className="flex flex-col gap-6">
      <Field label="Announcement type" hint="Each type brings its own business logic. You can still adjust everything after.">
        <div role="radiogroup" aria-label="Announcement type" className="grid gap-2 sm:grid-cols-2 2xl:grid-cols-3">
          {TYPE_ORDER.map((t) => {
            const m = TYPE_META[t]; const on = a.type === t;
            return (
              <button key={t} role="radio" aria-checked={on} disabled={locked && !on} onClick={() => !on && onTypeChange(t)}
                className={cx('flex gap-3 rounded-[6px] border p-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-45',
                  on ? 'border-lp-brand bg-lp-brand-tint ring-1 ring-lp-brand' : 'border-lp-line bg-lp-surface hover:border-lp-line-strong')}>
                <span className={cx('mt-0.5 inline-flex size-[32px] shrink-0 items-center justify-center rounded-[6px]', on ? 'bg-lp-brand text-white' : 'bg-lp-surface-3 text-lp-ink-2')}><AnnIcon name={m.icon} size={16} /></span>
                <span className="min-w-0">
                  <span className="flex items-center gap-1.5 text-[13px] font-semibold text-lp-ink">{m.label}{m.automated && <Badge tone="violet">Automated</Badge>}</span>
                  <span className="mt-0.5 block text-[11.5px] leading-snug text-lp-ink-3">{m.short}</span>
                </span>
              </button>
            );
          })}
        </div>
      </Field>

      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Notification name" hint="Only admins see this name.">
          <Input value={a.name} onChange={(e) => set((x) => ({ ...x, name: e.target.value }))} placeholder="e.g. Core billing upgrade – maintenance" />
        </Field>
        <Field label="Category" hint="Used for filtering and reporting.">
          <Select value={a.category} onChange={(e) => set((x) => ({ ...x, category: e.target.value as Category }))}>
            {Object.entries(CATEGORY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
        </Field>
        <Field label="Severity"
          hint={a.priority === 'critical' ? 'Critical is always shown first and may need approval.' : 'Sets the order on screen: Critical first, then by severity, then newest.'}>
          <Select aria-label="Severity" value={a.priority} onChange={(e) => set((x) => ({ ...x, priority: e.target.value as Priority }))}>
            {(Object.keys(PRIORITY_META) as Priority[]).map((p) => <option key={p} value={p}>{PRIORITY_META[p].label}</option>)}
          </Select>
        </Field>
      </div>

      <SendVia a={a} set={set} />

      {a.type === 'maintenance' && (
        <SubSection title="Maintenance window" description="The banner counts down to the start and removes itself at the end.">
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Date"><Input type="date" value={a.maintenance.date} onChange={(e) => set((x) => ({ ...x, maintenance: { ...x.maintenance, date: e.target.value } }))} /></Field>
            <Field label="From"><Input type="time" value={a.maintenance.from} onChange={(e) => set((x) => ({ ...x, maintenance: { ...x.maintenance, from: e.target.value } }))} /></Field>
            <Field label="To"><Input type="time" value={a.maintenance.to} onChange={(e) => set((x) => ({ ...x, maintenance: { ...x.maintenance, to: e.target.value } }))} /></Field>
            <Field label="Start showing" hint="Hours before"><Input type="number" min={0} max={72} value={a.maintenance.hoursBefore} onChange={(e) => set((x) => ({ ...x, maintenance: { ...x.maintenance, hoursBefore: Number(e.target.value) } }))} /></Field>
            <Field label="Time zone"><Select value={tz} onChange={(e) => set((x) => ({ ...x, schedule: { ...x.schedule, timezone: e.target.value } }))}>{TIMEZONES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</Select></Field>
          </div>
          {w && (
            <div className="mt-4 flex flex-wrap items-center gap-2 text-[12.5px] text-lp-ink-2">
              <span className="inline-flex items-center gap-1.5 rounded-[4px] bg-lp-brand-tint px-2 py-1 font-medium text-lp-brand"><Clock size={13} />Appears {fmt(w.show, tz)}</span>
              <ArrowRight size={13} className="text-lp-ink-3" />
              <span>counts down {'{hours}'} each hour</span>
              <ArrowRight size={13} className="text-lp-ink-3" />
              <span className="rounded-[4px] bg-lp-bad-soft px-2 py-1 font-medium text-lp-bad">Maintenance {fmtTime(w.start, tz)}–{fmtTime(w.end, tz)}{w.crossesMidnight ? ' (+1 day)' : ''}</span>
              <ArrowRight size={13} className="text-lp-ink-3" />
              <span>removed automatically at {fmtTime(w.end, tz)}</span>
            </div>
          )}
        </SubSection>
      )}

      {a.type === 'password_expiry' && (
        <SubSection title="Automation" description="Each user gets their own reminder; nobody is notified twice.">
          <div className="grid gap-4 sm:grid-cols-[180px_1fr]">
            <Field label="Days before expiry"><Input type="number" min={1} max={30} value={a.password.daysBefore} onChange={(e) => set((x) => ({ ...x, password: { ...x.password, daysBefore: Number(e.target.value) } }))} /></Field>
            <div className="rounded-[5px] border border-lp-line bg-lp-surface-2 p-3 text-[12.5px]">
              <div className="flex items-center justify-between gap-2">
                <p className="font-semibold text-lp-ink">{trigger?.name ?? 'Trigger'}</p>
                {trigger && <Badge tone={trigger.active ? 'ok' : 'mute'} dot>{trigger.active ? 'Active' : 'Inactive'}</Badge>}
              </div>
              <p className="mt-1 text-lp-ink-2">Time-based · {MODELS.user.label} · Password expiry date − {a.password.daysBefore} days · dedup {a.behavior.dedup.windowDays} day</p>
              {onGoTrigger && trigger && <button onClick={() => onGoTrigger(trigger.id)} className="mt-2 inline-flex items-center gap-1 text-[12px] font-medium text-lp-brand hover:underline">Open trigger <ArrowRight size={12} /></button>}
            </div>
          </div>
          <div className="mt-4 grid gap-2 sm:grid-cols-3">
            {[{ t: 'Fires once', d: `${a.password.daysBefore} days before expiry, one banner per user (deduplicated).` }, { t: 'Counts down live', d: '“Countdown to” keeps {days_left} current in the app; the trigger doesn’t re-run daily.' }, { t: 'Clears itself', d: 'When the password changes the user stops matching and the banner is cleared.' }].map((c) => (
              <div key={c.t} className="rounded-[5px] bg-lp-surface-2 p-3"><p className="text-[12.5px] font-semibold text-lp-ink">{c.t}</p><p className="mt-0.5 text-[11.5px] leading-snug text-lp-ink-3">{c.d}</p></div>
            ))}
          </div>
          <Note tone="warn" className="mt-4" icon={<Info size={14} />} title="Backend prerequisite">
            Password expiry date must be a stored field on Users (last password update + the company’s expiry days from password_security). Today expiry is only checked at login. Until then this runs in simulation.
          </Note>
        </SubSection>
      )}

      {a.type === 'new_feature' && (
        <SubSection title="Feature" description="The button opens this screen. Reuses Link Types from push notifications.">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Opens screen" hint="Add a Link Type when a new screen ships and it becomes selectable here.">
              <Select value={a.feature.linkType} onChange={(e) => set((x) => ({ ...x, feature: { ...x.feature, linkType: e.target.value }, primaryAction: { ...x.primaryAction, kind: 'screen', linkType: e.target.value } }))}>
                <option value="">Choose a screen…</option>
                {LINK_TYPES.map((l) => <option key={l.id} value={l.id}>{l.label} · app {l.minVersion}+</option>)}
              </Select>
            </Field>
            <div className="pt-6"><Toggle checked={a.feature.clearWhenTried} onChange={(v) => set((x) => ({ ...x, feature: { ...x.feature, clearWhenTried: v } }))} label="End for a user once they tap it" hint="Shown as “Cleared · tried it” in tracking." /></div>
          </div>
          <Note tone="info" className="mt-4" icon={<Info size={14} />}>We record a <b>button tap</b>, not proof the feature was used. Measuring real usage needs the app to send a feature-used event (backend prerequisite).</Note>
        </SubSection>
      )}

      {a.type === 'policy' && (
        <SubSection title="Acknowledgement" description="Pinned until each user confirms. Every confirmation is stored with its policy version.">
          <div className="flex flex-col gap-4">
            <Toggle checked={a.policy.requiresAck} onChange={(v) => set((x) => ({ ...x, policy: { ...x.policy, requiresAck: v }, behavior: { ...x.behavior, dismissal: v ? 'ack' : 'dismissible', frequency: v ? 'until_ack' : 'session' }, primaryAction: v ? { ...x.primaryAction, kind: 'acknowledge' } : { ...x.primaryAction, kind: 'details' } }))} label="Requires acknowledgement" hint="Users can’t dismiss it; it clears when they confirm." />
            <BilingualRow label="Checkbox text" value={a.policy.checkboxText} onChange={(v) => set((x) => ({ ...x, policy: { ...x.policy, checkboxText: v } }))} />
            <BilingualRow label="Confirm button" value={a.policy.buttonLabel} onChange={(v) => set((x) => ({ ...x, policy: { ...x.policy, buttonLabel: v } }))} />
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Due by"><Input type="datetime-local" value={a.policy.dueBy} onChange={(e) => set((x) => ({ ...x, policy: { ...x.policy, dueBy: e.target.value } }))} /></Field>
              <Field label="After the due date">
                <Select value={a.policy.afterDue} onChange={(e) => set((x) => ({ ...x, policy: { ...x.policy, afterDue: e.target.value as Announcement['policy']['afterDue'] } }))}>
                  <option value="overdue_style">Turn the banner red (overdue)</option>
                  <option value="escalate_popup">Escalate to a pop-up at launch</option>
                  <option value="keep">Keep the same look</option>
                </Select>
              </Field>
              <Field label="Reminder push">
                <Select value={a.policy.reminder} onChange={(e) => set((x) => ({ ...x, policy: { ...x.policy, reminder: e.target.value as Announcement['policy']['reminder'] } }))}>
                  <option value="none">No reminders</option><option value="24h">Every 24 hours while pending</option><option value="48h">Every 48 hours while pending</option><option value="weekly">Weekly while pending</option>
                </Select>
              </Field>
            </div>
            <div className="flex flex-wrap items-center gap-4 rounded-[5px] bg-lp-surface-2 px-3 py-2.5">
              <span className="text-[12.5px] text-lp-ink">Policy version <b>v{a.policy.version}</b></span>
              <Check checked={a.policy.reackOnChange} onChange={(v) => set((x) => ({ ...x, policy: { ...x.policy, reackOnChange: v } }))} label="Ask again if the policy text changes" hint={`Editing the text after publishing starts v${a.policy.version + 1}.`} />
            </div>
          </div>
        </SubSection>
      )}
    </div>
  );
}

// ---------- 2. Content ----------
export function ContentStep({ a, set, refs, insert }: StepProps & { refs: StepRefs; insert: (token: string) => void }) {
  const lim = textLimits(a);
  const fileRef = useRef<HTMLInputElement>(null);
  return (
    <div className="flex flex-col gap-6">
      <BilingualRow label="Title" value={a.title} max={lim.title} keyBase="title" refFor={refs.refFor} onFocusKey={refs.onFocusKey}
        onChange={(v) => set((x) => ({ ...x, title: v }))} hint="Write in English. Arabic is translated automatically: switch the preview to AR to check it." />
      <BilingualRow label="Message" value={a.message} max={lim.message} multiline keyBase="message" refFor={refs.refFor} onFocusKey={refs.onFocusKey}
        onChange={(v) => set((x) => ({ ...x, message: v }))} hint={lim.title === 40 ? 'App Banner limits: 40 characters for the title, 90 for the message (placeholders count as their typical value).' : undefined} />
      {a.type === 'policy' && (
        <>
          <BilingualRow label="Policy summary" value={a.policy.summary} onChange={(v) => set((x) => ({ ...x, policy: { ...x.policy, summary: v } }))} />
          <RichEditor label="Full policy text" keyBase="policy" value={a.policy.body} onChange={(v) => set((x) => ({ ...x, policy: { ...x.policy, body: v } }))} hint="Shown in the app’s bottom sheet before the acknowledgement checkbox." refFor={refs.refFor} onFocusKey={refs.onFocusKey} />
        </>
      )}
    </div>
  );
}

// ---------- Send via (multi-select delivery channels) ----------
type ChannelId = 'sms' | 'email' | 'push' | 'inbox' | 'banner';
const SEND_VIA: { id: ChannelId; label: string; isNew?: boolean }[] = [
  { id: 'sms', label: 'SMS' },
  { id: 'email', label: 'Email' },
  { id: 'push', label: 'Push Notification' },
  { id: 'inbox', label: 'App Inbox' },
  { id: 'banner', label: 'App Banner', isNew: true },
];
function SendVia({ a, set }: { a: Announcement; set: StepProps['set'] }) {
  const c = a.channels;
  const isOn = (id: ChannelId) => (id === 'banner' ? c.banner : c[id].enabled);
  const toggle = (id: ChannelId, on: boolean) => set((x) => {
    const ch = x.channels;
    if (id === 'banner') return { ...x, channels: { ...ch, banner: on } };
    if (id === 'push') return { ...x, channels: { ...ch, push: { ...ch.push, enabled: on, title: ch.push.title.en || ch.push.title.ar ? ch.push.title : { ...x.title }, body: ch.push.body.en || ch.push.body.ar ? ch.push.body : { ...x.message } } } };
    if (id === 'inbox') return { ...x, channels: { ...ch, inbox: { ...ch.inbox, enabled: on, title: ch.inbox.title.en || ch.inbox.title.ar ? ch.inbox.title : { ...x.title }, summary: ch.inbox.summary.en || ch.inbox.summary.ar ? ch.inbox.summary : { ...x.message } } } };
    if (id === 'sms') return { ...x, channels: { ...ch, sms: { ...ch.sms, enabled: on, text: ch.sms.text.en || ch.sms.text.ar ? ch.sms.text : { ...x.message } } } };
    return { ...x, channels: { ...ch, email: { ...ch.email, enabled: on, subject: ch.email.subject.en || ch.email.subject.ar ? ch.email.subject : { ...x.title }, body: ch.email.body.en || ch.email.body.ar ? ch.email.body : { ...x.message } } } };
  });
  const count = SEND_VIA.filter((o) => isOn(o.id)).length;
  return (
    <Field label="Send via" hint={count === 0 ? 'Choose at least one channel.' : 'Pick every channel this message goes out on. Write each channel’s text in the Channels step.'} error={count === 0 ? 'Choose at least one channel.' : undefined}>
      <div role="group" aria-label="Send via" className="flex flex-wrap gap-2">
        {SEND_VIA.map((o) => {
          const on = isOn(o.id);
          return (
            <label key={o.id} className={cx('inline-flex h-[36px] cursor-pointer select-none items-center gap-2 rounded-[6px] border px-3 text-[13px] transition-colors',
              on ? 'border-lp-brand bg-lp-brand-tint text-lp-ink' : 'border-lp-line bg-lp-surface text-lp-ink-2 hover:border-lp-line-strong')}>
              <input type="checkbox" checked={on} onChange={(e) => toggle(o.id, e.target.checked)} className="size-[15px] cursor-pointer accent-[var(--lp-brand)]" />
              <span className={on ? 'font-medium' : ''}>{o.label}</span>
              {o.isNew && <span className="rounded-[3px] bg-lp-brand px-1.5 py-[1px] text-[9.5px] font-bold uppercase tracking-wide text-lp-brand-ink">New</span>}
            </label>
          );
        })}
      </div>
    </Field>
  );
}

// ---------- Upload zone (Portal document upload pattern) ----------
const UPLOAD_ACCEPT = '.jpg,.jpeg,.png,.gif,.mp4,.pdf,.psd,.ai,.doc,.docx,.ppt,.pptx';
const UPLOAD_EXT = /\.(jpe?g|png|gif|mp4|pdf|psd|ai|docx?|pptx?)$/i;
function UploadZone({ attachments, onAdd, onRemove }: { attachments: Announcement['attachments']; onAdd: (files: File[]) => void; onRemove: (id: string) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [rejected, setRejected] = useState<string[]>([]);
  const take = (list: FileList | null) => {
    const files = Array.from(list ?? []);
    const ok = files.filter((f) => UPLOAD_EXT.test(f.name));
    setRejected(files.filter((f) => !UPLOAD_EXT.test(f.name)).map((f) => f.name));
    if (ok.length) onAdd(ok);
  };
  const size = (b: number) => (b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
  return (
    <div className="rounded-[8px] border border-lp-line bg-lp-surface p-2.5">
      <input ref={ref} type="file" multiple accept={UPLOAD_ACCEPT} className="hidden" onChange={(e) => { take(e.target.files); e.target.value = ''; }} />
      <div role="button" tabIndex={0} aria-label="Upload documents"
        onClick={() => ref.current?.click()}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ref.current?.click(); } }}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); take(e.dataTransfer.files); }}
        className={cx('flex cursor-pointer flex-col items-center justify-center rounded-[6px] border border-dashed px-4 py-9 text-center transition-colors',
          over ? 'border-lp-brand bg-lp-brand-tint' : 'border-lp-line-strong bg-lp-surface-2 hover:border-lp-brand')}>
        <span className="inline-flex size-[44px] items-center justify-center rounded-full bg-lp-brand-soft text-lp-brand"><Info size={20} /></span>
        <p className="mt-3 text-[13px] font-medium text-lp-ink">{attachments.length ? 'Drop more files or click to upload' : 'No Document found'}</p>
        <p className="mt-1 text-[11.5px] text-lp-ink-2">Supported formats: JPEG, PNG, GIF, MP4, PDF, PSD, AI, Word, PPT</p>
      </div>
      {rejected.length > 0 && <p className="mt-2 text-[11.5px] text-lp-bad">Not supported: {rejected.join(', ')}</p>}
      {attachments.length > 0 && (
        <ul className="mt-2.5 flex flex-col gap-1.5">
          {attachments.map((f) => (
            <li key={f.id} className="flex items-center gap-3 rounded-[6px] border border-lp-line px-3 py-2 text-[12.5px]">
              <span className="inline-flex size-[30px] shrink-0 items-center justify-center rounded-[6px] bg-lp-brand-tint text-lp-brand">{f.kind === 'image' ? <ImageIcon size={15} /> : <Paperclip size={15} />}</span>
              <span className="min-w-0 flex-1"><span className="block truncate font-medium text-lp-ink">{f.name}</span><span className="text-[11px] text-lp-ink-3">{size(f.size)}</span></span>
              <button aria-label={`Remove ${f.name}`} onClick={() => onRemove(f.id)} className="inline-flex size-[28px] items-center justify-center rounded-[4px] text-lp-ink-3 hover:bg-lp-bad-soft hover:text-lp-bad"><Trash2 size={14} /></button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ---------- 3. Look ----------
function FormatThumb({ f, active }: { f: Format; active: boolean }) {
  const c = active ? 'var(--lp-brand)' : 'var(--lp-ink-3)';
  return (
    <svg viewBox="0 0 40 64" className="h-[52px] w-[32px]" aria-hidden>
      <rect x="1" y="1" width="38" height="62" rx="7" fill="none" stroke="var(--lp-line-strong)" strokeWidth="1.5" />
      {f === 'banner' && <rect x="5" y="8" width="30" height="9" rx="2.5" fill={c} />}
      {f === 'card' && <rect x="5" y="26" width="30" height="13" rx="2.5" fill={c} />}
      {f === 'bottom_sheet' && <><rect x="1.8" y="1.8" width="36.4" height="60.4" rx="6" fill="var(--lp-ink)" opacity=".12" /><rect x="2" y="40" width="36" height="22" rx="5" fill={c} /></>}
      {f === 'popup' && <><rect x="1.8" y="1.8" width="36.4" height="60.4" rx="6" fill="var(--lp-ink)" opacity=".12" /><rect x="7" y="22" width="26" height="20" rx="3" fill={c} /></>}
      {f === 'fullscreen' && <rect x="2" y="2" width="36" height="60" rx="6" fill={c} />}
      {(f === 'banner' || f === 'card') && <><rect x="5" y={f === 'banner' ? 21 : 9} width="30" height="5" rx="1.5" fill="var(--lp-line-strong)" /><rect x="5" y="44" width="30" height="5" rx="1.5" fill="var(--lp-line-strong)" /></>}
    </svg>
  );
}

export function LookStep({ a, set }: StepProps) {
  const s = useNotif();
  const [presetName, setPresetName] = useState('');
  const ap = a.appearance;
  const setAp = (patch: Partial<Announcement['appearance']>) => set((x) => ({ ...x, appearance: { ...x.appearance, ...patch } }));
  const ratio = contrast(ap.custom.bg, ap.custom.fg);
  return (
    <div className="flex flex-col gap-6">
      <Note tone="info" icon={<Info size={14} />}>The message always appears as a card pinned at the top of Home. When several are live: Critical first, then by severity, then newest. What its button opens is set in the Button section.</Note>

      <Field label="Style">
        <div className="flex flex-wrap gap-2">
          {[...STYLE_KEYS, 'custom' as const].map((k) => {
            const pal = k === 'custom' ? { bg: ap.custom.bg, fg: ap.custom.fg } : STYLE_META[k].light;
            return (
              <button key={k} onClick={() => setAp({ style: k as StyleKey })} aria-pressed={ap.style === k}
                className={cx('inline-flex h-[34px] items-center gap-2 rounded-full border pl-1.5 pr-3 text-[12.5px] transition-colors', ap.style === k ? 'border-lp-brand ring-1 ring-lp-brand' : 'border-lp-line hover:border-lp-line-strong')}>
                <span className="inline-flex size-[22px] items-center justify-center rounded-full text-[10px] font-bold" style={{ background: pal.bg, color: pal.fg, boxShadow: 'inset 0 0 0 1px rgba(0,0,0,.08)' }}>Aa</span>
                <span className="text-lp-ink">{k === 'custom' ? 'Custom' : STYLE_META[k].label}</span>
              </button>
            );
          })}
        </div>
      </Field>
      {ap.style === 'custom' && (
        <div className="grid gap-4 rounded-[6px] border border-lp-line p-4 sm:grid-cols-4">
          {(['bg', 'fg', 'accent'] as const).map((k) => (
            <Field key={k} label={k === 'bg' ? 'Background' : k === 'fg' ? 'Text' : 'Button & icon'}>
              <div className="flex items-center gap-2">
                <input type="color" aria-label={k} value={ap.custom[k]} onChange={(e) => setAp({ custom: { ...ap.custom, [k]: e.target.value } })} className="h-[36px] w-[44px] cursor-pointer rounded-[4px] border border-lp-line bg-lp-surface p-1" />
                <Input value={ap.custom[k]} onChange={(e) => setAp({ custom: { ...ap.custom, [k]: e.target.value } })} className="font-mono text-[12px]" />
              </div>
            </Field>
          ))}
          <div className="flex flex-col justify-end">
            <Badge tone={ratio >= 4.5 ? 'ok' : ratio >= 3 ? 'warn' : 'bad'} className="self-start">{ratio.toFixed(1)}:1 {ratio >= 4.5 ? 'AA pass' : 'Too low'}</Badge>
            <p className="mt-1 text-[11px] text-lp-ink-3">Dark mode uses the same custom colors.</p>
          </div>
        </div>
      )}

      <Field label="Icon">
        <div className="flex flex-wrap gap-1.5">
          {ICONS.map((i) => (
            <Tip key={i} label={i}>
              <button aria-label={i} aria-pressed={ap.icon === i} onClick={() => setAp({ icon: i })}
                className={cx('inline-flex size-[38px] items-center justify-center rounded-[6px] border transition-colors', ap.icon === i ? 'border-lp-brand bg-lp-brand-tint text-lp-brand' : 'border-lp-line text-lp-ink-2 hover:border-lp-line-strong')}>
                <AnnIcon name={i} size={17} />
              </button>
            </Tip>
          ))}
        </div>
      </Field>

      {ap.format !== 'banner' && (
        <Field label="Image (optional)" hint="Used by Card, Pop-up and Full screen. Paste an https:// image address.">
          <div className="flex gap-2">
            <Input value={ap.imageUrl ?? ''} placeholder="https://…" onChange={(e) => setAp({ imageUrl: e.target.value || undefined })} />
            <Button icon={<ImageIcon size={14} />} onClick={() => setAp({ imageUrl: 'https://images.unsplash.com/photo-1556656793-08538906a9f8?w=800&q=70' })}>Sample</Button>
          </div>
        </Field>
      )}

    </div>
  );
}

// ---------- 4. Actions ----------
// The message is always a pinned card; the button decides what opens on tap.
type TapMode = 'none' | 'sheet' | 'page' | 'link' | 'ack';
const LINK_KINDS: ActionKind[] = ['screen', 'url', 'document', 'support', 'change_password'];
const TAP_MODES: { id: TapMode; label: string; hint: string }[] = [
  { id: 'sheet', label: 'Details in a bottom sheet', hint: 'Tapping the button slides up a sheet with the details text.' },
  { id: 'page', label: 'Details on a new page', hint: 'Tapping the button opens a full page with the details text.' },
  { id: 'link', label: 'Direct link', hint: 'Tapping the button goes straight to an app screen, website or document.' },
  { id: 'none', label: 'No button', hint: 'The card is read-only.' },
  { id: 'ack', label: 'Acknowledge', hint: 'Opens the policy and records the user’s confirmation.' },
];
const modeOf = (k: ActionKind, view?: 'sheet' | 'page'): TapMode =>
  k === 'none' ? 'none' : k === 'acknowledge' ? 'ack' : k === 'details' ? (view === 'page' ? 'page' : 'sheet') : 'link';

export function ActionsStep({ a, set, goContent }: StepProps & { goContent: () => void }) {
  const act = a.primaryAction;
  const setAct = (patch: Partial<Announcement['primaryAction']>) => set((x) => ({ ...x, primaryAction: { ...x.primaryAction, ...patch } }));
  const mode = modeOf(act.kind, act.detailsView);
  const ackAllowed = a.type === 'policy' || a.behavior.dismissal === 'ack';
  const modes = TAP_MODES.filter((m) => m.id !== 'ack' || ackAllowed);
  const label = (fallback: string) => (act.label.en || act.label.ar ? act.label : autoLt(fallback));
  function pick(m: TapMode) {
    if (m === 'none') setAct({ kind: 'none' });
    else if (m === 'sheet' || m === 'page') setAct({ kind: 'details', detailsView: m, linkType: m === 'sheet' ? undefined : act.linkType, label: label('Details') });
    else if (m === 'ack') setAct({ kind: 'acknowledge', label: label('Acknowledge') });
    else setAct({ kind: LINK_KINDS.includes(act.kind) ? act.kind : 'screen', label: label('Open') });
  }
  return (
    <div className="flex flex-col gap-6">
      <Field label="When the user taps the button">
        <div role="radiogroup" aria-label="Button action" className="grid gap-2 sm:grid-cols-3">
          {modes.map((m) => (
            <button key={m.id} type="button" role="radio" aria-checked={mode === m.id} onClick={() => pick(m.id)}
              className={cx('flex flex-col items-start gap-1 rounded-[6px] border p-3 text-left transition-colors', mode === m.id ? 'border-lp-brand bg-lp-brand-tint ring-1 ring-lp-brand' : 'border-lp-line bg-lp-surface hover:border-lp-line-strong')}>
              <span className="text-[13px] font-semibold text-lp-ink">{m.label}</span>
              <span className="text-[11.5px] leading-snug text-lp-ink-3">{m.hint}</span>
            </button>
          ))}
        </div>
      </Field>
      {act.kind !== 'none' && (
      <div className="grid items-start gap-4 md:grid-cols-2">
      {mode === 'page' && (
        <Field label="Screen" hint="The page that opens when the button is tapped.">
          <Select aria-label="Screen" value={act.linkType ?? ''} onChange={(e) => setAct({ linkType: e.target.value || undefined })}>
            <option value="">Announcement details (title & message)</option>
            {LINK_TYPES.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
          </Select>
        </Field>
      )}
      {mode === 'link' && (
        <Field label="Link to" hint="App screens are the same Link Types push notifications use.">
          <Select aria-label="Link to"
            value={act.kind === 'screen' ? `screen:${act.linkType ?? ''}` : act.kind}
            onChange={(e) => {
              const v = e.target.value;
              if (v.startsWith('screen:')) setAct({ kind: 'screen', linkType: v.slice(7) });
              else setAct({ kind: v as ActionKind, linkType: v === 'change_password' ? 'change_password' : act.linkType });
            }}>
            <option value="screen:">Choose where the button goes…</option>
            <optgroup label="App screen">
              {LINK_TYPES.filter((l) => l.id !== 'change_password').map((l) => <option key={l.id} value={`screen:${l.id}`}>{l.label}</option>)}
            </optgroup>
            <optgroup label="Other">
              {LINK_KINDS.filter((k) => k !== 'screen').map((k) => <option key={k} value={k}>{ACTION_META[k].label}</option>)}
            </optgroup>
          </Select>
        </Field>
      )}
        <BilingualRow label="Button label" value={act.label} max={20} onChange={(v) => setAct({ label: v })} />
      </div>
      )}
      {act.kind !== 'none' && (
        <>
          {act.kind === 'url' && <Field label="Web address"><Input value={act.url ?? ''} placeholder="https://" onChange={(e) => setAct({ url: e.target.value.trim() })} /></Field>}
          {act.kind === 'document' && (
            <Field label="Document">
              <Select value={act.documentId ?? ''} onChange={(e) => setAct({ documentId: e.target.value })}>
                <option value="">Choose a document…</option>{DOCUMENTS.map((d) => <option key={d.id} value={d.id}>{d.name} · {d.size}</option>)}
              </Select>
            </Field>
          )}
          {act.kind === 'details' && <Note tone="info" icon={<Info size={14} />}>The {act.detailsView === 'page' ? 'new page' : 'bottom sheet'} shows the title and message from Content. <button className="font-semibold underline" onClick={goContent}>Edit content</button></Note>}
          <Toggle checked={a.behavior.clearOnTap} onChange={(v) => set((x) => ({ ...x, behavior: { ...x.behavior, clearOnTap: v } }))} label="Clear after the button is tapped" hint="Recorded as “Cleared after action”, separate from dismissals." />
        </>
      )}
    </div>
  );
}

// ---------- 6. Schedule ----------
const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
export function TimingStep({ a, set, overlaps }: StepProps & { overlaps: { a: Announcement; shared: number }[] }) {
  const tz = a.schedule.timezone;
  const sch = a.schedule;
  const setS = (patch: Partial<Announcement['schedule']>) => set((x) => ({ ...x, schedule: { ...x.schedule, ...patch } }));
  const occurrences = useMemo(() => {
    if (sch.recurrence === 'none') return [];
    const start = (sch.mode === 'now' ? Date.now() : localToUtc(sch.start, tz)) ?? Date.now();
    const step = sch.recurrence === 'daily' ? DAY : sch.recurrence === 'weekly' ? 7 * DAY : 30 * DAY;
    const until = localToUtc(sch.recurrenceUntil, tz) ?? Infinity;
    return Array.from({ length: 4 }, (_, i) => start + i * step).filter((t) => t <= until);
  }, [sch, tz]);
  if (a.type === 'maintenance' || a.type === 'password_expiry') {
    const w = maintenanceWindow(a);
    return (
      <div className="flex flex-col gap-5">
        {a.type === 'maintenance' ? (
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Card appears"><Input readOnly value={w ? fmt(w.show, tz) : '—'} className="bg-lp-surface-2" /></Field>
            <Field label="Card removed"><Input readOnly value={w ? fmt(w.end, tz) : '—'} className="bg-lp-surface-2" /></Field>
            <Field label="Time zone"><Select value={tz} onChange={(e) => setS({ timezone: e.target.value })}>{TIMEZONES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</Select></Field>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Starts"><Input readOnly value={`${a.password.daysBefore} days before expiry`} className="bg-lp-surface-2" /></Field>
            <Field label="Ends"><Input readOnly value="At expiry or password change" className="bg-lp-surface-2" /></Field>
            <Field label="Time zone"><Select value={tz} onChange={(e) => setS({ timezone: e.target.value })}>{TIMEZONES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</Select></Field>
          </div>
        )}
        <Note tone="info" icon={<Zap size={14} />}>
          {a.type === 'maintenance' ? 'Calculated automatically. Change the date, times or “Start showing” in the maintenance window above.' : `Runs every day while the trigger is active. Change the number of days in Automation above.`}
        </Note>
      </div>
    );
  }
  // Simple schedule: when it shows, when it hides, and on which days.
  const startValue = sch.mode === 'now' && a.publishedAt ? utcToLocal(Date.parse(a.publishedAt), tz) : sch.start;
  const days = sch.days ?? ALL_DAYS;
  // Date range + daily time range. Stored as start = dateFrom T timeFrom, end = dateTo T timeTo.
  const [dFrom = '', tFrom = '09:00'] = (startValue || '').split('T');
  const [dTo = '', tTo = '17:00'] = (sch.noEnd ? '' : sch.end || '').split('T');
  const setRange = (df: string, tf: string, dt: string, tt: string) =>
    setS({ mode: 'scheduled', noEnd: false, recurrence: 'none', dailyHours: true, start: df ? `${df}T${tf || '00:00'}` : '', end: dt ? `${dt}T${tt || '23:59'}` : '' });
  const dateErr = dFrom && dTo && dTo < dFrom ? 'Must be on or after “Date From”.' : undefined;
  const timeErr = tFrom && tTo && tTo <= tFrom ? 'Must be after “Time From”.' : undefined;
  // Weekdays that actually occur in the date range; the others can't be picked.
  const available = daysInRange(dFrom, dTo) ?? ALL_DAYS;
  const effective = days.filter((d) => available.includes(d));
  const daysErr = days.length === 0 ? 'Choose at least one day.'
    : effective.length === 0 ? 'None of the selected days fall between Date From and Date To.' : undefined;
  const daysHint = effective.length === available.length
    ? (available.length === 7 ? 'Shows every day in the date range.' : `Shows every day in the date range (${available.map((d) => DAY_NAMES[d]).join(', ')}).`)
    : `Shows only on ${effective.map((d) => DAY_NAMES[d]).join(', ')}.`;
  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Date From"><Input type="date" value={dFrom} onChange={(e) => setRange(e.target.value, tFrom, dTo, tTo)} /></Field>
        <Field label="Date To" error={dateErr}><Input type="date" value={dTo} min={dFrom || undefined} onChange={(e) => setRange(dFrom, tFrom, e.target.value, tTo)} /></Field>
        <Field label="Time From"><Input type="time" value={tFrom} onChange={(e) => setRange(dFrom, e.target.value, dTo, tTo)} /></Field>
        <Field label="Time To" error={timeErr}><Input type="time" value={tTo} onChange={(e) => setRange(dFrom, tFrom, dTo, e.target.value)} /></Field>
      </div>
      <Field label="Days" hint={daysHint} error={daysErr}>
        <div role="group" aria-label="Days" className="flex flex-wrap gap-1.5">
          {DAY_NAMES.map((n, d) => {
            const avail = available.includes(d);
            const on = avail && days.includes(d);
            return (
              <button key={n} type="button" aria-pressed={on} disabled={!avail} title={avail ? undefined : 'Not in the selected date range'}
                onClick={() => setS({ days: days.includes(d) ? days.filter((x) => x !== d) : [...days, d].sort() })}
                className={cx('h-[34px] min-w-[52px] rounded-[6px] border px-3 text-[12.5px] font-medium transition-colors',
                  !avail ? 'cursor-not-allowed border-lp-line bg-lp-surface-2 text-lp-ink-3 opacity-60'
                    : on ? 'border-lp-brand bg-lp-brand-tint text-lp-brand' : 'border-lp-line bg-lp-surface text-lp-ink-2 hover:border-lp-line-strong')}>
                {n}
              </button>
            );
          })}
        </div>
      </Field>
    </div>
  );
}

function CoexistPanel({ overlaps }: { overlaps: { a: Announcement; shared: number }[] }) {
  if (!overlaps.length) return <Note tone="ok" icon={<Info size={14} />}>No other live or scheduled announcement shares these users and places in this window.</Note>;
  return (
    <SubSection title="Shares the screen with" description="Order on screen: Critical first, then by severity, then newest. At most one pop-up per session; others wait.">
      <ul className="flex flex-col divide-y divide-lp-line">
        {overlaps.map((o) => (
          <li key={o.a.id} className="flex items-center justify-between gap-3 py-2 text-[12.5px]">
            <span className="flex min-w-0 items-center gap-2"><AnnIcon name={o.a.appearance.icon} size={14} className="text-lp-ink-3" /><span className="truncate text-lp-ink">{o.a.name}</span><Badge tone={PRIORITY_META[o.a.priority].tone}>{PRIORITY_META[o.a.priority].label}</Badge></span>
            <span className="shrink-0 text-lp-ink-3">{o.shared.toLocaleString()} shared users · {FORMAT_META[o.a.appearance.format].label}</span>
          </li>
        ))}
      </ul>
    </SubSection>
  );
}

// ---------- 7. Behavior ----------
export function BehaviorStep({ a, set }: StepProps) {
  const s = useNotif();
  const b = a.behavior;
  const setB = (patch: Partial<Behavior>) => set((x) => ({ ...x, behavior: { ...x.behavior, ...patch } }));
  const endsOptions = (Object.keys(ENDS_META) as Announcement['behavior']['ends'][]).filter((k) =>
    k === 'record_date' ? a.type === 'password_expiry' : k === 'maintenance_end' ? a.type === 'maintenance' : k === 'schedule' ? a.type !== 'password_expiry' && a.type !== 'maintenance' : true);
  const freqDisabled = (f: string) => (f === 'until_ack' && b.dismissal !== 'ack');
  return (
    <div className="flex flex-col gap-6">
      <Field label="Dismissal">
        <div className="flex flex-col gap-2.5">
          {(Object.keys(DISMISS_META) as Announcement['behavior']['dismissal'][]).map((d) => (
            <Radio key={d} name="dismiss" checked={b.dismissal === d} disabled={d === 'ack' && a.type !== 'policy' && a.primaryAction.kind !== 'acknowledge'}
              onChange={() => setB({ dismissal: d, frequency: d === 'ack' ? 'until_ack' : b.frequency === 'until_ack' ? 'session' : b.frequency })}
              label={DISMISS_META[d].label} hint={DISMISS_META[d].hint + (d === 'ack' && a.type !== 'policy' && a.primaryAction.kind !== 'acknowledge' ? ' Choose the Acknowledge button first.' : '')} />
          ))}
        </div>
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="After a user dismisses it" hint={b.dismissal !== 'dismissible' ? 'Only applies when users can dismiss it.' : undefined}>
          <Select disabled={b.dismissal !== 'dismissible'} value={b.afterDismiss} onChange={(e) => setB({ afterDismiss: e.target.value as Announcement['behavior']['afterDismiss'] })}>
            {Object.entries(AFTER_DISMISS_META).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
        </Field>
        {b.afterDismiss === 'after_hours' && b.dismissal === 'dismissible' && <Field label="Reappear after (hours)"><Input type="number" min={1} max={720} value={b.reappearHours} onChange={(e) => setB({ reappearHours: Number(e.target.value) })} /></Field>}
        <Field label="How often it shows">
          <Select value={b.frequency} onChange={(e) => setB({ frequency: e.target.value as Announcement['behavior']['frequency'] })}>
            {Object.entries(FREQUENCY_META).map(([k, v]) => <option key={k} value={k} disabled={freqDisabled(k)}>{v}{freqDisabled(k) ? ' (needs acknowledgement)' : ''}</option>)}
          </Select>
        </Field>
      </div>
      <Field label="Where it appears" hint="Pick one or more places in the app.">
        <div className="flex flex-wrap gap-1.5">
          {PLACEMENTS.map((p) => <Chip key={p.id} title={p.hint} active={b.placements.includes(p.id)} onClick={() => setB({ placements: b.placements.includes(p.id) ? b.placements.filter((x) => x !== p.id) : [...b.placements, p.id] })}>{p.label}</Chip>)}
        </div>
      </Field>
      <Note tone="mute" icon={<Info size={14} />}>Never interrupts: {QUIET_SCREENS.filter((q) => s.settings.quietScreens.includes(q.id)).map((q) => q.label).join(', ')}. Pop-ups and full-screen wait until the user leaves these screens.</Note>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Ends for a user">
          <Select value={b.ends} onChange={(e) => setB({ ends: e.target.value as Announcement['behavior']['ends'] })}>
            {endsOptions.map((k) => <option key={k} value={k}>{ENDS_META[k]}{k === 'record_date' ? ' (Password expiry date)' : ''}</option>)}
          </Select>
        </Field>
        {b.ends === 'after_days' && <Field label="Days per user"><Input type="number" min={1} value={b.endsAfterDays} onChange={(e) => setB({ endsAfterDays: Number(e.target.value) })} /></Field>}
        <Field label="Countdown to" hint="Keeps {countdown} live in the app without re-sending.">
          <Select value={b.countdownTo} onChange={(e) => setB({ countdownTo: e.target.value })}>
            <option value="">No countdown</option>
            {a.type === 'maintenance' && <option value="maintenance_start">Maintenance start</option>}
            {a.type === 'password_expiry' && <option value="password_expiry_date">Password expiry date</option>}
            {a.type === 'policy' && <option value="policy_due">Acknowledgement due date</option>}
          </Select>
        </Field>
      </div>
      <div className="flex flex-col gap-3">
        <Toggle disabled={a.audience.mode !== 'filter'} checked={b.clearWhenNotMatching} onChange={(v) => setB({ clearWhenNotMatching: v })} label="Clear when the user no longer matches" hint={a.audience.mode === 'filter' ? 'e.g. a password change moves the expiry date, so the user stops matching.' : 'Available for filter audiences.'} />
        <Toggle checked={b.dedup.enabled} onChange={(v) => setB({ dedup: { ...b.dedup, enabled: v } })} label="Deduplicate deliveries" hint="Never deliver this to the same recipient twice inside the window (recipient + announcement ID)." />
        {b.dedup.enabled && <Field label="Dedup window (days)" className="max-w-[160px]"><Input type="number" min={1} value={b.dedup.windowDays} onChange={(e) => setB({ dedup: { ...b.dedup, windowDays: Number(e.target.value) } })} /></Field>}
      </div>
      <div className="rounded-[6px] border border-lp-line p-4">
        <p className="mb-2 text-[12.5px] font-semibold text-lp-ink">How it can leave a user’s screen</p>
        <div className="grid gap-x-6 gap-y-1.5 text-[12px] text-lp-ink-2 sm:grid-cols-2">
          <span><b className="text-lp-ink">Dismissed</b> · user closed it {b.dismissal !== 'dismissible' && <em>(off)</em>}</span>
          <span><b className="text-lp-ink">Expired</b> · {ENDS_META[b.ends].toLowerCase()}</span>
          <span><b className="text-lp-ink">Cleared automatically</b> · {b.clearWhenNotMatching ? 'stops matching' : <em>off</em>}</span>
          <span><b className="text-lp-ink">Cleared after action</b> · {b.clearOnTap || (a.type === 'new_feature' && a.feature.clearWhenTried) ? 'button tapped' : <em>off</em>}</span>
          <span><b className="text-lp-ink">Acknowledged</b> · {b.dismissal === 'ack' ? 'user confirmed' : <em>off</em>}</span>
          <span><b className="text-lp-ink">Cancelled</b> · by an admin, any time</span>
        </div>
      </div>
    </div>
  );
}

// ---------- 8. Channels ----------
export function DeliveryStep({ a, set }: StepProps) {
  const c = a.channels;
  const setC = (patch: Partial<Announcement['channels']>) => set((x) => ({ ...x, channels: { ...x.channels, ...patch } }));
  const copyFromMain = (k: 'push' | 'inbox') => k === 'push'
    ? setC({ push: { ...c.push, title: { ...a.title }, body: { ...a.message } } })
    : setC({ inbox: { ...c.inbox, title: { ...a.title }, summary: { ...a.message } } });
  const block = (key: 'banner' | 'push' | 'inbox' | 'sms' | 'email', title: string, hint: string, on: boolean, toggle: (v: boolean) => void, body?: React.ReactNode, extra?: React.ReactNode) => (
    <div className={cx('rounded-[6px] border transition-colors', on ? 'border-lp-line bg-lp-surface' : 'border-lp-line bg-lp-surface-2')}>
      <div className="flex items-center justify-between gap-3 px-4 py-3">
        <Toggle id={`ch-${key}`} checked={on} onChange={toggle} label={<span className="font-semibold">{title}</span>} hint={hint} />
        {on && extra}
      </div>
      {on && body && <div className="border-t border-lp-line px-4 py-4">{body}</div>}
    </div>
  );
  return (
    <div className="flex flex-col gap-3">
      <div className="mb-1 grid gap-2 text-[11.5px] text-lp-ink-2 sm:grid-cols-3">
        <div className="rounded-[5px] bg-lp-surface-2 p-2.5"><b className="text-lp-ink">App Banner</b> is temporary: it lives in the app for its window and updates live.</div>
        <div className="rounded-[5px] bg-lp-surface-2 p-2.5"><b className="text-lp-ink">Push</b> is sent once to the lock screen and can’t be recalled.</div>
        <div className="rounded-[5px] bg-lp-surface-2 p-2.5"><b className="text-lp-ink">App Inbox</b> keeps a fixed copy after the banner is gone.</div>
      </div>
      {block('banner', 'App Banner (in-app)', 'Uses the presentation from Look.', c.banner, (v) => setC({ banner: v }))}
      {block('push', 'Push notification', 'Its own short text, resolved once at send time.', c.push.enabled, (v) => setC({ push: { ...c.push, enabled: v, title: c.push.title.en || c.push.title.ar ? c.push.title : { ...a.title }, body: c.push.body.en || c.push.body.ar ? c.push.body : { ...a.message } } }),
        <div className="flex flex-col gap-3"><BilingualRow label="Push title" value={c.push.title} max={50} onChange={(v) => setC({ push: { ...c.push, title: v } })} /><BilingualRow label="Push body" value={c.push.body} max={150} multiline onChange={(v) => setC({ push: { ...c.push, body: v } })} /></div>,
        <Button size="sm" variant="ghost" icon={<Copy size={13} />} onClick={() => copyFromMain('push')}>Copy from banner</Button>)}
      {block('inbox', 'Keep a copy in App Inbox', 'Title and summary stay fixed: no live countdown. Details become the body.', c.inbox.enabled, (v) => setC({ inbox: { ...c.inbox, enabled: v, title: c.inbox.title.en || c.inbox.title.ar ? c.inbox.title : { ...a.title }, summary: c.inbox.summary.en || c.inbox.summary.ar ? c.inbox.summary : { ...a.message } } }),
        <div className="flex flex-col gap-3"><BilingualRow label="Inbox title" value={c.inbox.title} max={60} onChange={(v) => setC({ inbox: { ...c.inbox, title: v } })} /><BilingualRow label="Inbox summary" value={c.inbox.summary} max={140} multiline onChange={(v) => setC({ inbox: { ...c.inbox, summary: v } })} /></div>,
        <Button size="sm" variant="ghost" icon={<Copy size={13} />} onClick={() => copyFromMain('inbox')}>Copy from banner</Button>)}
      {block('sms', 'SMS', 'To the registered mobile number. Charged per message.', c.sms.enabled, (v) => setC({ sms: { ...c.sms, enabled: v } }),
        <BilingualRow label="SMS text" value={c.sms.text} multiline onChange={(v) => setC({ sms: { ...c.sms, text: v } })} />)}
      {block('email', 'Email', 'To the registered email address.', c.email.enabled, (v) => setC({ email: { ...c.email, enabled: v } }),
        <div className="flex flex-col gap-3"><BilingualRow label="Subject" value={c.email.subject} onChange={(v) => setC({ email: { ...c.email, subject: v } })} /><BilingualRow label="Body" value={c.email.body} multiline rows={4} onChange={(v) => setC({ email: { ...c.email, body: v } })} /></div>)}
      <div className="mt-2"><Toggle checked={c.forceSend} onChange={(v) => setC({ forceSend: v })} label="Force send immediately" hint="Skips batching and quiet-hour throttling for push, SMS and email. Use for outages and security notices." /></div>
    </div>
  );
}
