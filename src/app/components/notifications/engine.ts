// Business logic for announcements: time, audience, placeholders, validation,
// approval, interruption level and simulated delivery tracking.
import type {
  Announcement, Audience, DirUser, Rule, AdminRole, ModuleSettings, Lang, LText, AnnType, AnnStatus,
} from './types';
import {
  TIMEZONES, PLACEHOLDERS, FORMAT_META, LINK_TYPES, linkLabel, fieldDef, STYLE_META, ACTION_META,
} from './catalog';
import { DIRECTORY, hash } from './directory';

export const HOUR = 3600000;
export const DAY = 24 * HOUR;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// ---------------- time ----------------
export const tzOffset = (tz: string) => (TIMEZONES.find((t) => t.id === tz)?.offset ?? 180) * 60000;
export function localToUtc(local: string, tz: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?$/.exec(local || '');
  if (!m) return null;
  return Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] ?? 0), +(m[5] ?? 0)) - tzOffset(tz);
}
const pad = (n: number) => String(n).padStart(2, '0');
export function utcToLocal(ms: number, tz: string) {
  const d = new Date(ms + tzOffset(tz));
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}
export function fmt(ms: number | string | undefined | null, tz = 'Asia/Riyadh', opts: { time?: boolean; year?: boolean } = { time: true }) {
  if (ms === undefined || ms === null || ms === '') return '—';
  const v = typeof ms === 'string' ? Date.parse(ms) : ms;
  if (Number.isNaN(v)) return '—';
  const d = new Date(v + tzOffset(tz));
  const base = `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}${opts.year ? ' ' + d.getUTCFullYear() : ''}`;
  return opts.time === false ? base : `${base}, ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}
export const fmtTime = (ms: number, tz = 'Asia/Riyadh') => { const d = new Date(ms + tzOffset(tz)); return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`; };
export function rel(ms: number, now = Date.now()) {
  const diff = ms - now; const a = Math.abs(diff);
  const unit = a < HOUR ? `${Math.max(1, Math.round(a / 60000))} min` : a < DAY ? `${Math.round(a / HOUR)} h` : `${Math.round(a / DAY)} d`;
  return diff >= 0 ? `in ${unit}` : `${unit} ago`;
}
export function countdown(ms: number) {
  if (ms <= 0) return '0h';
  const d = Math.floor(ms / DAY); const h = Math.floor((ms % DAY) / HOUR); const m = Math.floor((ms % HOUR) / 60000);
  return d > 0 ? `${d}d ${h}h` : h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export function maintenanceWindow(a: Announcement) {
  const tz = a.schedule.timezone;
  const start = localToUtc(`${a.maintenance.date}T${a.maintenance.from}`, tz);
  let end = localToUtc(`${a.maintenance.date}T${a.maintenance.to}`, tz);
  if (start === null || end === null) return null;
  const crossesMidnight = end <= start;
  if (crossesMidnight) end += DAY;
  const show = start - a.maintenance.hoursBefore * HOUR;
  return { start, end, show, crossesMidnight };
}

/** Absolute visibility window of an announcement. end === null means open-ended. */
/** Channel texts with empty ones filled from the announcement's Title and Message. */
export function channelTexts(a: Announcement): Announcement['channels'] {
  const or = (x: LText, y: LText): LText => (x.en.trim() || x.ar.trim() ? x : y);
  const c = a.channels;
  return {
    ...c,
    push: { ...c.push, title: or(c.push.title, a.title), body: or(c.push.body, a.message) },
    inbox: { ...c.inbox, title: or(c.inbox.title, a.title), summary: or(c.inbox.summary, a.message) },
    sms: { ...c.sms, text: or(c.sms.text, a.message) },
    email: { ...c.email, subject: or(c.email.subject, a.title), body: or(c.email.body, a.message) },
  };
}

/** Weekdays (0 = Sun … 6 = Sat) that fall between two local 'YYYY-MM-DD…' dates, inclusive. null when a date is missing or the range is invalid. */
export function daysInRange(start: string, end: string): number[] | null {
  const s = Date.parse(`${(start || '').slice(0, 10)}T00:00:00Z`);
  const e = Date.parse(`${(end || '').slice(0, 10)}T00:00:00Z`);
  if (isNaN(s) || isNaN(e) || e < s) return null;
  const out = new Set<number>();
  for (let t = s; t <= e && out.size < 7; t += 86400000) out.add(new Date(t).getUTCDay());
  return [...out].sort();
}

export function windowOf(a: Announcement): { start: number | null; end: number | null } {
  if (a.type === 'maintenance') {
    const w = maintenanceWindow(a);
    return w ? { start: w.show, end: w.end } : { start: null, end: null };
  }
  if (a.type === 'password_expiry') {
    return { start: a.publishedAt ? Date.parse(a.publishedAt) : null, end: null };
  }
  const start = a.schedule.mode === 'now'
    ? (a.publishedAt ? Date.parse(a.publishedAt) : null)
    : localToUtc(a.schedule.start, a.schedule.timezone);
  const end = a.schedule.noEnd ? null : localToUtc(a.schedule.end, a.schedule.timezone);
  return { start, end };
}

export function effectiveStatus(a: Announcement, now = Date.now()): AnnStatus {
  // Three statuses are shown: Scheduled, Active, Expired. Unsaved work (draft) never appears in the list.
  // Older records map onto them: in review → Scheduled (waiting to go out), cancelled/rejected → Expired, paused → by its window.
  if (a.status === 'draft') return 'draft';
  if (a.status === 'in_review') return 'scheduled';
  if (a.status === 'cancelled' || a.status === 'expired') return 'expired';
  const w = windowOf(a);
  if (w.end !== null && now > w.end) return 'expired';
  if (w.start !== null && now < w.start) return 'scheduled';
  return 'active';
}

// ---------------- text ----------------
export const pickLang = (t: LText, lang: Lang): { text: string; fallback: boolean } => {
  const v = (t[lang] || '').trim();
  if (v) return { text: t[lang], fallback: false };
  const other = lang === 'en' ? 'ar' : 'en';
  return { text: t[other], fallback: !!(t[other] || '').trim() };
};
export const hasLang = (t: LText, lang: Lang) => !!(t[lang] || '').trim();

// ---------------- audience ----------------
export function compareVersion(a: string, b: string) {
  const pa = a.split('.').map(Number); const pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) { const d = (pa[i] || 0) - (pb[i] || 0); if (d) return d > 0 ? 1 : -1; }
  return 0;
}

function fieldValue(u: DirUser, field: string): unknown {
  return (u as unknown as Record<string, unknown>)[field];
}

export function ruleMatches(u: DirUser, rule: Rule, now = Date.now()): boolean {
  const v = fieldValue(u, rule.field);
  const def = fieldDef(rule.field);
  const val = rule.value;
  const arr = Array.isArray(val) ? val : val === undefined || val === '' ? [] : [String(val)];
  switch (rule.op) {
    case 'is_set': return v !== undefined && v !== null && v !== '' && (rule.field !== 'status' || v === 'active');
    case 'is_not_set': return v === undefined || v === null || v === '';
    case 'eq':
      if (def?.kind === 'version') return compareVersion(String(v), String(val)) === 0;
      if (def?.kind === 'number') return Number(v) === Number(val);
      return String(v) === String(arr[0] ?? val);
    case 'neq': return String(v) !== String(arr[0] ?? val);
    case 'in': return arr.length === 0 ? true : arr.includes(String(v));
    case 'not_in':
      if (Array.isArray(v)) return !v.some((x) => arr.includes(String(x)));
      return !arr.includes(String(v));
    case 'contains':
      if (Array.isArray(v)) return arr.length === 0 ? true : arr.some((x) => (v as string[]).includes(x));
      return String(v).toLowerCase().includes(String(arr[0] ?? '').toLowerCase());
    case 'gt':
      if (def?.kind === 'version') return compareVersion(String(v), String(val)) > 0;
      return Number(v) > Number(val);
    case 'lt':
      if (def?.kind === 'version') return compareVersion(String(v), String(val)) < 0;
      return Number(v) < Number(val);
    case 'after_now': return Date.parse(String(v)) > now;
    case 'before_now': return Date.parse(String(v)) < now;
  }
  return true;
}

export function inScope(u: DirUser, role: AdminRole) {
  const s = role.scope;
  if (s.channels && !s.channels.includes(u.channel)) return false;
  if (s.regions && !s.regions.includes(u.region)) return false;
  return true;
}

export function platformAllows(u: DirUser, aud: Audience) {
  const p = aud.platforms;
  const anyEnabled = p.android.enabled || p.ios.enabled || p.huawei.enabled;
  if (!anyEnabled) return true; // reference: no platform ticked = every platform and version
  const rule = p[u.platform];
  if (!rule.enabled) return false;
  if (rule.minVersion) {
    const c = compareVersion(u.appVersion, rule.minVersion);
    if (c < 0) return false;
    if (c === 0 && rule.minBuild && u.build < Number(rule.minBuild)) return false;
  }
  return true;
}

function baseMatch(u: DirUser, aud: Audience, now: number) {
  switch (aud.mode) {
    case 'all': return u.status === 'active';
    case 'groups': return u.status === 'active' && aud.groups.some((g) => u.groups.includes(g));
    case 'users': return aud.users.includes(u.id);
    case 'filter': return aud.rules.every((r) => ruleMatches(u, r, now));
  }
}

export interface AudienceResult {
  users: DirUser[];
  inScopeTotal: number;
  excludedByPlatform: number;
  excludedExplicitly: number;
  outOfScope: number;
  duplicatesMerged: number;
  inactiveSelected: number;
}
const audCache = new Map<string, AudienceResult>();
export function resolveAudience(aud: Audience, role: AdminRole, now = Date.now()): AudienceResult {
  const key = JSON.stringify(aud) + role.id + Math.floor(now / (10 * 60000));
  const hit = audCache.get(key);
  if (hit) return hit;
  let inScopeTotal = 0, excludedByPlatform = 0, excludedExplicitly = 0, outOfScope = 0, duplicatesMerged = 0, inactiveSelected = 0;
  const users: DirUser[] = [];
  for (const u of DIRECTORY) {
    const scoped = inScope(u, role);
    if (scoped && u.status === 'active') inScopeTotal++;
    if (!baseMatch(u, aud, now)) continue;
    if (!scoped) { outOfScope++; continue; }
    if (aud.mode === 'users' && u.status !== 'active') inactiveSelected++;
    if (aud.excludeUsers.includes(u.id) || aud.excludeGroups.some((g) => u.groups.includes(g))) { excludedExplicitly++; continue; }
    if (!platformAllows(u, aud)) { excludedByPlatform++; continue; }
    if (aud.mode === 'groups' && aud.groups.filter((g) => u.groups.includes(g)).length > 1) duplicatesMerged++;
    users.push(u);
  }
  const res = { users, inScopeTotal, excludedByPlatform, excludedExplicitly, outOfScope, duplicatesMerged, inactiveSelected };
  if (audCache.size > 200) audCache.clear();
  audCache.set(key, res);
  return res;
}

/** Recipients of an announcement; password expiry narrows to users inside their reminder window. */
export function recipientsOf(a: Announcement, role: AdminRole, now = Date.now()) {
  const res = resolveAudience(a.audience, role, now);
  if (a.type !== 'password_expiry') return res;
  const users = res.users.filter((u) => {
    const left = Date.parse(u.passwordExpiry) - now;
    return left > 0 && left <= a.password.daysBefore * DAY;
  });
  return { ...res, users };
}

export function audienceSummary(aud: Audience): string {
  const plat = (['android', 'ios', 'huawei'] as const).filter((p) => aud.platforms[p].enabled);
  const platText = plat.length ? ` · ${plat.map((p) => p === 'ios' ? 'iOS' : p[0].toUpperCase() + p.slice(1)).join(', ')}` : '';
  switch (aud.mode) {
    case 'all': return `All users${platText}`;
    case 'groups': return `${aud.groups.length ? aud.groups.join(', ') : 'No group selected'}${platText}`;
    case 'users': return `${aud.users.length} specific user${aud.users.length === 1 ? '' : 's'}${platText}`;
    case 'filter': return `${aud.rules.length} rule${aud.rules.length === 1 ? '' : 's'}${platText}`;
  }
}

// ---------------- placeholders ----------------
const TOKEN = /\{([a-zA-Z_]+)\}/g;
export const tokensIn = (s: string) => Array.from((s || '').matchAll(TOKEN)).map((m) => m[1]);
export const placeholdersFor = (type: AnnType) => PLACEHOLDERS.filter((p) => p.types === 'all' || p.types.includes(type));

export interface ResolveCtx { a: Announcement; user: DirUser; now: number }
export function resolveText(text: string, ctx: ResolveCtx): string {
  const { a, user, now } = ctx;
  return (text || '').replace(TOKEN, (whole, key: string) => {
    switch (key) {
      case 'first_name': return user.firstName;
      case 'region': return user.region;
      case 'hours': { const w = maintenanceWindow(a); return w ? String(Math.max(0, Math.ceil((w.start - now) / HOUR))) : whole; }
      case 'start': return a.maintenance.from || whole;
      case 'end': return a.maintenance.to || whole;
      case 'date': { const w = maintenanceWindow(a); return w ? fmt(w.start, a.schedule.timezone, { time: false }) : whole; }
      case 'days_left': return String(Math.max(0, Math.ceil((Date.parse(user.passwordExpiry) - now) / DAY)));
      case 'expiry_date': return fmt(user.passwordExpiry, a.schedule.timezone, { time: false });
      case 'countdown': { const t = countdownTarget(a, user); return t ? countdown(t - now) : whole; }
      case 'feature': return linkLabel(a.feature.linkType);
      case 'due_date': { const d = localToUtc(a.policy.dueBy, a.schedule.timezone); return d ? fmt(d, a.schedule.timezone, { time: false }) : whole; }
      case 'version': return `v${a.policy.version}`;
      default: return whole;
    }
  });
}
export function countdownTarget(a: Announcement, user: DirUser): number | null {
  const f = a.behavior.countdownTo;
  if (f === 'password_expiry_date') return Date.parse(user.passwordExpiry);
  if (f === 'maintenance_start') return maintenanceWindow(a)?.start ?? null;
  if (f === 'policy_due') return localToUtc(a.policy.dueBy, a.schedule.timezone);
  return null;
}

// ---------------- validation ----------------
export type StepId = 'setup' | 'content' | 'look' | 'actions' | 'audience' | 'timing' | 'behavior' | 'delivery';
export interface Issue { id: string; step: StepId; severity: 'error' | 'warning' | 'info'; message: string; prerequisite?: boolean }

/** Rendered length: placeholders count as their typical value, the way the user will read it. */
export function renderedLength(text: string) {
  return (text || '').replace(TOKEN, (whole, key: string) => PLACEHOLDERS.find((p) => p.key === key)?.example ?? whole).length;
}

export function textLimits(a: Announcement) {
  const bannerRules = a.channels.banner && FORMAT_META[a.appearance.format].bannerRules;
  return bannerRules ? { title: 40, message: 90 } : { title: 60, message: 240 };
}

function checkTokens(text: string, type: AnnType, where: string, step: StepId, out: Issue[], opts: { fixed?: boolean } = {}) {
  for (const t of tokensIn(text)) {
    const def = PLACEHOLDERS.find((p) => p.key === t);
    if (!def) { out.push({ id: `tok-${where}-${t}`, step, severity: 'error', message: `{${t}} in ${where} is not a known placeholder.` }); continue; }
    if (def.types !== 'all' && !def.types.includes(type)) out.push({ id: `tok-${where}-${t}`, step, severity: 'error', message: `{${t}} in ${where} is not available for this announcement type.` });
    else if (opts.fixed && def.live) out.push({ id: `tok-${where}-${t}`, step: 'delivery', severity: 'warning', message: `{${t}} in ${where} is resolved once at delivery and will not count down. Inbox and push text stays fixed.` });
  }
}

export function validate(a: Announcement, ctx: { role: AdminRole; recipients: number; now?: number }): Issue[] {
  const now = ctx.now ?? Date.now();
  const out: Issue[] = [];
  const add = (step: StepId, severity: Issue['severity'], id: string, message: string, prerequisite = false) => out.push({ id, step, severity, message, prerequisite });

  // setup
  if (!a.name.trim()) add('setup', 'error', 'name', 'Give the announcement an internal name.');

  // content
  const en = hasLang(a.title, 'en') && hasLang(a.message, 'en');
  const ar = hasLang(a.title, 'ar') && hasLang(a.message, 'ar');
  if (!en && !ar) add('content', 'error', 'lang', 'Add a title and message in at least one language.');
  if (hasLang(a.title, 'en') !== hasLang(a.message, 'en')) add('content', 'warning', 'en-half', 'English has only a title or only a message.');
  if (hasLang(a.title, 'ar') !== hasLang(a.message, 'ar')) add('content', 'warning', 'ar-half', 'Arabic has only a title or only a message.');
  if (en && !ar) add('content', 'info', 'ar-fallback', 'No Arabic text: Arabic users will see English.');
  const lim = textLimits(a);
  (['en', 'ar'] as Lang[]).forEach((l) => {
    const tl = renderedLength(a.title[l]), ml = renderedLength(a.message[l]);
    if (tl > lim.title) add('content', 'error', `title-len-${l}`, `${l === 'en' ? 'English' : 'Arabic'} title is ${tl}/${lim.title} characters.`);
    if (ml > lim.message) add('content', 'error', `msg-len-${l}`, `${l === 'en' ? 'English' : 'Arabic'} message is ${ml}/${lim.message} characters.`);
    checkTokens(a.title[l], a.type, 'the title', 'content', out);
    checkTokens(a.message[l], a.type, 'the message', 'content', out);
  });
  if (a.type === 'password_expiry' || tokensIn(a.title.en + a.message.en).some((t) => t === 'days_left' || t === 'expiry_date')) {
    add('content', 'warning', 'prereq-pwd', 'Backend prerequisite: password_expiry_date is not yet a stored field on Users.', true);
  }

  // type-specific
  if (a.type === 'maintenance') {
    const w = maintenanceWindow(a);
    if (!w) add('setup', 'error', 'maint', 'Set the maintenance date, start and end time.');
    else {
      if (a.maintenance.hoursBefore < 0 || a.maintenance.hoursBefore > 72) add('setup', 'error', 'maint-h', 'Show the banner between 0 and 72 hours before maintenance.');
      if (w.end < now) add('timing', 'error', 'maint-past', 'This maintenance window has already ended.');
      else if (w.show < now) add('timing', 'info', 'maint-now', 'The display window has already opened: it goes live as soon as it is published.');
      if (w.crossesMidnight) add('setup', 'info', 'maint-mid', 'End time is before start time, so maintenance runs past midnight into the next day.');
    }
  }
  if (a.type === 'new_feature' && !a.feature.linkType) add('setup', 'error', 'feat-screen', 'Choose the app screen this feature opens.');
  if (a.type === 'policy') {
    if (!hasLang(a.policy.body, 'en') && !hasLang(a.policy.body, 'ar')) add('content', 'error', 'policy-body', 'Add the full policy text that users must read.');
    if (a.policy.requiresAck) {
      const due = localToUtc(a.policy.dueBy, a.schedule.timezone);
      if (!due) add('setup', 'warning', 'policy-due', 'No due date: acknowledgements are never marked overdue.');
      else if (due < now) add('setup', 'warning', 'policy-due-past', 'The due date is in the past: everyone pending will show as overdue.');
      if (!hasLang(a.policy.checkboxText, 'en') && !hasLang(a.policy.checkboxText, 'ar')) add('setup', 'error', 'policy-cb', 'Add the acknowledgement checkbox text.');
    }
  }

  // look
  if (a.appearance.style === 'custom') {
    const r = contrast(a.appearance.custom.bg, a.appearance.custom.fg);
    if (r < 4.5) add('look', r < 3 ? 'error' : 'warning', 'contrast', `Custom text contrast is ${r.toFixed(1)}:1. Mobile text needs at least 4.5:1.`);
  }
  if (a.appearance.format === 'fullscreen' && a.priority !== 'critical' && a.behavior.dismissal !== 'dismissible') add('look', 'warning', 'fs-block', 'A non-dismissible full-screen announcement blocks the app. Reserve it for critical notices.');

  // actions
  const act = a.primaryAction;
  const actLabel = act.label.en.trim() || act.label.ar.trim();
  if (ACTION_META[act.kind].needsLabel && !actLabel) add('actions', 'error', 'act-label', 'The button needs a label.');
  if (act.label.en.length > 20 || act.label.ar.length > 20) add('actions', 'warning', 'act-long', 'Keep button labels under 20 characters so they fit on small phones.');
  if (act.kind === 'screen' && !act.linkType) add('actions', 'error', 'act-screen', 'Choose the screen the button opens.');
  if (act.kind === 'url' && !/^https:\/\/[^\s.]+\.[^\s]+$/.test(act.url || '')) add('actions', 'error', 'act-url', 'Enter a full https:// address.');
  if (act.kind === 'document' && !act.documentId) add('actions', 'error', 'act-doc', 'Choose the document to open.');
  if (act.kind === 'acknowledge' && a.behavior.dismissal !== 'ack') add('behavior', 'error', 'ack-mismatch', 'An Acknowledge button requires the “Requires acknowledgement” dismissal mode.');
  const screen = act.kind === 'screen' ? act.linkType : a.type === 'new_feature' ? a.feature.linkType : undefined;
  if (screen) {
    const lt = LINK_TYPES.find((l) => l.id === screen);
    const res = resolveAudience(a.audience, ctx.role, now);
    if (lt) {
      const older = res.users.filter((u) => compareVersion(u.appVersion, lt.minVersion) < 0).length;
      if (older > 0) add('actions', 'warning', 'act-version', `${older.toLocaleString()} recipients run an app older than ${lt.minVersion} and cannot open “${lt.label}”. Set a minimum version in Audience.`);
    }
  }

  // audience
  const aud = a.audience;
  if (aud.mode === 'groups' && aud.groups.length === 0) add('audience', 'error', 'aud-groups', 'Select at least one group.');
  if (aud.mode === 'users' && aud.users.length === 0) add('audience', 'error', 'aud-users', 'Select at least one user.');
  if (aud.mode === 'filter' && aud.rules.length === 0) add('audience', 'warning', 'aud-rules', 'No rules: this filter matches everyone in your scope.');
  if (ctx.recipients === 0 && !(aud.mode === 'groups' && aud.groups.length === 0) && !(aud.mode === 'users' && aud.users.length === 0)) {
    add('audience', a.type === 'password_expiry' ? 'info' : 'error', 'aud-empty', a.type === 'password_expiry' ? 'No one is inside the reminder window right now. Users join as their expiry date approaches.' : 'This audience matches no one.');
  }
  const p = aud.platforms;
  if ([p.android, p.ios, p.huawei].some((x) => x.enabled && x.minBuild && !x.minVersion)) add('audience', 'error', 'build-no-ver', 'A minimum build needs a minimum version.');

  // timing
  if (a.type !== 'maintenance' && a.type !== 'password_expiry') {
    const w = windowOf(a);
    if (a.schedule.mode === 'scheduled') {
      if (w.start === null) add('timing', 'error', 'start', 'Choose the “From” date and time.');
      else if (w.start < now - 5 * 60000 && (a.status === 'draft' || a.status === 'in_review')) add('timing', 'info', 'start-past', 'The “From” date is in the past, so it shows as soon as it is published.');
    }
    if (!a.schedule.noEnd) {
      const end = localToUtc(a.schedule.end, a.schedule.timezone);
      if (end === null) add('timing', 'error', 'end', 'Choose the “To” date and time.');
      else if (a.schedule.dailyHours) {
        const [df, tf] = a.schedule.start.split('T');
        const [dt, tt] = a.schedule.end.split('T');
        if (dt < df) add('timing', 'error', 'end-before', 'The “To” date must be on or after the “From” date.');
        if (tt <= tf) add('timing', 'error', 'time-before', 'The “To” time must be after the “From” time.');
      }
      else if ((w.start ?? now) >= end) add('timing', 'error', 'end-before', 'The end must be after the start.');
    }
    if (a.schedule.recurrence !== 'none') {
      if (!a.schedule.recurrenceUntil) add('timing', 'warning', 'rec-until', 'Recurring without an end repeats indefinitely.');
      if (a.schedule.noEnd) add('timing', 'error', 'rec-noend', 'A recurring announcement needs an end time for each occurrence.');
    }
    if (a.schedule.days && a.schedule.days.length === 0) add('timing', 'error', 'days', 'Choose at least one day for it to show.');
    else if (a.schedule.days && !a.schedule.noEnd) {
      const inRange = daysInRange(a.schedule.start, a.schedule.end);
      if (inRange && !a.schedule.days.some((d) => inRange.includes(d))) add('timing', 'error', 'days-range', 'None of the selected days fall between Date From and Date To.');
    }
  }

  // behavior
  const b = a.behavior;
  if (b.frequency === 'until_ack' && b.dismissal !== 'ack') add('behavior', 'error', 'freq-ack', '“Until acknowledged” needs the acknowledgement dismissal mode.');
  if (b.dismissal === 'ack' && act.kind !== 'acknowledge' && a.type !== 'policy') add('behavior', 'error', 'ack-btn', 'Acknowledgement mode needs an Acknowledge button.');
  if (b.afterDismiss === 'after_hours' && (b.reappearHours < 1 || b.reappearHours > 720)) add('behavior', 'error', 'reappear', 'Reappear between 1 and 720 hours later.');

  // delivery — channel texts fall back to the Title and Message from Content.
  const own = a.channels;
  const c = channelTexts(a);
  const anyText = (t: LText) => hasLang(t, 'en') || hasLang(t, 'ar');
  if (!c.banner && !c.push.enabled && !c.inbox.enabled && !c.sms.enabled && !c.email.enabled) add('delivery', 'error', 'chan', 'Choose at least one channel in “Send via”.');
  if (c.push.enabled) {
    if (!anyText(c.push.title)) add('delivery', 'error', 'push-title', 'Push needs a title: add the Title in Content.');
    if (anyText(own.push.title) || anyText(own.push.body)) (['en', 'ar'] as Lang[]).forEach((l) => checkTokens(own.push.title[l] + ' ' + own.push.body[l], a.type, 'the push text', 'delivery', out, { fixed: true }));
    (['en', 'ar'] as Lang[]).forEach((l) => { if (c.push.body[l].length > 150) add('delivery', 'warning', `push-len-${l}`, 'Push body over 150 characters is truncated on most phones.'); });
  }
  if (c.inbox.enabled) {
    if (!anyText(c.inbox.title)) add('delivery', 'error', 'inbox-title', 'App Inbox needs a title: add the Title in Content.');
    if (anyText(own.inbox.title) || anyText(own.inbox.summary)) (['en', 'ar'] as Lang[]).forEach((l) => checkTokens(own.inbox.title[l] + ' ' + own.inbox.summary[l], a.type, 'the inbox text', 'delivery', out, { fixed: true }));
  }
  if (c.sms.enabled) {
    if (!anyText(c.sms.text)) add('delivery', 'error', 'sms', 'SMS needs text: add the Message in Content.');
    if (c.sms.text.en.length > 160 || c.sms.text.ar.length > 70) add('delivery', 'warning', 'sms-len', 'SMS text is split into several messages (160 Latin / 70 Arabic characters each).');
  }
  if (c.email.enabled && !anyText(c.email.subject)) add('delivery', 'error', 'email', 'Email needs a subject: add the Title in Content.');
  if (a.type === 'password_expiry' && !c.banner && !c.push.enabled) add('delivery', 'warning', 'pwd-chan', 'Password reminders usually use App Banner and Push.');

  return out;
}

export const blocking = (issues: Issue[]) => issues.filter((i) => i.severity === 'error');

// ---------------- impact ----------------
export function interruption(a: Announcement) {
  let lvl = FORMAT_META[a.appearance.format].weight;
  if (a.behavior.dismissal !== 'dismissible' && lvl >= 2) lvl = Math.min(4, lvl + 1);
  if (a.channels.push.enabled && lvl === 1) lvl = 2;
  const labels = ['', 'Ambient', 'Noticeable', 'Interruptive', 'Blocking'];
  const hints = [
    '',
    'Sits in the page. Never stops a sale.',
    'Draws attention without stopping work.',
    'Interrupts the current screen. Held back on transaction screens.',
    'Stops the user until they respond. Held back on transaction screens.',
  ];
  return { level: lvl, label: labels[lvl], hint: hints[lvl] };
}

export function approvalReasons(a: Announcement, settings: ModuleSettings): string[] {
  if (!settings.approvalEnabled) return [];
  const r: string[] = [];
  if (settings.approvalRules.everything) r.push('All announcements need approval');
  if (settings.approvalRules.critical && a.priority === 'critical') r.push('Critical priority');
  if (settings.approvalRules.allUsers && a.audience.mode === 'all') r.push('Targets all users');
  if (settings.approvalRules.blocking && (a.appearance.format === 'popup' || a.appearance.format === 'fullscreen')) r.push('Interruptive format');
  return r;
}

export function highImpact(a: Announcement): string[] {
  const r: string[] = [];
  if (a.audience.mode === 'all') r.push('every user in your scope');
  if (a.priority === 'critical') r.push('critical priority');
  if (a.appearance.format === 'fullscreen') r.push('a full-screen takeover');
  return r;
}

// ---------------- colour ----------------
function lum(hex: string) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return 0;
  const n = parseInt(m[1], 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}
export function contrast(a: string, b: string) {
  const l1 = lum(a), l2 = lum(b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}
export function paletteFor(a: Announcement, dark: boolean, overdue = false) {
  const style = overdue ? 'critical' : a.appearance.style;
  if (style === 'custom') {
    const c = a.appearance.custom;
    return { bg: c.bg, fg: c.fg, sub: c.fg, accent: c.accent, btnBg: c.accent, btnFg: contrast(c.accent, '#ffffff') >= 4.5 ? '#ffffff' : '#0b1220' };
  }
  return STYLE_META[style][dark ? 'dark' : 'light'];
}

// ---------------- simulated tracking ----------------
export type RecState =
  | 'live' | 'not_opened' | 'dismissed' | 'cleared_action' | 'cleared_not_matching'
  | 'acknowledged' | 'pending_seen' | 'pending_not_opened' | 'overdue' | 'failed' | 'ended' | 'queued';

export const REC_STATE: Record<RecState, { label: string; tone: 'ok' | 'warn' | 'bad' | 'info' | 'mute' | 'violet' | 'brand' }> = {
  live: { label: 'Live', tone: 'ok' },
  not_opened: { label: 'Not opened yet', tone: 'mute' },
  dismissed: { label: 'Dismissed', tone: 'mute' },
  cleared_action: { label: 'Cleared · tried it', tone: 'info' },
  cleared_not_matching: { label: 'Cleared · no longer matches', tone: 'info' },
  acknowledged: { label: 'Acknowledged', tone: 'ok' },
  pending_seen: { label: 'Pending · seen', tone: 'warn' },
  pending_not_opened: { label: 'Pending · not opened', tone: 'warn' },
  overdue: { label: 'Overdue', tone: 'bad' },
  failed: { label: 'Delivery failed', tone: 'bad' },
  ended: { label: 'Ended', tone: 'mute' },
  queued: { label: 'Queued', tone: 'violet' },
};

export interface RecRow {
  user: DirUser;
  state: RecState;
  deliveredAt?: number;
  shownAt?: number;
  dismissedAt?: number;
  tappedAt?: number;
  ackAt?: number;
  ackVersion?: number;
  failReason?: string;
}

const simCache = new Map<string, RecRow[]>();
export function simulate(a: Announcement, role: AdminRole, now = Date.now()): RecRow[] {
  const key = `${a.id}|${a.updatedAt}|${a.status}|${role.id}|${Math.floor(now / 60000)}`;
  const hit = simCache.get(key);
  if (hit) return hit;
  const users = recipientsOf(a, role, now).users;
  const eff = effectiveStatus(a, now);
  const w = windowOf(a);
  const started = w.start !== null && w.start <= now && !['draft', 'in_review'].includes(a.status);
  const stopAt = Math.min(now, w.end ?? now, a.pausedAt ? Date.parse(a.pausedAt) : now, a.cancelledAt ? Date.parse(a.cancelledAt) : now);
  const start = w.start ?? now;
  const elapsedDays = Math.max(0, (stopAt - start) / DAY);
  const reach = 1 - Math.exp(-elapsedDays / 1.2);
  const due = a.type === 'policy' ? localToUtc(a.policy.dueBy, a.schedule.timezone) : null;
  const ended = eff === 'expired' || eff === 'cancelled';
  const hasAction = a.primaryAction.kind !== 'none';

  const rows: RecRow[] = users.map((u) => {
    if (!started) return { user: u, state: 'queued' as RecState };
    const r1 = hash(a.id + u.id), r2 = hash(u.id + a.id + 'v'), r3 = hash(a.id + 't' + u.id), r4 = hash('d' + u.id + a.seed);
    const deliveredAt = start + r1 * Math.min(2 * HOUR, Math.max(1, stopAt - start));
    if (r1 < 0.014) return { user: u, state: 'failed', failReason: r2 < 0.5 ? 'Push token expired' : 'Device unreachable for 72 h' };
    const recency = Math.max(0.3, 1 - (now - Date.parse(u.lastOpen)) / (20 * DAY));
    const seen = r2 < 0.94 * reach * recency + 0.02;
    const shownAt = seen ? Math.min(stopAt, deliveredAt + r3 * Math.max(HOUR, (stopAt - deliveredAt) * 0.6)) : undefined;
    const row: RecRow = { user: u, state: 'not_opened', deliveredAt };
    if (!seen) {
      if (a.type === 'policy' && a.policy.requiresAck) row.state = due && now > due ? 'overdue' : 'pending_not_opened';
      else row.state = ended ? 'ended' : 'not_opened';
      return row;
    }
    row.shownAt = shownAt;
    if (a.type === 'policy' && a.policy.requiresAck) {
      const acked = r3 < 0.72;
      if (acked) {
        row.ackAt = Math.min(stopAt, (shownAt ?? deliveredAt) + r4 * 30 * HOUR);
        row.ackVersion = a.policy.reackOnChange && a.policy.version > 1 && r4 < 0.12 ? a.policy.version - 1 : a.policy.version;
        row.state = row.ackVersion === a.policy.version ? 'acknowledged' : due && now > due ? 'overdue' : 'pending_seen';
        if (hasAction) row.tappedAt = row.ackAt;
      } else row.state = due && now > due ? 'overdue' : 'pending_seen';
      return row;
    }
    if (a.type === 'password_expiry' && r4 < 0.33) {
      row.state = 'cleared_not_matching';
      if (hasAction && r3 < 0.8) row.tappedAt = (shownAt ?? deliveredAt) + r3 * 6 * HOUR;
      return row;
    }
    const tapP = a.type === 'new_feature' ? 0.46 : a.type === 'password_expiry' ? 0.5 : 0.27;
    if (hasAction && r3 < tapP) {
      row.tappedAt = Math.min(stopAt, (shownAt ?? deliveredAt) + r4 * 5 * HOUR);
      if (a.type === 'new_feature' && a.feature.clearWhenTried) { row.state = 'cleared_action'; return row; }
      if (a.behavior.clearOnTap) { row.state = 'cleared_action'; return row; }
    }
    if (a.behavior.dismissal === 'dismissible' && r4 < 0.38) { row.state = 'dismissed'; row.dismissedAt = Math.min(stopAt, (shownAt ?? deliveredAt) + r1 * 3 * HOUR); return row; }
    row.state = ended ? 'ended' : 'live';
    return row;
  });
  if (simCache.size > 60) simCache.clear();
  simCache.set(key, rows);
  return rows;
}

export interface Metrics {
  targeted: number; delivered: number; failed: number; views: number; unread: number; clicks: number;
  dismissed: number; acknowledged: number; pending: number; pendingSeen: number; pendingNotOpened: number; overdue: number; cleared: number;
  viewRate: number; ctr: number; ackRate: number;
}
export function metrics(rows: RecRow[]): Metrics {
  const m: Metrics = { targeted: rows.length, delivered: 0, failed: 0, views: 0, unread: 0, clicks: 0, dismissed: 0, acknowledged: 0, pending: 0, pendingSeen: 0, pendingNotOpened: 0, overdue: 0, cleared: 0, viewRate: 0, ctr: 0, ackRate: 0 };
  for (const r of rows) {
    if (r.state === 'failed') { m.failed++; continue; }
    if (r.state === 'queued') continue;
    m.delivered++;
    if (r.shownAt) m.views++; else m.unread++;
    if (r.tappedAt) m.clicks++;
    if (r.state === 'dismissed') m.dismissed++;
    if (r.state === 'acknowledged') m.acknowledged++;
    if (r.state === 'pending_seen') { m.pending++; m.pendingSeen++; }
    if (r.state === 'pending_not_opened') { m.pending++; m.pendingNotOpened++; }
    if (r.state === 'overdue') m.overdue++;
    if (r.state === 'cleared_action' || r.state === 'cleared_not_matching') m.cleared++;
  }
  m.viewRate = m.delivered ? m.views / m.delivered : 0;
  m.ctr = m.views ? m.clicks / m.views : 0;
  const ackBase = m.acknowledged + m.pending + m.overdue;
  m.ackRate = ackBase ? m.acknowledged / ackBase : 0;
  return m;
}

export function series(rows: RecRow[], a: Announcement, now = Date.now()) {
  const w = windowOf(a);
  if (w.start === null || w.start > now) return [];
  const end = Math.min(now, w.end ?? now);
  const days = Math.max(1, Math.min(30, Math.ceil((end - w.start) / DAY)));
  const buckets = Array.from({ length: days }, (_, i) => ({ t: w.start! + i * DAY, label: fmt(w.start! + i * DAY, a.schedule.timezone, { time: false }), views: 0, clicks: 0, acks: 0, dismissals: 0 }));
  const idx = (ms?: number) => (ms === undefined ? -1 : Math.min(days - 1, Math.max(0, Math.floor((ms - w.start!) / DAY))));
  for (const r of rows) {
    const v = idx(r.shownAt); if (v >= 0) buckets[v].views++;
    const c = idx(r.tappedAt); if (c >= 0) buckets[c].clicks++;
    const k = idx(r.ackAt); if (k >= 0) buckets[k].acks++;
    const d = idx(r.dismissedAt); if (d >= 0) buckets[d].dismissals++;
  }
  return buckets;
}

export function breakdown(rows: RecRow[], key: 'channel' | 'region' | 'platform' | 'hierarchyType' | 'opco') {
  const map = new Map<string, { key: string; targeted: number; views: number; clicks: number; acks: number }>();
  for (const r of rows) {
    const k = String(r.user[key]);
    const e = map.get(k) ?? { key: k, targeted: 0, views: 0, clicks: 0, acks: 0 };
    e.targeted++; if (r.shownAt) e.views++; if (r.tappedAt) e.clicks++; if (r.state === 'acknowledged') e.acks++;
    map.set(k, e);
  }
  return Array.from(map.values()).sort((x, y) => y.targeted - x.targeted);
}

export function toCsv(rows: (string | number)[][]) {
  return rows.map((r) => r.map((c) => { const s = String(c ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(',')).join('\r\n');
}
export function download(name: string, csv: string) {
  const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const el = document.createElement('a'); el.href = url; el.download = name; el.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export const pct = (n: number) => `${Math.round(n * 100)}%`;
export const STYLE_FOR = (a: Announcement) => a.appearance.style;
