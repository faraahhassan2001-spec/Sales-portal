// Mock data layer with persistent local state (localStorage).
// Simulates the Notifications backend until real services are connected.
import { useSyncExternalStore } from 'react';
import type {
  Announcement, AnnStatus, NotifState, NotificationTemplate, Trigger, ExecLog, SavedAudience, Audience,
  ModuleSettings, AppearancePreset, Appearance,
} from './types';
import { seedState, uid } from './seed';
import { ROLES_ADMIN, STATUS_META } from './catalog';
import { effectiveStatus } from './engine';

const KEY = 'lp.notifications.v1';
const VERSION = 1;

function load(): NotifState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as NotifState;
      if (parsed.version === VERSION && Array.isArray(parsed.announcements)) {
        // Messages are always a card pinned at the top of Home; only the tap action varies.
        parsed.announcements = parsed.announcements.map((a) => (a.appearance.format === 'banner' ? a : { ...a, appearance: { ...a.appearance, format: 'banner' } }));
        parsed.appearancePresets = (parsed.appearancePresets ?? []).map((p) => ({ ...p, appearance: { ...p.appearance, format: 'banner' } }));
        return parsed;
      }
    }
  } catch { /* storage unavailable: fall back to seed */ }
  return seedState();
}

let state: NotifState = load();
const listeners = new Set<() => void>();
function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* quota or private mode */ }
}
function set(next: NotifState) { state = next; persist(); listeners.forEach((l) => l()); }
const subscribe = (l: () => void) => { listeners.add(l); return () => listeners.delete(l); };

export function useNotif(): NotifState {
  return useSyncExternalStore(subscribe, () => state, () => state);
}
export const getState = () => state;
export const currentRole = (s: NotifState = state) => ROLES_ADMIN[s.settings.roleId];

const nowIso = () => new Date().toISOString();
function audit(action: string, target: { name: string; id: string }, detail?: string) {
  const role = currentRole();
  return { id: uid('aud'), at: nowIso(), actor: role.person, role: role.name, action, target: target.name || 'Untitled', targetId: target.id, detail };
}
function log(entry: Omit<ExecLog, 'id' | 'at'>): ExecLog { return { id: uid('log'), at: nowIso(), ...entry }; }

export const actions = {
  saveAnnouncement(a: Announcement, auditAction = 'Edited', detail?: string) {
    const exists = state.announcements.some((x) => x.id === a.id);
    const next = { ...a, updatedAt: nowIso(), createdBy: a.createdBy || currentRole().person, ownerScope: a.ownerScope || currentRole().id };
    set({
      ...state,
      announcements: exists ? state.announcements.map((x) => (x.id === a.id ? next : x)) : [next, ...state.announcements],
      audit: [audit(exists ? auditAction : 'Created', next, detail), ...state.audit],
    });
    return next;
  },

  /** Silent draft autosave: audits creation once, not every keystroke. */
  autosaveDraft(a: Announcement) {
    const exists = state.announcements.some((x) => x.id === a.id);
    if (exists) {
      set({ ...state, announcements: state.announcements.map((x) => (x.id === a.id ? { ...a, updatedAt: nowIso() } : x)) });
    } else {
      actions.saveAnnouncement(a);
    }
  },

  publish(a: Announcement, opts: { asReview: boolean; recipients: number }) {
    const role = currentRole();
    const startsLater = a.type !== 'password_expiry' && a.schedule.mode === 'scheduled';
    const status: AnnStatus = opts.asReview ? 'in_review' : startsLater || a.type === 'maintenance' ? 'scheduled' : 'active';
    const next: Announcement = {
      ...a,
      status,
      publishedAt: opts.asReview ? a.publishedAt : nowIso(),
      updatedAt: nowIso(),
      createdBy: a.createdBy || role.person,
      ownerScope: a.ownerScope || role.id,
      approval: opts.asReview ? { requestedBy: role.person, requestedAt: nowIso() } : a.approval,
    };
    const exists = state.announcements.some((x) => x.id === a.id);
    const logs = opts.asReview ? [] : [
      log({ source: 'trigger', sourceId: 'trg-ann-published', sourceName: 'Announcement published', event: 'announcement.published', status: 'resolved', reason: `${next.name}: ${opts.recipients.toLocaleString()} recipients resolved through recipient_partner_ids.`, trace: [`Event: announcement.published (${next.id})`, 'Template: Announcement delivery (shared)', `Recipients: ${opts.recipients.toLocaleString()} after scope, exclusions, platform and version rules`] }),
    ];
    set({
      ...state,
      announcements: exists ? state.announcements.map((x) => (x.id === a.id ? next : x)) : [next, ...state.announcements],
      audit: [audit(opts.asReview ? 'Submitted for approval' : status === 'scheduled' ? 'Scheduled' : 'Published', next, `${opts.recipients.toLocaleString()} estimated recipients`), ...state.audit],
      logs: [...logs, ...state.logs],
    });
    return next;
  },

  decide(id: string, decision: 'approved' | 'rejected', note: string) {
    const a = state.announcements.find((x) => x.id === id); if (!a) return;
    const role = currentRole();
    const startsLater = a.type !== 'password_expiry' && a.schedule.mode === 'scheduled';
    const status: AnnStatus = decision === 'rejected' ? 'draft' : startsLater || a.type === 'maintenance' ? 'scheduled' : 'active';
    const next: Announcement = { ...a, status, publishedAt: decision === 'approved' ? nowIso() : a.publishedAt, updatedAt: nowIso(), approval: { ...(a.approval ?? { requestedBy: '?', requestedAt: nowIso() }), decidedBy: role.person, decidedAt: nowIso(), decision, note } };
    set({ ...state, announcements: state.announcements.map((x) => (x.id === id ? next : x)), audit: [audit(decision === 'approved' ? 'Approved' : 'Rejected', next, note || undefined), ...state.audit] });
  },

  setStatus(id: string, status: AnnStatus, detail?: string) {
    const a = state.announcements.find((x) => x.id === id); if (!a) return;
    const patch: Partial<Announcement> = { status, updatedAt: nowIso() };
    if (status === 'paused') patch.pausedAt = nowIso();
    if (status === 'cancelled') patch.cancelledAt = nowIso();
    if (status === 'active' || status === 'scheduled') patch.pausedAt = undefined;
    const next = { ...a, ...patch };
    const label = status === 'active' && a.status === 'paused' ? 'Resumed' : STATUS_META[status].label === 'Paused' ? 'Paused' : status === 'cancelled' ? 'Cancelled' : `Status → ${STATUS_META[status].label}`;
    set({
      ...state,
      announcements: state.announcements.map((x) => (x.id === id ? next : x)),
      audit: [audit(label, next, detail), ...state.audit],
      logs: [log({ source: 'announcement', sourceId: id, sourceName: a.name, event: `announcement.${status}`, status: status === 'cancelled' ? 'cleared' : 'resolved', reason: status === 'cancelled' ? 'Cleared from every device at next app open.' : status === 'paused' ? 'Hidden from devices at next app open; recipients and stats kept.' : 'Visible again for eligible users at next app open.' }), ...state.logs],
    });
  },

  duplicate(id: string, adjust?: (a: Announcement) => Announcement) {
    const a = state.announcements.find((x) => x.id === id); if (!a) return null;
    let copy: Announcement = { ...structuredClone(a), id: uid('ann'), name: `${a.name} (copy)`, status: 'draft', publishedAt: undefined, pausedAt: undefined, cancelledAt: undefined, approval: undefined, createdAt: nowIso(), updatedAt: nowIso(), createdBy: currentRole().person, ownerScope: currentRole().id, seed: Math.floor(Math.random() * 1e6) };
    if (adjust) copy = adjust(copy);
    set({ ...state, announcements: [copy, ...state.announcements], audit: [audit('Duplicated', copy, `From “${a.name}”`), ...state.audit] });
    return copy;
  },

  remove(id: string) {
    const a = state.announcements.find((x) => x.id === id); // Only drafts and scheduled announcements (not yet seen by anyone) can be deleted.
    if (!a) return; const eff = effectiveStatus(a); if (eff !== 'draft' && eff !== 'scheduled') return;
    set({ ...state, announcements: state.announcements.filter((x) => x.id !== id), audit: [audit(eff === 'draft' ? 'Deleted draft' : 'Deleted scheduled announcement', a), ...state.audit] });
  },

  saveTemplate(t: NotificationTemplate) {
    const exists = state.templates.some((x) => x.id === t.id);
    set({ ...state, templates: exists ? state.templates.map((x) => (x.id === t.id ? t : x)) : [...state.templates, t], audit: [audit(exists ? 'Template edited' : 'Template created', t), ...state.audit] });
  },
  templateFrom(a: Announcement, name: string, description: string) {
    const t: NotificationTemplate = {
      id: uid('tpl'), name, category: 'Announcement', severity: a.priority === 'critical' ? 'Critical' : a.priority === 'high' ? 'High' : a.priority === 'low' ? 'Low' : 'Mid',
      channels: [a.channels.banner && 'banner', a.channels.push.enabled && 'push', a.channels.inbox.enabled && 'inbox', a.channels.sms.enabled && 'sms', a.channels.email.enabled && 'email'].filter(Boolean) as NotificationTemplate['channels'],
      annType: a.type, description, builtIn: false, forceSend: a.channels.forceSend, triggerIds: [], updatedAt: nowIso(),
      preset: { title: a.title, message: a.message, appearance: a.appearance, priority: a.priority, category: a.category, primaryAction: a.primaryAction, behavior: a.behavior },
    };
    actions.saveTemplate(t);
    return t;
  },
  deleteTemplate(id: string) {
    const t = state.templates.find((x) => x.id === id); if (!t || t.builtIn) return;
    set({ ...state, templates: state.templates.filter((x) => x.id !== id), audit: [audit('Template deleted', t), ...state.audit] });
  },

  saveTrigger(t: Trigger) {
    const exists = state.triggers.some((x) => x.id === t.id);
    const next = { ...t, updatedAt: nowIso() };
    set({ ...state, triggers: exists ? state.triggers.map((x) => (x.id === t.id ? next : x)) : [...state.triggers, next], audit: [audit(exists ? 'Trigger edited' : 'Trigger created', t), ...state.audit] });
  },
  toggleTrigger(id: string) {
    const t = state.triggers.find((x) => x.id === id); if (!t) return;
    const next = { ...t, active: !t.active, updatedAt: nowIso() };
    set({ ...state, triggers: state.triggers.map((x) => (x.id === id ? next : x)), audit: [audit(next.active ? 'Trigger activated' : 'Trigger deactivated', t), ...state.audit], logs: [log({ source: 'trigger', sourceId: id, sourceName: t.name, event: next.active ? 'trigger.enabled' : 'trigger.disabled', status: next.active ? 'resolved' : 'skipped', reason: next.active ? 'Trigger will run on its next schedule.' : 'Trigger will not run until re-activated.' }), ...state.logs] });
  },
  runTrigger(id: string, matched: number) {
    const t = state.triggers.find((x) => x.id === id); if (!t) return;
    const dup = Math.round(matched * 0.6);
    set({
      ...state,
      triggers: state.triggers.map((x) => (x.id === id ? { ...x, lastRunAt: nowIso() } : x)),
      logs: [
        log({ source: 'trigger', sourceId: id, sourceName: t.name, event: 'notification.send', status: 'sent', reason: `${matched - dup} delivered (test run, simulated).` }),
        log({ source: 'trigger', sourceId: id, sourceName: t.name, event: 'notification.send', status: 'deduplicated', reason: `${dup} skipped inside the ${t.dedup.windowDays}-day dedup window (simulated).` }),
        log({ source: 'trigger', sourceId: id, sourceName: t.name, event: 'trigger.run', status: 'resolved', reason: `Manual run: matched ${matched} records (simulated).`, trace: [`Recipients via ${t.recipients.fieldPath}`] }),
        ...state.logs,
      ],
      audit: [audit('Trigger run manually', t), ...state.audit],
    });
  },

  saveAudience(name: string, audience: Audience) {
    const s: SavedAudience = { id: uid('aud'), name, audience: structuredClone(audience), createdBy: currentRole().person, updatedAt: nowIso() };
    set({ ...state, savedAudiences: [s, ...state.savedAudiences], audit: [audit('Audience saved', s), ...state.audit] });
    return s;
  },
  deleteAudience(id: string) {
    const s = state.savedAudiences.find((x) => x.id === id); if (!s) return;
    set({ ...state, savedAudiences: state.savedAudiences.filter((x) => x.id !== id), audit: [audit('Audience deleted', s), ...state.audit] });
  },
  saveAppearance(name: string, appearance: Appearance) {
    const p: AppearancePreset = { id: uid('ap'), name, appearance: structuredClone(appearance) };
    set({ ...state, appearancePresets: [p, ...state.appearancePresets], audit: [audit('Appearance preset saved', p), ...state.audit] });
  },
  deleteAppearance(id: string) {
    const p = state.appearancePresets.find((x) => x.id === id); if (!p) return;
    set({ ...state, appearancePresets: state.appearancePresets.filter((x) => x.id !== id) });
  },

  updateSettings(patch: Partial<ModuleSettings>, what: string) {
    set({ ...state, settings: { ...state.settings, ...patch }, audit: [audit('Settings changed', { name: 'Notification settings', id: 'settings' }, what), ...state.audit] });
  },
  switchRole(roleId: ModuleSettings['roleId']) {
    set({ ...state, settings: { ...state.settings, roleId } });
  },

  reset() { set(seedState()); },
};
