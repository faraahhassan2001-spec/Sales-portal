// Notifications module root. Sub-pages map to sidebar items; Announcements is
// one notification type, built on the shared templates / triggers / logs.
import React, { useEffect, useRef, useState } from 'react';
import type { AnnType, Announcement } from './types';
import { useNotif, getState } from './store';
import { newAnnouncement } from './seed';
import { AnnouncementsList } from './announcements-list';
import { AnnouncementDetail } from './announcement-detail';
import { Composer } from './composer';
import { TemplatesPage, TriggersPage } from './templates-triggers';
import { LogsPage, SettingsPage } from './logs-settings';
import { Empty, Button } from './ui';
import type { Crumb } from '../header';

export const NOTIFICATION_PAGES = ['Announcements', 'Notification Templates', 'Triggers', 'Execution Logs', 'Notification Settings'] as const;
export const NOTIFICATION_DESCRIPTIONS: Record<string, string> = {
  Announcements: 'Notifications · Create, target, schedule and track announcements in the dealer app.',
  'Notification Templates': 'Notifications · Shared templates, saved audiences and looks.',
  Triggers: 'Notifications · When templates are sent automatically, and to whom.',
  'Execution Logs': 'Notifications · Why every delivery was sent, skipped, cleared or failed.',
  'Notification Settings': 'Notifications · Approvals, roles, quiet screens and integration status.',
};

type View = { kind: 'list' } | { kind: 'detail'; id: string } | { kind: 'compose'; id: string; isNew: boolean };

export function NotificationsModule({ page, onNavigate, onCrumbs }: { page: string; onNavigate: (page: string) => void; onCrumbs?: (crumbs: Crumb[] | null) => void }) {
  const st = useNotif();
  const [view, setView] = useState<View>({ kind: 'list' });

  // Header breadcrumb: Announcements / <record>, the first crumb returns to the list.
  const recordName = view.kind === 'list' ? '' : st.announcements.find((x) => x.id === view.id)?.name;
  const crumbKey = page === 'Announcements' && view.kind !== 'list' ? `${view.kind}:${view.id}:${recordName ?? ''}` : '';
  useEffect(() => {
    if (!onCrumbs) return;
    if (!crumbKey) { onCrumbs(null); return; }
    const label = view.kind === 'compose' && view.isNew && !recordName ? 'New' : recordName || 'Untitled';
    onCrumbs([{ label: 'Announcements', onClick: () => setView({ kind: 'list' }) }, { label }]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [crumbKey]);
  useEffect(() => () => onCrumbs?.(null), []); // eslint-disable-line react-hooks/exhaustive-deps
  const [draft, setDraft] = useState<ReturnType<typeof newAnnouncement> | null>(null);
  const [triggerFocus, setTriggerFocus] = useState<string | null>(null);
  // Sidebar clicks return to the page's main view; in-module jumps keep their target.
  const keepView = useRef(false);
  const lastPage = useRef(page);
  useEffect(() => {
    if (lastPage.current === page) return;
    lastPage.current = page;
    if (keepView.current) { keepView.current = false; return; }
    setView({ kind: 'list' });
    if (page !== 'Triggers') setTriggerFocus(null);
  }, [page]);

  function startNew(type: AnnType = 'general', templateId?: string) {
    const a = newAnnouncement(type);
    if (templateId) {
      const t = getState().templates.find((x) => x.id === templateId);
      if (t) Object.assign(a, { templateId, ...(t.preset ?? {}), behavior: { ...a.behavior, ...(t.preset?.behavior ?? {}) } });
    }
    setDraft(a);
    setView({ kind: 'compose', id: a.id, isNew: true });
    if (page !== 'Announcements') { keepView.current = true; onNavigate('Announcements'); }
  }
  /** Duplicates open unsaved in the composer, like a new announcement. */
  const openCopy = (c: Announcement) => { setDraft(c); setView({ kind: 'compose', id: c.id, isNew: true }); };
  const goTrigger = (id: string) => { setTriggerFocus(id); keepView.current = true; onNavigate('Triggers'); };

  if (page === 'Notification Templates') return <TemplatesPage onUse={(t, id) => startNew(t, id)} />;
  if (page === 'Triggers') return <TriggersPage key={triggerFocus ?? 'list'} focusId={triggerFocus} onClearFocus={() => setTriggerFocus(null)} />;
  if (page === 'Execution Logs') return <LogsPage />;
  if (page === 'Notification Settings') return <SettingsPage />;

  if (view.kind === 'compose') {
    const existing = getState().announcements.find((x) => x.id === view.id);
    const initial = existing ?? (draft && draft.id === view.id ? draft : null);
    if (!initial) return <Empty title="Draft not found" action={<Button onClick={() => setView({ kind: 'list' })}>Back</Button>} />;
    return <Composer key={view.id} initial={structuredClone(initial)} isNew={view.isNew && !existing} onClose={() => setView({ kind: 'list' })} onOpenDetail={(id) => setView({ kind: 'detail', id })} onGoTrigger={goTrigger} />;
  }
  if (view.kind === 'detail') return <AnnouncementDetail id={view.id} onDuplicate={openCopy} onBack={() => setView({ kind: 'list' })} onEdit={(id) => setView({ kind: 'compose', id, isNew: false })} onOpen={(id) => setView({ kind: 'detail', id })} />;
  return <AnnouncementsList onDuplicate={openCopy} onNew={(t) => startNew(t)} onOpen={(id) => setView({ kind: 'detail', id })} onEdit={(id) => setView({ kind: 'compose', id, isNew: false })} />;
}
