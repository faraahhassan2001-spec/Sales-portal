// Announcement composer: step rail · form · live preview + impact.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  ArrowLeft, Settings2, Type, Palette, MousePointerClick, Users, CalendarClock, SlidersHorizontal, Send, ClipboardCheck,
  CircleCheck, CircleAlert, TriangleAlert, ChevronRight, ChevronLeft, Smartphone, Eye, Bookmark, FlaskConical, ShieldAlert, Info,
} from 'lucide-react';
import type { Announcement, AnnType, Lang } from './types';
import {
  validate, resolveAudience, recipientsOf, interruption, approvalReasons, highImpact, effectiveStatus, windowOf, fmt, fmtTime,
  pickLang, resolveText, audienceSummary, blocking, maintenanceWindow, StepId, Issue,
} from './engine';
import {
  TYPE_META, FORMAT_META, STYLE_META, PRIORITY_META, ACTION_META, linkLabel, placementLabel, DISMISS_META, FREQUENCY_META,
  ENDS_META, STATUS_META, CHANNEL_META, CATEGORY_LABEL, AFTER_DISMISS_META,
} from './catalog';
import { useNotif, actions, currentRole } from './store';
import { newAnnouncement } from './seed';
import { SAMPLE_USERS } from './directory';
import { PhonePreview, moments, visibilityAt, Surface, usePreviewClock } from './phone-preview';
import {
  SetupStep, ContentStep, LookStep, ActionsStep, TimingStep, BehaviorStep, DeliveryStep,
} from './composer-steps';
import { AudienceEditor, RecipientsModal } from './audience';
import { Button, Badge, Segmented, Select, Modal, Note, Input, Field, Textarea, cx, Kv, Meter, Tip, AnnIcon, SimTag, Card, SubSection, SectionStrip } from './ui';

type Step = StepId | 'review';
const STEPS: { id: Step; label: string; icon: React.ReactNode }[] = [
  { id: 'setup', label: 'Type & content', icon: <Settings2 size={15} /> },
  { id: 'audience', label: 'Audience', icon: <Users size={15} /> },
  { id: 'review', label: 'Review & publish', icon: <ClipboardCheck size={15} /> },
];
// Type, Schedule, Content, Look, Button and Interaction are sections of one merged first step.
const MERGED: Step[] = ['setup', 'timing', 'content', 'look', 'actions', 'behavior', 'delivery'];
const stepOf = (s: Step): Step => (MERGED.includes(s) ? 'setup' : s);

interface Props {
  initial: Announcement;
  isNew: boolean;
  onClose: () => void;
  onOpenDetail: (id: string) => void;
  onGoTrigger: (id: string) => void;
}

export function Composer({ initial, isNew, onClose, onOpenDetail, onGoTrigger }: Props) {
  const s = useNotif();
  const role = currentRole(s);
  const [a, setA] = useState<Announcement>(initial);
  const original = useRef<Announcement>(structuredClone(initial));
  const [step, setStep] = useState<Step>('setup');
  const [visited, setVisited] = useState<Set<Step>>(new Set(['setup']));
  // A step shows its status only after the admin finishes it with Next.
  const [completed, setCompleted] = useState<Set<Step>>(new Set());
  const isLive = !['draft', 'in_review'].includes(initial.status);
  const locked = isLive;
  const dirty = JSON.stringify(a) !== JSON.stringify(original.current);
  const [savedAt, setSavedAt] = useState<number | null>(isNew ? null : Date.parse(initial.updatedAt));

  // preview state
  const [lang, setLang] = useState<Lang>('en');
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'));
  const [surface, setSurface] = useState<Surface>('inapp');
  const [userId, setUserId] = useState(SAMPLE_USERS[0].id);
  const [placement, setPlacement] = useState(a.behavior.placements[0] ?? 'home_top');
  const [previewOpen, setPreviewOpen] = useState(false);

  // modals
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [impactOpen, setImpactOpen] = useState(false);
  const [tplOpen, setTplOpen] = useState(false);
  const [tplName, setTplName] = useState('');
  const [tplDesc, setTplDesc] = useState('');
  const [typeSwitch, setTypeSwitch] = useState<AnnType | null>(null);
  const [testOpen, setTestOpen] = useState(false);
  const [recipientsOpen, setRecipientsOpen] = useState(false);

  // Until the admin edits something, switching type on a new draft needs no confirmation.
  const userEdited = useRef(!isNew);
  const set = (fn: (x: Announcement) => Announcement) => { userEdited.current = true; setA((x) => fn(x)); };

  // Draft autosave (silent). Live announcements need an explicit save with impact review.
  useEffect(() => {
    if (isLive || !dirty) return;
    const t = setTimeout(() => { actions.autosaveDraft({ ...a, status: a.status === 'in_review' ? 'in_review' : 'draft' }); original.current = structuredClone(a); setSavedAt(Date.now()); }, 900);
    return () => clearTimeout(t);
  }, [a, isLive, dirty]);

  useEffect(() => { if (!a.behavior.placements.includes(placement) && a.behavior.placements[0]) setPlacement(a.behavior.placements[0]); }, [a.behavior.placements, placement]);

  const audRes = useMemo(() => resolveAudience(a.audience, role), [a.audience, role]);
  const inWindow = useMemo(() => (a.type === 'password_expiry' ? recipientsOf(a, role).users.length : audRes.users.length), [a, role, audRes]);
  const issues = useMemo(() => validate(a, { role, recipients: audRes.users.length }), [a, role, audRes]);
  const errors = blocking(issues);
  const byStep = useMemo(() => {
    const m: Record<string, { e: number; w: number }> = {};
    for (const i of issues) { const k = stepOf(i.step); m[k] ??= { e: 0, w: 0 }; if (i.severity === 'error') m[k].e++; else if (i.severity === 'warning') m[k].w++; }
    return m;
  }, [issues]);
  const intr = interruption(a);
  const approvals = approvalReasons(a, s.settings);
  const needsApproval = approvals.length > 0 && !role.can.approve;
  const impact = highImpact(a);
  const overlaps = useMemo(() => {
    const w = windowOf(a);
    const mine = new Set(audRes.users.map((u) => u.id));
    return s.announcements
      .filter((o) => o.id !== a.id && ['active', 'scheduled'].includes(effectiveStatus(o)) && o.behavior.placements.some((p) => a.behavior.placements.includes(p)))
      .filter((o) => { const ow = windowOf(o); const aS = w.start ?? Date.now(), aE = w.end ?? Infinity, oS = ow.start ?? 0, oE = ow.end ?? Infinity; return aS < oE && oS < aE; })
      .map((o) => ({ a: o, shared: resolveAudience(o.audience, role).users.filter((u) => mine.has(u.id)).length }))
      .filter((o) => o.shared > 0)
      .sort((x, y) => PRIORITY_META[y.a.priority].rank - PRIORITY_META[x.a.priority].rank)
      .slice(0, 5);
  }, [a, audRes, role, s.announcements]);

  const user = SAMPLE_USERS.find((u) => u.id === userId) ?? SAMPLE_USERS[0];
  const realNow = usePreviewClock(null);
  // Always preview a moment when the announcement is actually on screen:
  // now if it's visible, otherwise the first moment in its lifecycle where it is.
  const mlist = moments(a, user, realNow);
  const ws = windowOf(a).start;
  const base = [realNow, ...mlist.map((m) => m.at), ...(ws !== null ? [ws + 60000] : [])];
  // Also try the same moments on the following days, so a schedule limited to certain weekdays still previews.
  const candidates = [...base, ...[1, 2, 3, 4, 5, 6].flatMap((d) => base.map((t) => t + d * 86400000))];
  const at = candidates.find((t) => visibilityAt(a, user, t).visible) ?? realNow;
  const vis = visibilityAt(a, user, at);
  const sampleInAudience = audRes.users.some((u) => u.id === user.id);

  // placeholder insertion
  const refs = useRef<Record<string, HTMLInputElement | HTMLTextAreaElement | null>>({});
  const lastKey = useRef<string>('title.en');
  const stepRefs = {
    refFor: (key: string) => (el: HTMLInputElement | HTMLTextAreaElement | null) => { refs.current[key] = el; },
    onFocusKey: (key: string) => { lastKey.current = key; },
  };
  function insert(token: string) {
    const key = lastKey.current; const [field, l] = key.split('.') as [string, Lang];
    const el = refs.current[key];
    const get = (): string => field === 'title' ? a.title[l] : field === 'message' ? a.message[l] : field === 'details' ? a.details[l] : a.policy.body[l];
    const v = get(); const st = el?.selectionStart ?? v.length; const en = el?.selectionEnd ?? v.length;
    const nv = v.slice(0, st) + token + v.slice(en);
    set((x) => field === 'title' ? { ...x, title: { ...x.title, [l]: nv } } : field === 'message' ? { ...x, message: { ...x.message, [l]: nv } } : field === 'details' ? { ...x, details: { ...x.details, [l]: nv } } : { ...x, policy: { ...x.policy, body: { ...x.policy.body, [l]: nv } } });
    requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(st + token.length, st + token.length); });
  }

  function go(target: Step) {
    const next = stepOf(target);
    setStep(next); setVisited((v) => new Set(v).add(next));
    // Content, Look and Button live inside the merged first step: scroll to their section.
    // Wait for the step to render before scrolling to its section.
    if (target !== next) window.setTimeout(() => document.getElementById(`sec-${target}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
    else document.getElementById('composer-form')?.scrollTo({ top: 0, behavior: 'smooth' });
  }
  const idx = Math.max(0, STEPS.findIndex((x) => x.id === stepOf(step)));

  function applyType(t: AnnType) {
    const fresh = newAnnouncement(t);
    // Keep identity, lifecycle and history; the new type brings its own content and behavior.
    setA({
      ...fresh, id: a.id, createdAt: a.createdAt, createdBy: a.createdBy, ownerScope: a.ownerScope, seed: a.seed,
      status: a.status, publishedAt: a.publishedAt, pausedAt: a.pausedAt, cancelledAt: a.cancelledAt, approval: a.approval,
      audience: t === 'password_expiry' || t === 'policy' ? fresh.audience : a.audience,
    });
    setTypeSwitch(null);
  }
  function applyTemplate(id: string) {
    const t = s.templates.find((x) => x.id === id); if (!t) return;
    const fresh = t.annType && t.annType !== a.type ? newAnnouncement(t.annType) : null;
    const base = fresh ? { ...fresh, id: a.id } : a;
    setA({ ...base, templateId: t.id, ...(t.preset ?? {}), behavior: { ...base.behavior, ...(t.preset?.behavior ?? {}) }, channels: { ...base.channels, forceSend: t.forceSend } });
    toast.success(`Applied “${t.name}”`);
  }

  function firstErrorStep(list: Issue[]) { const e = list.find((i) => i.severity === 'error'); return e?.step; }
  function requestPublish() {
    if (errors.length) { const st = firstErrorStep(issues)!; go(st); toast.error(`${errors.length} thing${errors.length > 1 ? 's' : ''} to fix before publishing`); return; }
    if (impact.length || a.priority === 'critical') { setConfirmText(''); setConfirmOpen(true); return; }
    doPublish();
  }
  function doPublish() {
    const out = actions.publish(a, { asReview: needsApproval, recipients: audRes.users.length });
    setConfirmOpen(false);
    original.current = structuredClone(out);
    const n = audRes.users.length.toLocaleString();
    const name = a.name || 'Your announcement';
    if (needsApproval) toast.success('Submitted for approval', { description: `“${name}” goes live once it’s approved (${approvals.join(', ')}).` });
    else if (out.status === 'scheduled') toast.success('Announcement scheduled', { description: `“${name}” will go out to ${n} recipients starting ${windowParts(out).date.split('→')[0].trim()}.` });
    else toast.success('Announcement published', { description: `“${name}” is now live for ${n} recipients.` });
    onOpenDetail(out.id);
  }

  const changes = useMemo(() => {
    const o = original.current; const c: string[] = [];
    if (o.type !== a.type) c.push(`Type (${TYPE_META[o.type].label} → ${TYPE_META[a.type].label})`);
    if (JSON.stringify(o.title) !== JSON.stringify(a.title) || JSON.stringify(o.message) !== JSON.stringify(a.message)) c.push('Content');
    if (JSON.stringify(o.appearance) !== JSON.stringify(a.appearance)) c.push('Look');
    if (JSON.stringify(o.primaryAction) !== JSON.stringify(a.primaryAction)) c.push('Button');
    if (JSON.stringify(o.audience) !== JSON.stringify(a.audience)) c.push('Audience');
    if (JSON.stringify(o.schedule) !== JSON.stringify(a.schedule) || JSON.stringify(o.maintenance) !== JSON.stringify(a.maintenance)) c.push('Schedule');
    if (JSON.stringify(o.behavior) !== JSON.stringify(a.behavior) || o.priority !== a.priority) c.push('Behavior');
    if (JSON.stringify(o.channels) !== JSON.stringify(a.channels)) c.push('Channels');
    if (JSON.stringify(o.policy.body) !== JSON.stringify(a.policy.body)) c.push('Policy text');
    return c;
  }, [a]);
  const policyBump = a.type === 'policy' && a.policy.reackOnChange && changes.includes('Policy text');
  function saveLive() {
    if (errors.length) { go(firstErrorStep(issues)!); toast.error('Fix the highlighted issues before saving'); return; }
    const next = policyBump ? { ...a, policy: { ...a.policy, version: a.policy.version + 1 } } : a;
    const saved = actions.saveAnnouncement(next, policyBump ? 'Policy version changed' : 'Edited while live', `${changes.join(', ')}${policyBump ? ` · v${a.policy.version} → v${a.policy.version + 1}` : ''}`);
    original.current = structuredClone(saved); setA(saved); setImpactOpen(false); setSavedAt(Date.now());
    toast.success('Changes saved', { description: 'Users see them the next time they open the app.' });
  }

  const statusLabel = STATUS_META[effectiveStatus(a)].label;
  const publishLabel = needsApproval ? 'Submit for approval' : a.type !== 'password_expiry' && (a.schedule.mode === 'scheduled' || a.type === 'maintenance') ? 'Schedule' : a.type === 'password_expiry' ? 'Activate' : 'Publish';

  const previewColumn = (
    <div className="flex flex-col gap-3">
      <Segmented size="sm" value={surface} onChange={setSurface} ariaLabel="Surface" options={[{ value: 'inapp', label: 'In-app' }, { value: 'push', label: 'Push' }, { value: 'inbox', label: 'Inbox' }, { value: 'sms', label: 'SMS' }, { value: 'email', label: 'Email' }]} />
      <div className="flex flex-wrap items-center gap-2">
        <Segmented size="sm" value={lang} onChange={setLang} ariaLabel="Language" options={[{ value: 'en', label: 'EN' }, { value: 'ar', label: 'AR' }]} />
        <Segmented size="sm" value={dark ? 'dark' : 'light'} onChange={(v) => setDark(v === 'dark')} ariaLabel="Theme" options={[{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]} />
      </div>
      <div className="flex justify-center py-1"><PhonePreview a={a} user={user} lang={lang} dark={dark} at={at} surface={surface} placement={placement} /></div>
      <p className={cx('flex items-start gap-1.5 text-[11.5px] leading-snug', vis.visible ? 'text-lp-ok' : 'text-lp-ink-3')}>
        {vis.visible ? <Eye size={13} className="mt-[1px] shrink-0" /> : <Info size={13} className="mt-[1px] shrink-0" />}{fmt(at, a.schedule.timezone)} · {vis.reason}
      </p>
      {lang === 'ar' && <Note tone="violet">Arabic is translated automatically from your English text (simulated in this build).</Note>}
      {!sampleInAudience && <Note tone="mute">{user.firstName} isn’t in this audience. Shown for preview only.</Note>}
      <p className="text-[11px] text-lp-ink-3">Tap the phone: dismiss, open details, follow the button or acknowledge.</p>
    </div>
  );

  const impactPanel = (
    <div className="rounded-[6px] border border-lp-line bg-lp-surface p-4">
      <p className="text-[12.5px] font-semibold text-lp-ink">Impact</p>
      <div className="mt-2 flex items-end justify-between">
        <div>
          <p className="text-[26px] font-semibold leading-none text-lp-brand tabular-nums">{(a.type === 'password_expiry' ? inWindow : audRes.users.length).toLocaleString()}</p>
          <p className="mt-1 text-[11.5px] text-lp-ink-3">{a.type === 'password_expiry' ? 'inside their reminder window today' : `recipients · ${audienceSummary(a.audience)}`}</p>
        </div>
        <button onClick={() => setRecipientsOpen(true)} className="text-[11.5px] font-medium text-lp-brand hover:underline">Review</button>
      </div>
      <div className="mt-4">
        <div className="flex items-center justify-between text-[12px]"><span className="text-lp-ink-2">Interruption</span><span className="font-semibold text-lp-ink">{intr.label}</span></div>
        <div className="mt-1.5 flex gap-1" aria-label={`Interruption level ${intr.level} of 4`}>{[1, 2, 3, 4].map((i) => <span key={i} className={cx('h-[6px] flex-1 rounded-full', i <= intr.level ? (intr.level >= 3 ? 'bg-lp-warn' : 'bg-lp-brand') : 'bg-lp-surface-3')} />)}</div>
        <p className="mt-1.5 text-[11px] leading-snug text-lp-ink-3">{intr.hint}</p>
      </div>
      <div className="mt-3">
        <Kv k="Severity"><Badge tone={PRIORITY_META[a.priority].tone}>{PRIORITY_META[a.priority].label}</Badge></Kv>
        <Kv k="Channels">{[a.channels.banner && 'Banner', a.channels.push.enabled && 'Push', a.channels.inbox.enabled && 'Inbox', a.channels.sms.enabled && 'SMS', a.channels.email.enabled && 'Email'].filter(Boolean).join(' · ') || '—'}</Kv>
        <Kv k="Window">{windowText(a)}</Kv>
        <Kv k="Approval">{s.settings.approvalEnabled ? (approvals.length ? (role.can.approve ? 'Not needed (you approve)' : 'Required') : 'Not needed') : 'Workflow off'}</Kv>
      </div>
      <button onClick={() => go('review')} className={cx('mt-3 flex w-full items-center gap-2 rounded-[5px] px-3 py-2 text-left text-[12px]', errors.length ? 'bg-lp-bad-soft text-lp-bad' : 'bg-lp-ok-soft text-lp-ok')}>
        {errors.length ? <CircleAlert size={14} /> : <CircleCheck size={14} />}
        <span className="flex-1">{errors.length ? `${errors.length} to fix before publishing` : 'Ready to publish'}{issues.filter((i) => i.severity === 'warning').length ? ` · ${issues.filter((i) => i.severity === 'warning').length} warnings` : ''}</span>
        <ChevronRight size={14} />
      </button>
    </div>
  );

  return (
    <div className="lp-scope flex h-full min-h-0 flex-col bg-lp-canvas text-lp-ink">
      {/* toolbar */}
      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[212px_minmax(0,1fr)] xl:grid-cols-[212px_minmax(0,1fr)_356px]">
        {/* rail */}
        <nav aria-label="Steps" className="lp-scroll flex gap-1 overflow-x-auto border-b border-lp-line bg-lp-surface px-2 py-2 lg:flex-col lg:overflow-y-auto lg:border-b-0 lg:border-r lg:px-2.5 lg:py-4">
          {STEPS.map((st) => {
            const st8 = byStep[st.id as string];
            const reviewErr = false;
            const state = !completed.has(st.id) ? 'todo' : st8?.e ? 'error' : st8?.w ? 'warn' : 'ok';
            const hide = st.id === 'timing' && false;
            if (hide) return null;
            return (
              <button key={st.id} onClick={() => go(st.id)} aria-current={step === st.id ? 'step' : undefined}
                className={cx('flex h-[38px] shrink-0 items-center gap-2.5 rounded-[5px] px-2.5 text-left text-[12.5px] transition-colors',
                  step === st.id ? 'bg-lp-brand-soft font-semibold text-lp-ink' : 'text-lp-ink-2 hover:bg-lp-surface-3 hover:text-lp-ink')}>
                <span className={step === st.id ? 'text-lp-brand' : 'text-lp-ink-3'}>{st.icon}</span>
                <span className="flex-1 whitespace-nowrap">{st.label}</span>
                {st.id !== 'review' && state === 'error' && <span className="inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-lp-bad px-1 text-[10px] font-bold text-white">{st8!.e}</span>}
                {st.id !== 'review' && state === 'warn' && <TriangleAlert size={13} className="text-lp-warn" />}
                {st.id !== 'review' && state === 'ok' && <CircleCheck size={13} className="text-lp-ok" />}
                {reviewErr && <CircleAlert size={13} className="text-lp-bad" />}
              </button>
            );
          })}
        </nav>

        {/* form */}
        <div id="composer-form" className="lp-scroll min-h-0 overflow-y-auto">
          <div className="mx-auto max-w-[860px] px-5 py-6 lg:px-8">
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <h2 className="text-[18px] font-semibold text-lp-ink">{STEPS[idx].label}</h2>
                <p className="mt-0.5 text-[12.5px] text-lp-ink-3">{STEP_HINT[step]}</p>
              </div>
            </div>

            {issues.filter((i) => stepOf(i.step) === step && i.severity !== 'info').length > 0 && step !== 'review' && (
              <div className="mb-5 flex flex-col gap-1.5">
                {issues.filter((i) => stepOf(i.step) === step && i.severity !== 'info').map((i) => (
                  <Note key={i.id} tone={i.severity === 'error' ? 'bad' : 'warn'} icon={i.severity === 'error' ? <CircleAlert size={14} /> : <TriangleAlert size={14} />}>{i.prerequisite && <b>Backend prerequisite · </b>}{i.message}</Note>
                ))}
              </div>
            )}

            {step === 'setup' && (
              <Card className="flex flex-col gap-8">
                <SubSection id="sec-setup" title="Type & setup">
                  <SetupStep a={a} set={set} locked={false} onGoTrigger={onGoTrigger} onTypeChange={(t) => applyType(t)} />
                </SubSection>
                {/* Maintenance timing lives entirely in its Maintenance window section. */}
                {a.type !== 'maintenance' && (
                  <SubSection id="sec-timing" title="Schedule"
                    description={a.type === 'password_expiry' ? 'Runs automatically for each user before their password expires.' : 'The dates it runs, the hours it shows each day, and on which days.'}>
                    <TimingStep a={a} set={set} locked={locked} overlaps={overlaps} />
                  </SubSection>
                )}
                <SubSection id="sec-content" title="Content" description="What users read. Write in English; Arabic is translated automatically.">
                  <ContentStep a={a} set={set} locked={locked} refs={stepRefs} insert={insert} />
                </SubSection>
                <SubSection id="sec-look" title="Look" description="Style and icon of the pinned card. Presets keep it readable in light and dark mode.">
                  <LookStep a={a} set={set} locked={locked} />
                </SubSection>
                <SubSection id="sec-actions" title="Button" description="What opens when users tap the card’s button: details in a bottom sheet, details on a new page, or a direct link.">
                  <ActionsStep a={a} set={set} locked={locked} goContent={() => go('content')} />
                </SubSection>
                <SubSection id="sec-behavior" title="Interaction & display">
                  <BehaviorStep a={a} set={set} locked={locked} />
                </SubSection>
              </Card>
            )}
            {step === 'audience' && <Card><SubSection title="Recipients"><AudienceEditor audience={a.audience} onChange={(aud) => set((x) => ({ ...x, audience: aud }))} role={role} type={a.type} result={audRes} /></SubSection></Card>}
            {step === 'delivery' && <Card><SubSection title="Delivery channels"><DeliveryStep a={a} set={set} locked={locked} /></SubSection></Card>}
            {step === 'review' && <ReviewStep a={a} issues={issues} go={go} recipients={audRes.users.length} inWindow={inWindow} approvals={approvals} needsApproval={needsApproval} canApprove={role.can.approve} approvalOn={s.settings.approvalEnabled} onRecipients={() => setRecipientsOpen(true)} />}

            <div className="mt-8 flex items-center justify-between border-t border-lp-line pt-4">
              {/* On the first step, Back leaves the composer (there is no top bar). */}
              <Button variant="ghost" icon={<ChevronLeft size={15} />} onClick={() => (idx === 0 ? onClose() : go(STEPS[idx - 1].id))}>Back</Button>
              {step !== 'review'
                ? <Button variant="secondary" onClick={() => { setCompleted((c) => new Set(c).add(step)); go(STEPS[idx + 1].id); }}>Next<ChevronRight size={15} /></Button>
                : isLive
                  ? <Button variant="primary" disabled={!dirty} onClick={() => setImpactOpen(true)}>Save changes</Button>
                  : <Button variant="primary" disabled={!role.can.publish} onClick={requestPublish}>{publishLabel}</Button>}
            </div>
            <div className="mt-6 xl:hidden">{impactPanel}</div>
          </div>
        </div>

        {/* preview */}
        <aside aria-label="Live preview" className="lp-scroll hidden min-h-0 overflow-y-auto border-l border-lp-line bg-lp-surface-2 px-4 py-4 xl:block">
          {previewColumn}
          <div className="mt-4">{impactPanel}</div>
        </aside>
      </div>

      <Modal open={previewOpen} onOpenChange={setPreviewOpen} title="Live preview" width={400}>{previewColumn}</Modal>
      <RecipientsModal open={recipientsOpen} onOpenChange={setRecipientsOpen} users={audRes.users} title="Recipients" />

      <Modal open={!!typeSwitch} onOpenChange={(v) => !v && setTypeSwitch(null)} title={`Switch to ${typeSwitch ? TYPE_META[typeSwitch].label : ''}?`}
        description={isLive
          ? 'This announcement is already published. Switching type replaces its content, behavior and tracking with the new type’s. Nothing changes for users until you click Save changes; pushes already sent can’t be recalled.'
          : 'Switching type loads that type’s business logic, content and behavior. Your current content for this announcement will be replaced.'}
        footer={<><Button variant="ghost" onClick={() => setTypeSwitch(null)}>Keep {TYPE_META[a.type].label}</Button><Button variant="primary" onClick={() => typeSwitch && applyType(typeSwitch)}>Switch type</Button></>}>
        {typeSwitch && <ul className="list-disc space-y-1 ps-5 text-[12.5px] text-lp-ink-2">{TYPE_META[typeSwitch].logic.map((l) => <li key={l}>{l}</li>)}</ul>}
      </Modal>

      <Modal open={confirmOpen} onOpenChange={setConfirmOpen} title={needsApproval ? 'Submit for approval?' : `${publishLabel} to ${audRes.users.length.toLocaleString()} people?`}
        description={`This announcement reaches ${impact.join(', ') || 'a large audience'}${a.priority === 'critical' ? ' and shows above everything else' : ''}.`}
        footer={<><Button variant="ghost" onClick={() => setConfirmOpen(false)}>Cancel</Button><Button variant="primary" disabled={confirmText.trim() !== String(audRes.users.length)} onClick={doPublish}>{publishLabel}</Button></>}>
        <div className="flex flex-col gap-3">
          <div className="rounded-[5px] border border-lp-line">
            <Kv k="Recipients">{audRes.users.length.toLocaleString()} · {audienceSummary(a.audience)}</Kv>
            <Kv k="Severity">{PRIORITY_META[a.priority].label}</Kv>
            <Kv k="Presentation">{FORMAT_META[a.appearance.format].label} · {DISMISS_META[a.behavior.dismissal].label}</Kv>
            <Kv k="Window">{windowText(a)}</Kv>
            <Kv k="Push">{a.channels.push.enabled ? 'Sent once, cannot be recalled' : 'Off'}</Kv>
          </div>
          {needsApproval && <Note tone="violet" icon={<ShieldAlert size={14} />}>Needs approval: {approvals.join(', ')}. Nothing is delivered until an approver accepts it.</Note>}
          <Field label={<>Type <b className="tabular-nums">{audRes.users.length}</b> to confirm</>}>
            <Input autoFocus inputMode="numeric" value={confirmText} onChange={(e) => setConfirmText(e.target.value)} aria-label="Type the recipient count to confirm" />
          </Field>
        </div>
      </Modal>

      <Modal open={impactOpen} onOpenChange={setImpactOpen} title="Save changes to a live announcement?"
        description="Here is what happens when you save."
        footer={<><Button variant="ghost" onClick={() => setImpactOpen(false)}>Keep editing</Button><Button variant="primary" onClick={saveLive}>Save changes</Button></>}>
        <ul className="flex flex-col gap-2 text-[12.5px] text-lp-ink-2">
          <li><b className="text-lp-ink">Changed:</b> {changes.join(', ') || 'Nothing'}</li>
          <li>Users see the new version the next time they open the app. Banners already on screen update on refresh.</li>
          {a.channels.push.enabled && <li>Push notifications already sent can’t be changed or recalled.</li>}
          {changes.includes('Audience') && <li>People removed from the audience lose the banner at their next app open; people added receive it then.</li>}
          {changes.includes('Schedule') && <li>The new window applies immediately; if it has already ended, the announcement expires.</li>}
          {policyBump && <li className="font-medium text-lp-warn">Policy text changed: this becomes v{a.policy.version + 1} and everyone must acknowledge again.</li>}
          <li>The change is recorded in the activity log under your name.</li>
        </ul>
      </Modal>

      <Modal open={tplOpen} onOpenChange={setTplOpen} title="Save as template" description="Keeps the type, content, look, button and behavior. Audience and dates are not saved."
        footer={<><Button variant="ghost" onClick={() => setTplOpen(false)}>Cancel</Button><Button variant="primary" disabled={!tplName.trim()} onClick={() => { actions.templateFrom(a, tplName.trim(), tplDesc.trim() || `Custom ${TYPE_META[a.type].label.toLowerCase()} template`); setTplOpen(false); toast.success('Template saved'); }}>Save template</Button></>}>
        <div className="flex flex-col gap-3">
          <Field label="Template name"><Input autoFocus value={tplName} onChange={(e) => setTplName(e.target.value)} /></Field>
          <Field label="Description"><Textarea rows={2} value={tplDesc} onChange={(e) => setTplDesc(e.target.value)} /></Field>
        </div>
      </Modal>

      <Modal open={testOpen} onOpenChange={setTestOpen} title="Send a test" description="Delivers this version to one test device only. Nothing is published and it isn’t counted in analytics."
        footer={<><Button variant="ghost" onClick={() => setTestOpen(false)}>Cancel</Button><Button variant="primary" onClick={() => { setTestOpen(false); toast.success(`Test sent to ${user.firstName}’s device`, { description: 'Simulated: no real device is connected in this build.' }); }}>Send test</Button></>}>
        <Field label="Test device"><Select value={userId} onChange={(e) => setUserId(e.target.value)}>{SAMPLE_USERS.map((u) => <option key={u.id} value={u.id}>{u.name} · {u.platform === 'ios' ? 'iOS' : 'Android'} {u.appVersion}</option>)}</Select></Field>
      </Modal>
    </div>
  );
}

const STEP_HINT: Record<Step, string> = {
  setup: 'Pick the type, then write the message, style it and set its button.',
  content: 'What users read. English first; Arabic is optional and falls back to English.',
  look: 'How it appears on the phone. Presets keep it readable in light and dark mode.',
  actions: 'What happens when users tap the button.',
  audience: 'Who receives it. You can only reach people inside your scope.',
  timing: 'When it goes live and how long it stays.',
  behavior: 'How users can interact with it, and where and how often it shows.',
  delivery: 'Where it is delivered besides the in-app surface.',
  review: 'Check everything once. Problems link back to where you fix them.',
};

export function windowText(a: Announcement) {
  const tz = a.schedule.timezone;
  if (a.type === 'maintenance') { const w = maintenanceWindow(a); return w ? `${fmt(w.show, tz)} → ${fmt(w.end, tz)}` : '—'; }
  if (a.type === 'password_expiry') return `Always on · ${a.password.daysBefore} days before each expiry`;
  const w = windowOf(a);
  const start = a.schedule.mode === 'now' ? (a.publishedAt ? fmt(a.publishedAt, tz) : 'On publish') : fmt(w.start, tz);
  return `${start} → ${a.schedule.noEnd ? 'no end' : fmt(w.end, tz)}${a.schedule.recurrence !== 'none' ? ` · repeats ${a.schedule.recurrence}` : ''}`;
}

/** The window split into a date range and a time range, for the list's Date / Time columns. */
export function windowParts(a: Announcement): { date: string; time: string; note?: string } {
  const tz = a.schedule.timezone;
  const d = (ms: number | null | undefined) => fmt(ms, tz, { time: false });
  const t = (ms: number | null | undefined) => (ms == null ? '—' : fmtTime(ms, tz));
  if (a.type === 'password_expiry') return { date: 'Always on', time: '—', note: `${a.password.daysBefore} days before each expiry` };
  if (a.type === 'maintenance') {
    const w = maintenanceWindow(a);
    return w ? { date: `${d(w.show)} → ${d(w.end)}`, time: `${t(w.show)} → ${t(w.end)}` } : { date: '—', time: '—' };
  }
  const w = windowOf(a);
  const now = a.schedule.mode === 'now';
  const startMs = now ? (a.publishedAt ? Date.parse(a.publishedAt) : null) : w.start;
  const startD = startMs == null ? 'On publish' : d(startMs);
  const startT = startMs == null ? '—' : t(startMs);
  const endD = a.schedule.noEnd ? 'No end' : d(w.end);
  const endT = a.schedule.noEnd ? '' : t(w.end);
  return {
    date: `${startD} → ${endD}`,
    time: endT ? `${startT} → ${endT}` : startT,
    note: a.schedule.recurrence !== 'none' ? `Repeats ${a.schedule.recurrence}` : undefined,
  };
}

function ReviewStep({ a, issues, go, recipients, inWindow, approvals, needsApproval, canApprove, approvalOn, onRecipients }: {
  a: Announcement; issues: Issue[]; go: (s: Step) => void; recipients: number; inWindow: number; approvals: string[]; needsApproval: boolean; canApprove: boolean; approvalOn: boolean; onRecipients: () => void;
}) {
  const sample = SAMPLE_USERS[0];
  const R = (t: string) => resolveText(t, { a, user: sample, now: Date.now() });
  const errs = issues.filter((i) => i.severity === 'error');
  const warns = issues.filter((i) => i.severity === 'warning');
  const infos = issues.filter((i) => i.severity === 'info');
  const tz = a.schedule.timezone;
  const mw = a.type === 'maintenance' ? maintenanceWindow(a) : null;
  const sendVia = (['sms', 'email', 'push', 'inbox', 'banner'] as const).filter((k) => k === 'banner' ? a.channels.banner : a.channels[k].enabled).map((k) => CHANNEL_META[k].label).join(', ');
  const dateOf = (v: string) => { const d = (v || '').slice(0, 10); const t = Date.parse(`${d}T00:00:00Z`); return isNaN(t) ? '—' : new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }); };
  const timeOf = (v: string) => (v || '').split('T')[1]?.slice(0, 5) || '—';
  const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const sel = a.schedule.days ?? [0, 1, 2, 3, 4, 5, 6];
  const days = sel.length === 7 ? 'Every day' : sel.length === 0 ? '—' : sel.map((d) => DAY_NAMES[d]).join(', ');
  const k = a.primaryAction.kind;
  const tapMode = k === 'none' ? 'No button' : k === 'acknowledge' ? 'Acknowledge'
    : k === 'details' ? (a.primaryAction.detailsView === 'page' ? `Details on a new page${a.primaryAction.linkType ? ` · ${linkLabel(a.primaryAction.linkType)}` : ''}` : 'Details in a bottom sheet')
    : `Direct link · ${k === 'screen' ? linkLabel(a.primaryAction.linkType) || 'App screen' : ACTION_META[k].label}`;
  const AFTER_DUE: Record<string, string> = { overdue_style: 'Turn the banner red (overdue)', escalate_popup: 'Escalate to a pop-up at launch', keep: 'Keep the same look' };
  const REMINDER: Record<string, string> = { none: 'No reminders', '24h': 'Every 24 hours while pending', '48h': 'Every 48 hours while pending', weekly: 'Weekly while pending' };
  const Section =({ title, step, children }: { title: string; step: Step; children: React.ReactNode }) => (
    <Card>
      <SectionStrip title={title} actions={<button onClick={() => go(step)} className="text-[12px] font-medium text-lp-brand hover:underline">Edit</button>} />
      <div className="mt-2 px-1">{children}</div>
    </Card>
  );
  return (
    <div className="flex flex-col gap-4">
      {errs.length > 0 ? (
        <div className="rounded-[6px] border border-lp-bad/30 bg-lp-bad-soft p-4">
          <p className="text-[13px] font-semibold text-lp-bad">{errs.length} to fix before publishing</p>
          <ul className="mt-2 flex flex-col gap-1.5">
            {errs.map((i) => <li key={i.id}><button onClick={() => go(i.step)} className="flex items-start gap-2 text-left text-[12.5px] text-lp-bad hover:underline"><CircleAlert size={14} className="mt-[1px] shrink-0" />{i.message}</button></li>)}
          </ul>
        </div>
      ) : <Note tone="ok" icon={<CircleCheck size={14} />} title="Everything required is in place." />}
      {warns.length > 0 && (
        <div className="rounded-[6px] border border-lp-line p-4">
          <p className="text-[12.5px] font-semibold text-lp-ink">Worth a second look</p>
          <ul className="mt-2 flex flex-col gap-1.5">{warns.map((i) => <li key={i.id}><button onClick={() => go(i.step)} className="flex items-start gap-2 text-left text-[12.5px] text-lp-ink-2 hover:text-lp-ink"><TriangleAlert size={14} className="mt-[1px] shrink-0 text-lp-warn" />{i.prerequisite && <Badge tone="warn">Prerequisite</Badge>}{i.message}</button></li>)}</ul>
        </div>
      )}
      {infos.length > 0 && <div className="flex flex-col gap-1">{infos.map((i) => <p key={i.id} className="flex items-start gap-2 text-[12px] text-lp-ink-3"><Info size={13} className="mt-[1px] shrink-0" />{i.message}</p>)}</div>}

      <div className="grid gap-3 lg:grid-cols-2">
        <Section title="Type & setup" step="setup">
          <Kv k="Type">{TYPE_META[a.type].label}</Kv>
          <Kv k="Notification name">{a.name || '—'}</Kv>
          <Kv k="Category">{CATEGORY_LABEL[a.category] ?? a.category}</Kv>
          <Kv k="Severity"><Badge tone={PRIORITY_META[a.priority].tone}>{PRIORITY_META[a.priority].label}</Badge></Kv>
          <Kv k="Send via">{sendVia || '—'}</Kv>
          {a.type === 'maintenance' && <Kv k="Maintenance">{mw ? `${fmt(mw.start, tz)} – ${fmtTime(mw.end, tz)}${mw.crossesMidnight ? ' (+1 day)' : ''}` : '—'}</Kv>}
          {a.type === 'maintenance' && <Kv k="Start showing">{a.maintenance.hoursBefore} hours before</Kv>}
          {a.type === 'new_feature' && <Kv k="Feature screen">{linkLabel(a.feature.linkType) || '—'}</Kv>}
          {a.type === 'new_feature' && <Kv k="End once tapped">{a.feature.clearWhenTried ? 'On' : 'Off'}</Kv>}
          {a.type === 'policy' && <Kv k="Requires acknowledgement">{a.policy.requiresAck ? 'Yes' : 'No'}</Kv>}
          {a.type === 'policy' && a.policy.requiresAck && <Kv k="Due by">{a.policy.dueBy ? fmt(Date.parse(a.policy.dueBy), tz) : 'No due date'}</Kv>}
          {a.type === 'policy' && a.policy.requiresAck && <Kv k="After the due date">{AFTER_DUE[a.policy.afterDue]}</Kv>}
          {a.type === 'policy' && a.policy.requiresAck && <Kv k="Reminder push">{REMINDER[a.policy.reminder]}</Kv>}
        </Section>
        <Section title="Schedule" step={a.type === 'maintenance' ? 'setup' : 'timing'}>
          {a.type === 'maintenance' ? (
            <>
              <Kv k="Card appears">{mw ? fmt(mw.show, tz) : '—'}</Kv>
              <Kv k="Card removed">{mw ? fmt(mw.end, tz) : '—'}</Kv>
            </>
          ) : a.type === 'password_expiry' ? (
            <>
              <Kv k="Days before expiry">{a.password.daysBefore} days</Kv>
              <Kv k="Ends">At expiry or password change</Kv>
            </>
          ) : (
            <>
              <Kv k="Date">{dateOf(a.schedule.start)} → {a.schedule.noEnd ? 'No end' : dateOf(a.schedule.end)}</Kv>
              <Kv k="Time">{timeOf(a.schedule.start)} – {timeOf(a.schedule.end)}{a.schedule.dailyHours ? ' each day' : ''}</Kv>
              <Kv k="Days">{days}</Kv>
            </>
          )}
        </Section>
        <Section title="Content" step="content">
          <Kv k="Title (EN)">{R(a.title.en) || '—'}</Kv>
          <Kv k="Title (AR)"><span dir="rtl">{R(a.title.ar) || 'Translated automatically'}</span></Kv>
          <Kv k="Message (EN)">{R(a.message.en) || '—'}</Kv>
          {a.type === 'policy' && <Kv k="Full policy text">{a.policy.body.en.trim() || a.policy.body.ar.trim() ? `${(a.policy.body.en || a.policy.body.ar).trim().split(/\s+/).length} words` : '—'}</Kv>}
        </Section>
        <Section title="Look & button" step="look">
          <Kv k="Style"><span className="inline-flex items-center gap-1.5"><AnnIcon name={a.appearance.icon} size={13} />{a.appearance.style === 'custom' ? 'Custom' : STYLE_META[a.appearance.style].label}</span></Kv>
          <Kv k="When tapped">{tapMode}</Kv>
          {a.primaryAction.kind !== 'none' && <Kv k="Button label">{pickLang(a.primaryAction.label, 'en').text || '—'}</Kv>}
        </Section>
        <Section title="Interaction & display" step="behavior">
          <Kv k="Dismissal">{DISMISS_META[a.behavior.dismissal].label}</Kv>
          {a.type !== 'new_feature' && a.behavior.dismissal === 'dismissible' && <Kv k="After a user dismisses it">{AFTER_DISMISS_META[a.behavior.afterDismiss]}</Kv>}
          {a.type !== 'new_feature' && <Kv k="How often it shows">{FREQUENCY_META[a.behavior.frequency]}</Kv>}
        </Section>
        <Section title="Audience" step="audience">
          <Kv k="Who">{audienceSummary(a.audience)}</Kv>
          <Kv k="Recipients"><button onClick={onRecipients} className="text-lp-brand hover:underline">{recipients.toLocaleString()}{a.type === 'password_expiry' ? ` (${inWindow} in window today)` : ''}</button></Kv>
          {approvalOn && <Kv k="Approval">{approvals.length === 0 ? 'Not needed' : canApprove ? 'Not needed: you are an approver' : `Required: ${approvals.join(', ')}`}</Kv>}
        </Section>
      </div>
      {needsApproval && <Note tone="violet" icon={<ShieldAlert size={14} />}>This goes to an approver first. You’ll see it as “In review” until they decide.</Note>}
    </div>
  );
}
