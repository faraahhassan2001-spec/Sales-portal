// Report dropdown: Excel download, email (simulated), scheduled report settings (simulated).
import React, { useEffect, useMemo, useState } from 'react';
import * as Menu from '@radix-ui/react-dropdown-menu';
import { toast } from 'sonner';
import { ChevronDown, FileSpreadsheet, FileDown, Mail, CalendarClock, X } from 'lucide-react';
import { Button, Modal, Field, Select, Toggle, Note, cx } from '../notifications/ui';
import { HOLDINGS, PRODUCTS, node, type Scope, type Category, type Level } from './data';
import { buildXlsx, saveBlob } from './xlsx';

export interface ReportFilters {
  productQuery: string;
  category: Category | '';
  /** Channel or wholesale/retail group node id. */
  channel: string;
  memberQuery: string;
  level: Level | '';
  hideZero: boolean;
}

export function countApplied(f: ReportFilters) {
  return [f.productQuery.trim(), f.category, f.channel, f.memberQuery.trim(), f.level, !f.hideZero].filter(Boolean).length;
}
export function describeFilters(f: ReportFilters): string[] {
  const out: string[] = [];
  if (f.productQuery.trim()) out.push(`Product contains “${f.productQuery.trim()}”`);
  if (f.category) out.push(`Category: ${f.category}`);
  if (f.channel) out.push(`Channel: ${node(f.channel).name}`);
  if (f.memberQuery.trim()) out.push(`Member contains “${f.memberQuery.trim()}”`);
  if (f.level) out.push(`Level: ${f.level}`);
  out.push(f.hideZero ? 'Zero stock hidden' : 'Zero stock included');
  return out;
}

const inChannel = (id: string, ch: string) => { let n: string | null = id; while (n) { if (n === ch) return true; n = node(n).parentId; } return false; };
const has = (hay: string, q: string) => hay.toLowerCase().includes(q.trim().toLowerCase());

/** Every member × product record that matches scope + filters (not just what is on screen). */
export function reportRows(scope: Scope, f: ReportFilters): (string | number)[][] {
  const head = ['Channel', 'Wholesale level', 'Member name', 'Member code', 'Hierarchy level', 'Product', 'Product code', 'Product category', 'Added', 'On hand', 'Consumed', 'End of stock'];
  const rows: (string | number)[][] = [];
  for (const id of scope.stock) {
    const n = node(id);
    if (f.channel && !inChannel(id, f.channel)) continue;
    if (f.level && n.level !== f.level) continue;
    if (f.memberQuery.trim() && !has(n.name, f.memberQuery) && !has(n.code, f.memberQuery)) continue;
    for (const p of PRODUCTS) {
      const h = HOLDINGS[id]?.[p.id];
      if (!h) continue;
      if (f.category && p.category !== f.category) continue;
      if (f.productQuery.trim() && !has(p.name, f.productQuery) && !has(p.code, f.productQuery)) continue;
      if (f.hideZero && h.onHand === 0) continue;
      rows.push([node(n.channelId).name, n.wholesale ?? '', n.name, n.code, n.level ?? '', p.name, p.code, p.category, h.added, h.onHand, h.consumed, h.onHand === 0 ? 'Out of stock' : 'In stock']);
    }
  }
  rows.sort((a, b) => String(a[0]).localeCompare(String(b[0])) || String(a[2]).localeCompare(String(b[2])) || String(a[5]).localeCompare(String(b[5])));
  return [head, ...rows];
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function Recipients({ value, onChange, invalid }: { value: string[]; onChange: (v: string[]) => void; invalid?: boolean }) {
  const [draft, setDraft] = useState('');
  const [err, setErr] = useState('');
  const commit = (raw: string) => {
    const parts = raw.split(/[\s,;]+/).map((s) => s.trim()).filter(Boolean);
    if (!parts.length) return true;
    const bad = parts.filter((p) => !EMAIL.test(p));
    if (bad.length) { setErr(`“${bad[0]}” isn’t a valid email address.`); return false; }
    onChange([...new Set([...value, ...parts.map((p) => p.toLowerCase())])]); setDraft(''); setErr(''); return true;
  };
  return (
    <Field label="Recipients" htmlFor="rep-recipients" error={err || (invalid ? 'Add at least one recipient.' : undefined)} hint="Press Enter or comma after each address.">
      <div className={cx('flex min-h-[38px] flex-wrap items-center gap-1.5 rounded-[4px] border bg-lp-surface px-2 py-1.5 focus-within:border-lp-brand focus-within:ring-2 focus-within:ring-lp-brand-soft', err || invalid ? 'border-lp-bad' : 'border-lp-line')}>
        {value.map((e) => (
          <span key={e} className="inline-flex h-[24px] items-center gap-1 rounded-full bg-lp-brand-tint pl-2.5 pr-1 text-[12px] text-lp-ink">
            {e}
            <button type="button" aria-label={`Remove ${e}`} onClick={() => onChange(value.filter((x) => x !== e))} className="inline-flex size-[18px] items-center justify-center rounded-full text-lp-ink-2 hover:bg-black/10"><X size={11} /></button>
          </span>
        ))}
        <input id="rep-recipients" value={draft} placeholder={value.length ? '' : 'name@company.com'} onChange={(e) => { setDraft(e.target.value); setErr(''); }}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); commit(draft); } else if (e.key === 'Backspace' && !draft && value.length) onChange(value.slice(0, -1)); }}
          onBlur={() => commit(draft)} className="h-[24px] min-w-[160px] flex-1 bg-transparent text-[13px] text-lp-ink outline-none placeholder:text-lp-ink-3" />
      </div>
    </Field>
  );
}

function ScopeSummary({ scope, filters }: { scope: Scope; filters: ReportFilters }) {
  return (
    <div className="rounded-[6px] border border-lp-line bg-lp-surface-2 px-3 py-2.5 text-[12.5px]">
      <p className="text-lp-ink"><span className="text-lp-ink-2">Viewing:</span> <b className="font-semibold">{scope.label}</b></p>
      <p className="mt-1 text-lp-ink-2">{describeFilters(filters).join(' · ')}</p>
      <p className="mt-1 text-lp-ink-2">Format: Excel (.xlsx)</p>
    </div>
  );
}

// ---------------------------------------------------------------- schedule
type Freq = 'daily' | 'weekly' | 'monthly';
interface Schedule { enabled: boolean; freq: Freq; weekday: number; monthday: number; time: string; tz: string; recipients: string[]; scope: string; filters: string[] }
const KEY = 'lp.inventory.schedule.v1';
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const TZS = ['Asia/Kuwait', 'Asia/Riyadh', 'Asia/Dubai', 'UTC'];
function loadSchedule(): Schedule | null { try { const s = localStorage.getItem(KEY); return s ? JSON.parse(s) : null; } catch { return null; } }

function nextRun(s: Pick<Schedule, 'freq' | 'weekday' | 'monthday' | 'time' | 'tz'>, now = new Date()): string {
  const [hh, mm] = s.time.split(':').map(Number);
  // Wall-clock now in the chosen zone.
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: s.tz, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23', weekday: 'short' }).formatToParts(now).map((p) => [p.type, p.value]));
  const local = new Date(Number(parts.year), Number(parts.month) - 1, Number(parts.day), Number(parts.hour), Number(parts.minute));
  const c = new Date(local); c.setHours(hh, mm, 0, 0);
  if (s.freq === 'daily') { if (c <= local) c.setDate(c.getDate() + 1); }
  else if (s.freq === 'weekly') { const d = (s.weekday - c.getDay() + 7) % 7; c.setDate(c.getDate() + d); if (c <= local) c.setDate(c.getDate() + 7); }
  else { c.setDate(Math.min(s.monthday, 28)); if (c <= local) { c.setMonth(c.getMonth() + 1); c.setDate(Math.min(s.monthday, 28)); } }
  return `${c.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}, ${s.time} (${s.tz})`;
}

function ScheduleModal({ open, onOpenChange, scope, filters }: { open: boolean; onOpenChange: (v: boolean) => void; scope: Scope; filters: ReportFilters }) {
  const saved = useMemo(() => (open ? loadSchedule() : null), [open]);
  const [s, setS] = useState<Schedule>(() => saved ?? { enabled: true, freq: 'weekly', weekday: 0, monthday: 1, time: '08:00', tz: 'Asia/Kuwait', recipients: [], scope: '', filters: [] });
  const [tried, setTried] = useState(false);
  useEffect(() => { if (open) { setS(saved ?? { enabled: true, freq: 'weekly', weekday: 0, monthday: 1, time: '08:00', tz: 'Asia/Kuwait', recipients: [], scope: '', filters: [] }); setTried(false); } }, [open, saved]);
  const set = <K extends keyof Schedule>(k: K, v: Schedule[K]) => setS((x) => ({ ...x, [k]: v }));
  const willSaveFilters = describeFilters(filters);

  function save() {
    if (s.enabled && !s.recipients.length) { setTried(true); return; }
    const next = { ...s, scope: scope.label, filters: willSaveFilters };
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* storage blocked: keep in memory only */ }
    onOpenChange(false);
    toast.success(s.enabled ? 'Schedule saved' : 'Scheduled report turned off', { description: s.enabled ? `Next report: ${nextRun(s)}. Delivery is simulated in this prototype.` : 'No more reports will be sent.' });
  }
  function disable() {
    try { localStorage.removeItem(KEY); } catch { /* ignore */ }
    onOpenChange(false);
    toast.success('Scheduled report turned off', { description: 'The saved schedule was removed.' });
  }

  return (
    <Modal open={open} onOpenChange={onOpenChange} width={560} title="Scheduled report settings"
      description="Each run uses the saved scope and filters, with the latest stock at the time it runs."
      footer={<>
        {saved && <Button variant="danger" className="mr-auto" onClick={disable}>Delete schedule</Button>}
        <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
        <Button variant="primary" onClick={save}>Save settings</Button>
      </>}>
      <div className="flex flex-col gap-4">
        <Toggle checked={s.enabled} onChange={(v) => set('enabled', v)} label="Send this report automatically" hint={s.enabled ? 'On' : 'Off. Saving keeps the settings but sends nothing.'} />
        <div className={cx('grid gap-4 sm:grid-cols-2', !s.enabled && 'pointer-events-none opacity-50')}>
          <Field label="Frequency" htmlFor="sch-freq">
            <Select id="sch-freq" value={s.freq} onChange={(e) => set('freq', e.target.value as Freq)}>
              <option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option>
            </Select>
          </Field>
          {s.freq === 'weekly' && (
            <Field label="Day" htmlFor="sch-day"><Select id="sch-day" value={s.weekday} onChange={(e) => set('weekday', Number(e.target.value))}>{WEEKDAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}</Select></Field>
          )}
          {s.freq === 'monthly' && (
            <Field label="Day of month" htmlFor="sch-mday" hint="Days 29–31 run on the 28th."><Select id="sch-mday" value={s.monthday} onChange={(e) => set('monthday', Number(e.target.value))}>{Array.from({ length: 28 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</Select></Field>
          )}
          <Field label="Delivery time" htmlFor="sch-time"><input id="sch-time" type="time" value={s.time} onChange={(e) => set('time', e.target.value || '08:00')} className="h-[36px] w-full rounded-[4px] border border-lp-line bg-lp-surface px-3 text-[13px] text-lp-ink focus:border-lp-brand focus:outline-none focus:ring-2 focus:ring-lp-brand-soft" /></Field>
          <Field label="Time zone" htmlFor="sch-tz"><Select id="sch-tz" value={s.tz} onChange={(e) => set('tz', e.target.value)}>{TZS.map((z) => <option key={z}>{z}</option>)}</Select></Field>
          <div className="sm:col-span-2"><Recipients value={s.recipients} onChange={(v) => set('recipients', v)} invalid={tried && s.enabled && !s.recipients.length} /></div>
        </div>
        <div>
          <p className="mb-1.5 text-[12px] font-medium text-lp-ink">Saved scope and filters</p>
          <ScopeSummary scope={scope} filters={filters} />
          {saved && (saved.scope !== scope.label || saved.filters.join() !== willSaveFilters.join()) && (
            <p className="mt-1.5 text-[11.5px] text-lp-ink-2">Currently saved: {saved.scope} · {saved.filters.join(' · ')}. Saving replaces it with the above.</p>
          )}
        </div>
        {s.enabled && <Note tone="info" icon={<CalendarClock size={14} />} title={`Next report: ${nextRun(s)}`}>Scheduling and email delivery are simulated in this prototype; no email is sent.</Note>}
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------- email
function EmailModal({ open, onOpenChange, scope, filters, rows }: { open: boolean; onOpenChange: (v: boolean) => void; scope: Scope; filters: ReportFilters; rows: number }) {
  const [to, setTo] = useState<string[]>([]);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setTried(false); setBusy(false); } }, [open]);
  function send() {
    if (!to.length) { setTried(true); return; }
    setBusy(true);
    setTimeout(() => {
      setBusy(false); onOpenChange(false);
      toast.success('Report queued (simulated)', { description: `${rows.toLocaleString()} records for ${to.length} recipient${to.length > 1 ? 's' : ''}. No email is sent in this prototype.` });
      setTo([]);
    }, 700);
  }
  return (
    <Modal open={open} onOpenChange={onOpenChange} width={520} title="Send report by email"
      description="The report uses your current viewing scope and filters."
      footer={<><Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button><Button variant="primary" loading={busy} icon={<Mail size={14} />} onClick={send}>Send report</Button></>}>
      <div className="flex flex-col gap-4">
        <Recipients value={to} onChange={setTo} invalid={tried && !to.length} />
        <div>
          <p className="mb-1.5 text-[12px] font-medium text-lp-ink">What’s included</p>
          <ScopeSummary scope={scope} filters={filters} />
          <p className="mt-1.5 text-[11.5px] text-lp-ink-2">{rows.toLocaleString()} records match.</p>
        </div>
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------- menu
export function ReportMenu({ scope, filters }: { scope: Scope; filters: ReportFilters }) {
  const [emailOpen, setEmailOpen] = useState(false);
  const [schedOpen, setSchedOpen] = useState(false);
  const applied = countApplied(filters);
  const rows = useMemo(() => reportRows(scope, filters), [scope, filters]);
  const records = rows.length - 1;

  function download() {
    if (!records) { toast.error('Nothing to export', { description: 'No records match the current scope and filters.' }); return; }
    const stamp = new Date().toISOString().slice(0, 10);
    saveBlob(buildXlsx('Stock', rows), `stock-at-a-glance_${stamp}.xlsx`);
    toast.success('Excel report downloaded', { description: `${records.toLocaleString()} records · ${scope.label}` });
  }

  const item = 'flex cursor-pointer items-center gap-2.5 rounded-[4px] px-2.5 py-2 text-[12.5px] text-lp-ink outline-none data-[highlighted]:bg-lp-surface-3';
  return (
    <>
      <Menu.Root>
        <Menu.Trigger asChild>
          <button className="flex h-[36px] items-center gap-2 rounded-[6px] bg-lp-brand-soft px-3 text-[13px] font-medium text-lp-brand transition-colors hover:bg-[color-mix(in_srgb,var(--lp-brand)_22%,var(--lp-surface))] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lp-brand data-[state=open]:bg-[color-mix(in_srgb,var(--lp-brand)_22%,var(--lp-surface))]">
            <FileDown size={15} /> Report <ChevronDown size={14} />
          </button>
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Content align="end" sideOffset={4} className="lp-scope z-[70] min-w-[240px] rounded-[6px] border border-lp-line bg-lp-surface p-1 text-lp-ink shadow-[var(--lp-shadow-pop)] lp-pop">
            <p className="px-2.5 pb-1.5 pt-1 text-[11.5px] text-lp-ink-2">Uses the current filters · {applied} applied</p>
            <Menu.Item className={item} onSelect={download}><FileSpreadsheet size={14} className="text-lp-ink-3" />Download Excel (.xlsx)</Menu.Item>
            <Menu.Item className={item} onSelect={() => setEmailOpen(true)}><Mail size={14} className="text-lp-ink-3" />Send by email…</Menu.Item>
            <Menu.Separator className="my-1 h-px bg-lp-line" />
            <Menu.Item className={item} onSelect={() => setSchedOpen(true)}><CalendarClock size={14} className="text-lp-ink-3" />Scheduled report settings</Menu.Item>
          </Menu.Content>
        </Menu.Portal>
      </Menu.Root>
      <EmailModal open={emailOpen} onOpenChange={setEmailOpen} scope={scope} filters={filters} rows={records} />
      <ScheduleModal open={schedOpen} onOpenChange={setSchedOpen} scope={scope} filters={filters} />
    </>
  );
}
