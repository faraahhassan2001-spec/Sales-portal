// Interactive mobile simulator used for previewing announcements in the Portal.
// It does not touch the real app: it reproduces its surfaces for review.
import React, { useEffect, useMemo, useState } from 'react';
import {
  Wallet, Smartphone, RefreshCw, Package, MapPin, Home, Inbox, User, ChevronLeft, FileText, Signal, Wifi,
  BatteryFull, X, CircleCheck, MessageSquare, ExternalLink, Headphones,
} from 'lucide-react';
import type { Announcement, DirUser, Lang } from './types';
import {
  resolveText, pickLang, paletteFor, maintenanceWindow, localToUtc, fmtTime, windowOf, DAY, HOUR,
} from './engine';
import { AFTER_DISMISS_META, linkLabel, DOCUMENTS, placementLabel } from './catalog';
import { AnnIcon, RichText, cx } from './ui';

export type Surface = 'inapp' | 'push' | 'inbox' | 'sms';

const T = {
  en: { hi: 'Good evening', wallet: 'Wallet balance', activate: 'Activate', reload: 'E-Reload', orders: 'Orders', visits: 'Visits', recent: 'Recent orders', home: 'Home', inbox: 'Inbox', profile: 'Profile', back: 'Back', notifs: 'Notifications', now: 'now', confirm: 'Confirm', earlier: 'Earlier', center: 'Announcement Center', overdue: 'Overdue' },
  ar: { hi: 'مساء الخير', wallet: 'رصيد المحفظة', activate: 'تفعيل', reload: 'شحن', orders: 'الطلبات', visits: 'الزيارات', recent: 'أحدث الطلبات', home: 'الرئيسية', inbox: 'الوارد', profile: 'حسابي', back: 'رجوع', notifs: 'الإشعارات', now: 'الآن', confirm: 'تأكيد', earlier: 'سابقًا', center: 'مركز الإعلانات', overdue: 'متأخر' },
};

export interface Visibility { visible: boolean; reason: string; overdue: boolean }

export function visibilityAt(a: Announcement, user: DirUser, at: number): Visibility {
  const tz = a.schedule.timezone;
  if (a.type === 'maintenance') {
    const w = maintenanceWindow(a);
    if (!w) return { visible: false, reason: 'Set the maintenance window to preview.', overdue: false };
    if (at < w.show) return { visible: false, reason: `Hidden until ${fmtTime(w.show, tz)} (${a.maintenance.hoursBefore} h before maintenance).`, overdue: false };
    if (at >= w.end) return { visible: false, reason: `Removed automatically at ${fmtTime(w.end, tz)} when maintenance ended.`, overdue: false };
    return { visible: true, reason: at >= w.start ? 'Maintenance in progress; banner stays until it ends.' : 'Counting down to maintenance.', overdue: false };
  }
  if (a.type === 'password_expiry') {
    const left = Date.parse(user.passwordExpiry) - at;
    if (left <= 0) return { visible: false, reason: 'Password expired: the record date was reached, so the banner ended.', overdue: false };
    if (left > a.password.daysBefore * DAY) return { visible: false, reason: `Appears ${a.password.daysBefore} days before this user’s expiry.`, overdue: false };
    return { visible: true, reason: 'Inside the reminder window. Countdown is kept live by the app.', overdue: false };
  }
  const w = windowOf(a);
  if (w.start !== null && at < w.start && a.schedule.mode === 'scheduled') return { visible: false, reason: 'Before the scheduled start.', overdue: false };
  if (w.end !== null && at > w.end) return { visible: false, reason: 'After the end date: expired.', overdue: false };
  const due = a.type === 'policy' ? localToUtc(a.policy.dueBy, tz) : null;
  const overdue = !!(due && at > due && a.policy.requiresAck);
  return { visible: true, reason: overdue ? 'Past the due date and not acknowledged.' : 'Live for this user.', overdue };
}

export function moments(a: Announcement, user: DirUser, now: number): { label: string; at: number }[] {
  if (a.type === 'maintenance') {
    const w = maintenanceWindow(a);
    if (!w) return [{ label: 'Now', at: now }];
    return [
      { label: 'Before window', at: w.show - HOUR },
      { label: 'Window opens', at: w.show + 60000 },
      { label: '1 h to go', at: w.start - HOUR + 60000 },
      { label: 'In progress', at: w.start + 30 * 60000 },
      { label: 'After end', at: w.end + 60000 },
    ];
  }
  if (a.type === 'password_expiry') {
    const exp = Date.parse(user.passwordExpiry);
    return [
      { label: `${a.password.daysBefore} days left`, at: exp - a.password.daysBefore * DAY + HOUR },
      { label: '2 days left', at: exp - 2 * DAY + HOUR },
      { label: 'Last day', at: exp - 10 * HOUR },
      { label: 'Expired', at: exp + HOUR },
    ];
  }
  const w = windowOf(a);
  const out = [{ label: 'Now', at: now }];
  if (a.schedule.mode === 'scheduled' && w.start && w.start > now) out.push({ label: 'At start', at: w.start + 60000 });
  if (a.type === 'policy') { const due = localToUtc(a.policy.dueBy, a.schedule.timezone); if (due) out.push({ label: 'Past due', at: due + HOUR }); }
  if (w.end) out.push({ label: 'After end', at: w.end + 60000 });
  return out;
}

interface Props {
  a: Announcement;
  user: DirUser;
  lang: Lang;
  dark: boolean;
  at: number;
  surface: Surface;
  placement: string;
  scale?: number;
}

export function PhonePreview({ a, user, lang, dark, at, surface, placement, scale = 1 }: Props) {
  const [dismissed, setDismissed] = useState(false);
  const [sheet, setSheet] = useState<null | 'details' | 'ack' | 'doc'>(null);
  const [screen, setScreen] = useState<string | null>(null);
  const [acked, setAcked] = useState(false);
  const [checked, setChecked] = useState(false);
  const [cleared, setCleared] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Reset interactions when the configuration or simulated moment changes.
  const resetKey = `${a.id}|${a.appearance.format}|${a.behavior.dismissal}|${at}|${surface}|${placement}|${a.primaryAction.kind}`;
  useEffect(() => { setDismissed(false); setSheet(null); setScreen(null); setAcked(false); setChecked(false); setCleared(null); setToast(null); }, [resetKey]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 3200); return () => clearTimeout(t); }, [toast]);

  const t = T[lang];
  const ctx = { a, user, now: at };
  const R = (s: string) => resolveText(s, ctx);
  const title = pickLang(a.title, lang);
  const message = pickLang(a.message, lang);
  const vis = visibilityAt(a, user, at);
  const pal = paletteFor(a, dark, vis.overdue && a.policy.afterDue === 'overdue_style');
  const rtl = lang === 'ar';
  const fallback = title.fallback || message.fallback;

  const C = dark
    ? { bg: '#0B0F17', card: '#161C27', ink: '#E8EDF5', ink2: '#9AA6B8', line: '#232B39', brand: '#4BA3EC', tab: '#111722' }
    : { bg: '#F2F4F8', card: '#FFFFFF', ink: '#0B1530', ink2: '#5B6578', line: '#E4E8EF', brand: '#0072CE', tab: '#FFFFFF' };

  const act = a.primaryAction;
  const actLabel = pickLang(act.label, lang).text;
  const showAnn = vis.visible && !dismissed && !acked && !cleared && surface === 'inapp';
  const canDismiss = a.behavior.dismissal === 'dismissible';

  function onAction() {
    switch (act.kind) {
      case 'details': setSheet('details'); break;
      case 'acknowledge': setSheet('ack'); break;
      case 'document': setSheet('doc'); break;
      case 'screen': case 'change_password': setScreen(linkLabel(act.kind === 'change_password' ? 'change_password' : act.linkType)); break;
      case 'url': setToast(`Opens ${act.url || 'the link'} in the browser`); break;
      case 'support': setToast('Opens the in-app support chat'); break;
      default: break;
    }
    if (a.type === 'policy' && act.kind !== 'acknowledge') setSheet('ack');
  }
  function closeScreen() {
    setScreen(null);
    if ((a.type === 'new_feature' && a.feature.clearWhenTried) || a.behavior.clearOnTap) { setCleared('Cleared after the button was tapped.'); }
  }
  function dismiss() {
    setDismissed(true);
    setToast(`Dismissed · ${AFTER_DISMISS_META[a.behavior.afterDismiss]}${a.behavior.afterDismiss === 'after_hours' ? ` (${a.behavior.reappearHours} h)` : ''}`);
  }
  function confirmAck() {
    setSheet(null); setAcked(true);
    setToast(`Acknowledged · v${a.policy.version} recorded at ${fmtTime(at, a.schedule.timezone)}`);
  }

  const annBody = (opts: { big?: boolean } = {}) => (
    <div className="flex items-start gap-2.5">
      <span className="mt-[1px] inline-flex size-[28px] shrink-0 items-center justify-center rounded-full" style={{ background: pal.fg === '#FFFFFF' || pal.fg === '#ffffff' ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.06)' }}>
        <AnnIcon name={a.appearance.icon} size={15} color={pal.accent === '#FFFFFF' ? pal.fg : pal.accent} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <p className={cx('font-bold leading-tight', opts.big ? 'text-[17px]' : 'text-[13px]')} style={{ color: pal.fg }}>{R(title.text) || 'Title'}</p>
          {vis.overdue && <span className="rounded-full bg-white/90 px-1.5 text-[9px] font-bold text-[#B42318]">{t.overdue}</span>}
        </div>
        <p className={cx('mt-0.5 leading-snug', opts.big ? 'text-[13px]' : 'text-[11.5px]')} style={{ color: pal.sub }}>{R(message.text) || 'Message'}</p>
        {act.kind !== 'none' && (
          <button onClick={onAction} className="mt-2 rounded-full px-3 py-1 text-[11px] font-bold transition-transform active:scale-95" style={{ background: pal.btnBg, color: pal.btnFg }}>
            {actLabel || 'Button'}
          </button>
        )}
      </div>
      {canDismiss && (
        <button aria-label="Dismiss" onClick={dismiss} className="-m-1 inline-flex size-[24px] shrink-0 items-center justify-center rounded-full" style={{ color: pal.sub }}><X size={14} /></button>
      )}
    </div>
  );

  const bannerLike = (inFeed = false) => (
    <div className={cx('lp-rise rounded-[14px] p-3', inFeed && 'shadow-sm')} style={{ background: pal.bg }}>
      {inFeed && a.appearance.imageUrl && <img src={a.appearance.imageUrl} alt="" className="mb-2 h-[84px] w-full rounded-[10px] object-cover" />}
      {annBody()}
    </div>
  );

  const fmt = a.appearance.format;
  const placeIsCenter = placement === 'announcement_center';
  const featurePage = ['e_reload', 'orders', 'commission'].includes(placement);

  const homeContent = (
    <>
      {showAnn && !placeIsCenter && (fmt === 'banner' || ((fmt === 'card') && placement === 'home_top')) && <div className="mb-3">{bannerLike(fmt === 'card')}</div>}
      <div className="rounded-[14px] p-3.5" style={{ background: C.brand, color: '#fff' }}>
        <div className="flex items-center gap-1.5 text-[10.5px] opacity-85"><Wallet size={12} />{t.wallet}</div>
        <p className="mt-1 text-[20px] font-bold tracking-tight">SAR 12,480.50</p>
      </div>
      <div className="mt-3 grid grid-cols-4 gap-2">
        {[{ i: Smartphone, l: t.activate }, { i: RefreshCw, l: t.reload }, { i: Package, l: t.orders }, { i: MapPin, l: t.visits }].map(({ i: I, l }) => (
          <div key={l} className="flex flex-col items-center gap-1 rounded-[12px] py-2.5" style={{ background: C.card }}>
            <I size={16} color={C.brand} />
            <span className="text-[9.5px]" style={{ color: C.ink2 }}>{l}</span>
          </div>
        ))}
      </div>
      {showAnn && fmt === 'card' && placement !== 'home_top' && <div className="mt-3">{bannerLike(true)}</div>}
      <p className="mb-1.5 mt-3.5 text-[11px] font-semibold" style={{ color: C.ink }}>{t.recent}</p>
      <div className="overflow-hidden rounded-[12px]" style={{ background: C.card }}>
        {['#A-20931 · 5G Router', '#A-20927 · Postpaid 120', '#A-20911 · Prepaid SIM'].map((o, i) => (
          <div key={o} className="flex items-center justify-between px-3 py-2.5 text-[10.5px]" style={{ borderTop: i ? `1px solid ${C.line}` : undefined, color: C.ink }}>
            <span>{o}</span><span style={{ color: C.ink2 }}>{['Delivered', 'Active', 'Pending'][i]}</span>
          </div>
        ))}
      </div>
    </>
  );

  const centerContent = (
    <>
      <p className="mb-2 text-[13px] font-bold" style={{ color: C.ink }}>{t.center}</p>
      {vis.visible && !cleared ? <div className="mb-2">{bannerLike(true)}</div> : null}
      {['Q3 targets recap', 'Holiday store hours'].map((x) => (
        <div key={x} className="mb-2 rounded-[12px] p-3 text-[11px]" style={{ background: C.card, color: C.ink2 }}>{x}</div>
      ))}
    </>
  );

  const pushView = (
    <div className="flex h-full flex-col items-center px-3 pt-10" style={{ background: dark ? '#05070c' : '#1c2740' }}>
      <p className="text-[46px] font-light text-white tabular-nums">{fmtTime(at, a.schedule.timezone)}</p>
      <p className="text-[11px] text-white/70">{new Date(at).toDateString()}</p>
      {a.channels.push.enabled ? (
        <div className="lp-rise mt-6 w-full rounded-[16px] bg-white/90 p-3 text-[#0b1530] backdrop-blur" dir={rtl ? 'rtl' : 'ltr'}>
          <div className="flex items-center gap-2 text-[10px] text-[#5b6578]"><span className="inline-flex size-[18px] items-center justify-center rounded-[5px] bg-[#0072CE] text-[8px] font-bold text-white">SP</span>SalesPoint · {t.now}</div>
          <p className="mt-1.5 text-[12.5px] font-semibold">{R(pickLang(a.channels.push.title, lang).text) || 'Push title'}</p>
          <p className="text-[11.5px] leading-snug text-[#2c3650]">{R(pickLang(a.channels.push.body, lang).text)}</p>
        </div>
      ) : <p className="mt-10 px-6 text-center text-[11.5px] text-white/70">Push is off for this announcement.</p>}
    </div>
  );

  const inboxView = (
    <div className="px-3 pt-2">
      <p className="mb-2 text-[13px] font-bold" style={{ color: C.ink }}>{t.notifs}</p>
      {a.channels.inbox.enabled ? (
        <button onClick={() => setSheet('details')} className="w-full rounded-[12px] p-3 text-start" style={{ background: C.card }}>
          <div className="flex items-center gap-2"><span className="size-2 rounded-full" style={{ background: C.brand }} /><p className="text-[12px] font-semibold" style={{ color: C.ink }}>{R(pickLang(a.channels.inbox.title, lang).text) || 'Inbox title'}</p></div>
          <p className="mt-1 text-[11px] leading-snug" style={{ color: C.ink2 }}>{R(pickLang(a.channels.inbox.summary, lang).text)}</p>
          <p className="mt-1.5 text-[9.5px]" style={{ color: C.ink2 }}>{t.now} · stays after the banner ends</p>
        </button>
      ) : <p className="rounded-[12px] p-4 text-center text-[11px]" style={{ background: C.card, color: C.ink2 }}>App Inbox copy is off.</p>}
      <p className="mb-1.5 mt-3 text-[10.5px] font-semibold" style={{ color: C.ink2 }}>{t.earlier}</p>
      {['Commission statement ready', 'Order #A-20931 delivered'].map((x) => (
        <div key={x} className="mb-2 rounded-[12px] p-3 text-[11px]" style={{ background: C.card, color: C.ink2 }}>{x}</div>
      ))}
    </div>
  );

  const smsView = (
    <div className="px-3 pt-3">
      <p className="mb-3 text-center text-[11px] font-semibold" style={{ color: C.ink2 }}>SalesPoint</p>
      {a.channels.sms.enabled ? (
        <div className="lp-rise max-w-[85%] rounded-[16px] rounded-bl-[4px] px-3 py-2 text-[11.5px] leading-snug" style={{ background: C.card, color: C.ink }}>{R(pickLang(a.channels.sms.text, lang).text) || 'SMS text'}</div>
      ) : <p className="text-center text-[11px]" style={{ color: C.ink2 }}>SMS is off for this announcement.</p>}
    </div>
  );

  const appHeader = (
    <div className="flex items-center justify-between px-4 pb-2 pt-1">
      <div>
        <p className="text-[10px]" style={{ color: C.ink2 }}>{t.hi},</p>
        <p className="text-[14px] font-bold" style={{ color: C.ink }}>{user.firstName}</p>
      </div>
      <span className="inline-flex size-[30px] items-center justify-center rounded-full text-[11px] font-bold text-white" style={{ background: C.brand }}>{user.firstName[0]}</span>
    </div>
  );

  const body = surface === 'push' ? pushView : surface === 'inbox' ? inboxView : surface === 'sms' ? smsView : (
    <>
      {appHeader}
      <div className="lp-scroll h-[calc(100%-118px)] overflow-y-auto px-4 pb-4">
        {placeIsCenter ? centerContent : featurePage ? (
          <>
            {showAnn && (fmt === 'banner' || fmt === 'card') && <div className="mb-3">{bannerLike(fmt === 'card')}</div>}
            <p className="mb-2 text-[13px] font-bold" style={{ color: C.ink }}>{placementLabel(placement)}</p>
            {[0, 1, 2].map((i) => <div key={i} className="mb-2 h-[58px] rounded-[12px]" style={{ background: C.card }} />)}
          </>
        ) : homeContent}
      </div>
      <div className="absolute inset-x-0 bottom-0 flex h-[54px] items-center justify-around border-t pb-2" style={{ background: C.tab, borderColor: C.line }}>
        {[{ i: Home, l: t.home, on: true }, { i: Package, l: t.orders }, { i: Inbox, l: t.inbox }, { i: User, l: t.profile }].map(({ i: I, l, on }) => (
          <div key={l} className="flex flex-col items-center gap-0.5"><I size={16} color={on ? C.brand : C.ink2} /><span className="text-[9px]" style={{ color: on ? C.brand : C.ink2 }}>{l}</span></div>
        ))}
      </div>
    </>
  );

  const overlayFormats = surface === 'inapp' && showAnn && !placeIsCenter && (fmt === 'popup' || fmt === 'bottom_sheet' || fmt === 'fullscreen');
  const policyBody = a.type === 'policy' ? pickLang(a.policy.body, lang).text : pickLang(a.details, lang).text;
  const doc = DOCUMENTS.find((d) => d.id === act.documentId);

  return (
    <div style={{ width: 300 * scale, height: 612 * scale }} className="shrink-0">
      <div style={{ transform: `scale(${scale})`, transformOrigin: 'top left' }} className="relative h-[612px] w-[300px] rounded-[44px] bg-[#0a0f1a] p-[10px] shadow-[0_18px_40px_rgba(0,11,37,0.28)]">
        <div className="relative h-full w-full overflow-hidden rounded-[35px]" style={{ background: surface === 'push' ? '#000' : C.bg }} dir={rtl ? 'rtl' : 'ltr'}>
          <div className="relative z-20 flex h-[34px] items-center justify-between px-6 text-[10.5px] font-semibold" style={{ color: surface === 'push' ? '#fff' : C.ink }} dir="ltr">
            <span className="tabular-nums">{fmtTime(at, a.schedule.timezone)}</span>
            <span className="absolute left-1/2 top-[8px] h-[18px] w-[78px] -translate-x-1/2 rounded-full bg-[#0a0f1a]" />
            <span className="flex items-center gap-1"><Signal size={11} /><Wifi size={11} /><BatteryFull size={13} /></span>
          </div>
          <div className={cx('absolute inset-x-0 bottom-0', surface === 'push' ? 'top-0' : 'top-[34px]')}>{body}</div>

          {overlayFormats && fmt !== 'fullscreen' && <div className="absolute inset-0 z-30 bg-black/45" />}
          {overlayFormats && fmt === 'popup' && (
            <div className="lp-pop absolute inset-x-5 top-1/2 z-40 -translate-y-1/2 rounded-[18px] p-4 shadow-xl" style={{ background: pal.bg }}>{annBody({ big: true })}</div>
          )}
          {overlayFormats && fmt === 'bottom_sheet' && (
            <div className="lp-sheet absolute inset-x-0 bottom-0 z-40 rounded-t-[22px] p-4 pb-7" style={{ background: pal.bg }}>
              <div className="mx-auto mb-3 h-[4px] w-[36px] rounded-full bg-black/15" />{annBody({ big: true })}
            </div>
          )}
          {overlayFormats && fmt === 'fullscreen' && (
            <div className="lp-pop absolute inset-0 z-40 flex flex-col justify-center px-6" style={{ background: pal.bg }}>
              {a.appearance.imageUrl && <img src={a.appearance.imageUrl} alt="" className="mb-5 h-[140px] w-full rounded-[16px] object-cover" />}
              {annBody({ big: true })}
            </div>
          )}

          {screen && (
            <div className="lp-rise absolute inset-x-0 bottom-0 top-[34px] z-50 flex flex-col" style={{ background: C.bg }}>
              <div className="flex items-center gap-2 px-3 py-2.5" style={{ color: C.ink }}>
                <button onClick={closeScreen} aria-label={t.back} className="inline-flex size-[28px] items-center justify-center rounded-full" style={{ background: C.card }}><ChevronLeft size={15} className={rtl ? 'rotate-180' : ''} /></button>
                <p className="text-[13px] font-bold">{screen}</p>
              </div>
              <div className="px-4">
                <div className="rounded-[12px] p-4 text-[11px] leading-relaxed" style={{ background: C.card, color: C.ink2 }}>
                  Simulated destination screen (Link Type). The real app opens “{screen}” here.
                </div>
                {[0, 1, 2].map((i) => <div key={i} className="mt-2 h-[48px] rounded-[12px]" style={{ background: C.card }} />)}
              </div>
            </div>
          )}

          {sheet && (
            <>
              <div className="absolute inset-0 z-[60] bg-black/45" onClick={() => setSheet(null)} />
              <div className="lp-sheet absolute inset-x-0 bottom-0 z-[61] max-h-[78%] overflow-y-auto rounded-t-[22px] p-4 pb-6" style={{ background: C.card, color: C.ink }}>
                <div className="mx-auto mb-3 h-[4px] w-[36px] rounded-full" style={{ background: C.line }} />
                {sheet === 'doc' ? (
                  <div className="flex items-center gap-3 rounded-[12px] p-3" style={{ background: C.bg }}>
                    <FileText size={22} color={C.brand} />
                    <div><p className="text-[12px] font-semibold">{doc?.name ?? 'Document'}</p><p className="text-[10.5px]" style={{ color: C.ink2 }}>{doc?.size ?? ''} · opens in the PDF viewer</p></div>
                  </div>
                ) : sheet === 'details' ? (
                  <>
                    <p className="mb-2 text-[14px] font-bold">{R(title.text)}</p>
                    <RichText text={R(pickLang(a.details, lang).text || pickLang(a.channels.inbox.summary, lang).text || message.text)} className="space-y-1 text-[11.5px] leading-relaxed" />
                  </>
                ) : (
                  <>
                    <p className="text-[14px] font-bold">{R(title.text)}</p>
                    <p className="mb-2 text-[10.5px]" style={{ color: C.ink2 }}>Version v{a.policy.version}</p>
                    <RichText text={R(policyBody || 'Policy text')} className="space-y-1 text-[11.5px] leading-relaxed" />
                    {a.policy.requiresAck && (
                      <>
                        <label className="mt-3 flex items-start gap-2 text-[11.5px]">
                          <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} className="mt-0.5 accent-[#0072CE]" />
                          {R(pickLang(a.policy.checkboxText, lang).text)}
                        </label>
                        <button disabled={!checked} onClick={confirmAck} className="mt-3 w-full rounded-full py-2 text-[12px] font-bold text-white disabled:opacity-40" style={{ background: C.brand }}>
                          {pickLang(a.policy.buttonLabel, lang).text || t.confirm}
                        </button>
                      </>
                    )}
                  </>
                )}
              </div>
            </>
          )}

          {toast && (
            <div className="lp-rise absolute inset-x-4 bottom-[64px] z-[70] flex items-center gap-2 rounded-[12px] bg-[#0b1530]/95 px-3 py-2.5 text-[11px] text-white shadow-lg" dir="ltr">
              {acked ? <CircleCheck size={14} className="text-[#4ade80]" /> : act.kind === 'url' ? <ExternalLink size={14} /> : act.kind === 'support' ? <Headphones size={14} /> : <MessageSquare size={14} />}
              <span className="flex-1">{toast}</span>
              <button className="font-semibold text-[#7cc4f5]" onClick={() => { setDismissed(false); setAcked(false); setCleared(null); setToast(null); }}>Replay</button>
            </div>
          )}
          {cleared && !toast && (
            <div className="absolute inset-x-4 bottom-[64px] z-[70] flex items-center gap-2 rounded-[12px] bg-[#0b1530]/95 px-3 py-2.5 text-[11px] text-white" dir="ltr">
              <CircleCheck size={14} className="text-[#4ade80]" /><span className="flex-1">{cleared}</span>
              <button className="font-semibold text-[#7cc4f5]" onClick={() => setCleared(null)}>Replay</button>
            </div>
          )}
        </div>
      </div>
      {/* metadata for the host */}
      <span className="sr-only">{fallback ? 'Showing fallback language' : ''}</span>
    </div>
  );
}

export function usePreviewClock(offsetMs: number | null) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(t); }, []);
  return useMemo(() => (offsetMs === null ? now : offsetMs), [now, offsetMs]);
}
