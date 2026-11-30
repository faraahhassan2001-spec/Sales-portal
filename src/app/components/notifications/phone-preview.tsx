// Interactive mobile simulator used for previewing announcements in the Portal.
// It does not touch the real app: it reproduces its surfaces for review.
import React, { useEffect, useMemo, useState } from 'react';
import {
  Wallet, Smartphone, Home, User, ChevronLeft, ChevronRight, FileText, Signal, Wifi,
  BatteryFull, X, Pin, CircleCheck, MessageSquare, ExternalLink, Headphones,
  History, Boxes, ArrowLeftRight, ReceiptText, Ban, Printer, Gift, BarChart3, QrCode, Bell, LayoutGrid, Settings, MoreHorizontal,
} from 'lucide-react';
import type { Announcement, DirUser, Lang } from './types';
import {
  resolveText, pickLang, paletteFor, maintenanceWindow, localToUtc, fmtTime, windowOf, tzOffset, DAY, HOUR, channelTexts,
} from './engine';
import { AFTER_DISMISS_META, linkLabel, DOCUMENTS, placementLabel } from './catalog';
import { AnnIcon, RichText, cx } from './ui';

export type Surface = 'inapp' | 'push' | 'inbox' | 'sms' | 'email';

const T = {
  en: {
    hello: 'Hello', heroTitle: 'Unlock Your Potential', heroSub: 'Drive Sales, Expand Reach, Achieve Success', seeAll: 'See all',
    reload: 'E-Reload', eVoucher: 'E-Voucher', history: 'History', bundles: 'Bundle subs.', credit: 'Credit transfer', bill: 'Bill Payment', void: 'Void Voucher', reprint: 'Re-print Voucher', cvm: 'CVM offer',
    wallets: 'E-Wallets', shared: 'Shared', operator: 'Operator', manager: 'Manager name', custRecharge: 'Customer recharge', walletTopup: 'Wallet Topup', txHistory: 'Transaction History', analytics: 'Analytics',
    inboxMail: 'Inbox', toMe: 'to me', home: 'Home', services: 'Services', settings: 'Settings', profile: 'Profile', back: 'Back', notifs: 'Notifications', now: 'now', confirm: 'Confirm', earlier: 'Earlier', center: 'Announcement Center', overdue: 'Overdue',
  },
  ar: {
    hello: 'مرحبًا', heroTitle: 'أطلق إمكاناتك', heroSub: 'زد مبيعاتك، وسّع انتشارك، وحقق النجاح', seeAll: 'عرض الكل',
    reload: 'الشحن الإلكتروني', eVoucher: 'قسيمة إلكترونية', history: 'السجل', bundles: 'اشتراك الباقات', credit: 'تحويل رصيد', bill: 'دفع الفواتير', void: 'إلغاء قسيمة', reprint: 'إعادة طباعة', cvm: 'عروض CVM',
    wallets: 'المحافظ الإلكترونية', shared: 'مشتركة', operator: 'المشغّل', manager: 'اسم المدير', custRecharge: 'شحن عميل', walletTopup: 'تعبئة المحفظة', txHistory: 'سجل العمليات', analytics: 'التحليلات',
    inboxMail: 'البريد الوارد', toMe: 'إليّ', home: 'الرئيسية', services: 'الخدمات', settings: 'الإعدادات', profile: 'حسابي', back: 'رجوع', notifs: 'الإشعارات', now: 'الآن', confirm: 'تأكيد', earlier: 'سابقًا', center: 'مركز الإعلانات', overdue: 'متأخر',
  },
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
  const days = a.schedule.days;
  if (days && days.length < 7) {
    const dow = new Date(at + tzOffset(tz)).getUTCDay();
    const names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    if (!days.includes(dow)) return { visible: false, reason: `Hidden on ${names[dow]}: shows only on ${days.map((d) => names[d]).join(', ')}.`, overdue: false };
  }
  if (a.schedule.dailyHours && a.schedule.start && a.schedule.end) {
    const tf = a.schedule.start.split('T')[1] ?? '00:00';
    const tt = a.schedule.end.split('T')[1] ?? '23:59';
    const d = new Date(at + tzOffset(tz));
    const hm = `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
    if (tf < tt && (hm < tf || hm >= tt)) return { visible: false, reason: `Outside the daily hours: shows ${tf}–${tt}.`, overdue: false };
  }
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
  const [detailsPage, setDetailsPage] = useState(false);
  const [acked, setAcked] = useState(false);
  const [checked, setChecked] = useState(false);
  const [cleared, setCleared] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Reset interactions when the configuration or simulated moment changes.
  const resetKey = `${a.id}|${a.appearance.format}|${a.behavior.dismissal}|${at}|${surface}|${placement}|${a.primaryAction.kind}`;
  useEffect(() => { setDismissed(false); setSheet(null); setScreen(null); setDetailsPage(false); setAcked(false); setChecked(false); setCleared(null); setToast(null); }, [resetKey]);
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

  // SalesPoint dealer app palette (light blue canvas, white sections, round icon buttons).
  const C = dark
    ? { bg: '#0B1422', card: '#142033', ink: '#E8EEF7', ink2: '#9AA9BE', line: '#22324A', brand: '#4BA3EC', tab: '#172438', chip: '#1C2B42', teal: '#0E5A4D', tealIcon: '#3FC2A8', hero: '#0B4F9C' }
    : { bg: '#E7F0FA', card: '#FFFFFF', ink: '#0B1530', ink2: '#5B6578', line: '#E4E8EF', brand: '#0072CE', tab: '#FFFFFF', chip: '#F1F4F8', teal: '#0B6B5C', tealIcon: '#0E8F78', hero: '#0A5CB8' };

  const act = a.primaryAction;
  const actLabel = pickLang(act.label, lang).text;
  const showAnn = vis.visible && !dismissed && !acked && !cleared && surface === 'inapp';
  const canDismiss = a.behavior.dismissal === 'dismissible';

  function onAction() {
    switch (act.kind) {
      case 'details':
        if (act.detailsView === 'page') { if (act.linkType) setScreen(linkLabel(act.linkType)); else setDetailsPage(true); }
        else setSheet('details');
        break;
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
      {a.behavior.dismissal === 'pinned' && (
        // Pinned cards can't be closed; the pin shows why there is no ×.
        <span role="img" aria-label="Pinned" title="Pinned" className="-m-1 inline-flex size-[24px] shrink-0 items-center justify-center" style={{ color: pal.sub }}><Pin size={13} className="rotate-45" /></span>
      )}
    </div>
  );

  // 1px stroke in the style's own colour so light cards stand off the light page.
  const stroke = (() => {
    const hex = (pal.accent === '#FFFFFF' || pal.accent === '#ffffff' ? pal.fg : pal.accent).replace('#', '');
    if (!/^[0-9a-f]{6}$/i.test(hex)) return 'rgba(0,0,0,0.12)';
    const n = parseInt(hex, 16);
    const onDarkCard = pal.fg.toUpperCase() === '#FFFFFF';
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${onDarkCard ? 0.28 : 0.4})`;
  })();
  const bannerLike = (inFeed = false) => (
    <div className={cx('lp-rise rounded-[14px] p-3', inFeed && 'shadow-sm')} style={{ background: pal.bg, border: `1px solid ${stroke}` }}>
      {inFeed && a.appearance.imageUrl && <img src={a.appearance.imageUrl} alt="" className="mb-2 h-[84px] w-full rounded-[10px] object-cover" />}
      {annBody()}
    </div>
  );

  // The message is always a card pinned at the top of Home.
  const fmt = 'banner' as Announcement['appearance']['format'];
  const placeIsCenter = placement === 'announcement_center';
  const featurePage = ['e_reload', 'orders', 'commission'].includes(placement);

  const sectionHead = (label: string) => (
    <div className="mb-2.5 flex items-center justify-between">
      <p className="text-[12px] font-bold" style={{ color: C.ink }}>{label}</p>
      <span className="flex items-center gap-1.5 text-[10px] font-semibold" style={{ color: C.brand }}>
        <MoreHorizontal size={13} /><span className="h-[10px] w-px" style={{ background: C.line }} />{t.seeAll}<ChevronRight size={11} className={rtl ? 'rotate-180' : ''} />
      </span>
    </div>
  );
  const roundAction = (I: React.ComponentType<{ size?: number; color?: string }>, label: string, color: string) => (
    <div key={label} className="flex flex-col items-center gap-1">
      <span className="inline-flex size-[40px] items-center justify-center rounded-full" style={{ background: C.chip }}><I size={16} color={color} /></span>
      <span className="text-center text-[8.5px] leading-tight" style={{ color: C.ink }}>{label}</span>
    </div>
  );

  const homeContent = (
    <>
      {showAnn && !placeIsCenter && (fmt === 'banner' || ((fmt === 'card') && placement === 'home_top')) && <div className="mb-3">{bannerLike(fmt === 'card')}</div>}
      {/* promo hero */}
      <div className="relative overflow-hidden rounded-[12px] px-3.5 py-3.5 text-white" style={{ background: C.hero }}>
        <p className="text-[13px] font-bold">{t.heroTitle}</p>
        <p className="mt-1 max-w-[62%] text-[9.5px] leading-snug opacity-90">{t.heroSub}</p>
        <span className={cx('absolute -bottom-6 size-[96px] rounded-full bg-white/10', rtl ? '-left-4' : '-right-4')} />
        <span className={cx('absolute top-3 inline-flex size-[44px] items-center justify-center rounded-[12px] bg-white/15', rtl ? 'left-3' : 'right-3')}><Smartphone size={20} /></span>
        <div className="mt-3 flex gap-1"><span className="h-[3px] w-[12px] rounded-full bg-white" /><span className="h-[3px] w-[8px] rounded-full bg-white/50" /><span className="h-[3px] w-[8px] rounded-full bg-white/50" /></div>
      </div>
      {/* E-Reload */}
      <div className="mt-3 rounded-[12px] p-3" style={{ background: C.card }}>
        {sectionHead(t.reload)}
        <div className="grid grid-cols-4 gap-y-2.5">
          {[
            { i: Smartphone, l: t.eVoucher }, { i: History, l: t.history }, { i: Boxes, l: t.bundles }, { i: ArrowLeftRight, l: t.credit },
            { i: ReceiptText, l: t.bill }, { i: Ban, l: t.void }, { i: Printer, l: t.reprint }, { i: Gift, l: t.cvm },
          ].map(({ i, l }) => roundAction(i, l, C.brand))}
        </div>
      </div>
      {showAnn && fmt === 'card' && placement !== 'home_top' && <div className="mt-3">{bannerLike(true)}</div>}
      {/* E-Wallets */}
      <div className="mt-3 rounded-[12px] p-3" style={{ background: C.card }}>
        {sectionHead(t.wallets)}
        {[0, 1].map((k) => (
          <div key={k} className="mb-2 flex items-center justify-between rounded-[10px] px-3 py-2.5 text-white" style={{ background: C.teal }}>
            <div>
              <p className="flex items-center gap-1.5 text-[11px] font-bold">E-Voucher <span className="rounded-full bg-white/20 px-1.5 text-[8px] font-medium">{t.shared}</span></p>
              <p className="text-[8.5px] opacity-80">{t.operator}</p>
              <p className="text-[8.5px] opacity-80">{t.manager}</p>
            </div>
            <p className="text-[13px] font-bold tabular-nums" dir="ltr">456.789 <span className="text-[8px] font-medium opacity-80">USD</span></p>
          </div>
        ))}
        <div className="mt-1 grid grid-cols-4">
          {[{ i: User, l: t.custRecharge }, { i: Wallet, l: t.walletTopup }, { i: History, l: t.txHistory }, { i: BarChart3, l: t.analytics }].map(({ i, l }) => roundAction(i, l, C.tealIcon))}
        </div>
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
          <p className="mt-1.5 text-[12.5px] font-semibold">{R(pickLang(channelTexts(a).push.title, lang).text) || 'Push title'}</p>
          <p className="text-[11.5px] leading-snug text-[#2c3650]">{R(pickLang(channelTexts(a).push.body, lang).text)}</p>
        </div>
      ) : <p className="mt-10 px-6 text-center text-[11.5px] text-white/70">Push is off for this announcement.</p>}
    </div>
  );

  const inboxView = (
    <div className="px-3 pt-2">
      <p className="mb-2 text-[13px] font-bold" style={{ color: C.ink }}>{t.notifs}</p>
      {a.channels.inbox.enabled ? (
        <button onClick={() => setSheet('details')} className="w-full rounded-[12px] p-3 text-start" style={{ background: C.card }}>
          <div className="flex items-center gap-2"><span className="size-2 rounded-full" style={{ background: C.brand }} /><p className="text-[12px] font-semibold" style={{ color: C.ink }}>{R(pickLang(channelTexts(a).inbox.title, lang).text) || 'Inbox title'}</p></div>
          <p className="mt-1 text-[11px] leading-snug" style={{ color: C.ink2 }}>{R(pickLang(channelTexts(a).inbox.summary, lang).text)}</p>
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
        <div className="lp-rise max-w-[85%] rounded-[16px] rounded-bl-[4px] px-3 py-2 text-[11.5px] leading-snug" style={{ background: C.card, color: C.ink }}>{R(pickLang(channelTexts(a).sms.text, lang).text) || 'SMS text'}</div>
      ) : <p className="text-center text-[11px]" style={{ color: C.ink2 }}>SMS is off for this announcement.</p>}
    </div>
  );

  const iconBtn = (I: React.ComponentType<{ size?: number; color?: string }>, key: string, dot = false) => (
    <span key={key} className="relative inline-flex size-[28px] items-center justify-center rounded-full" style={{ background: C.card }}>
      <I size={13} color={C.brand} />
      {dot && <span className="absolute right-[6px] top-[5px] size-[5px] rounded-full bg-[#E5484D]" />}
    </span>
  );
  const appHeader = (
    <div className="flex items-center justify-between px-4 pb-2.5 pt-1">
      <div className="min-w-0">
        <p className="truncate text-[13px] font-bold" style={{ color: C.ink }}>{t.hello}{rtl ? '،' : ','} {user.firstName}</p>
        <p className="text-[9.5px] tabular-nums" style={{ color: C.ink2 }} dir="ltr">{user.msisdn}</p>
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        <span className="inline-flex h-[28px] items-center gap-1 rounded-full px-2" style={{ background: C.card }}>
          <span className="inline-flex size-[18px] items-center justify-center rounded-full text-[7px] font-bold text-white" style={{ background: C.brand }}>SP</span>
          <ArrowLeftRight size={11} color={C.ink2} />
        </span>
        {iconBtn(QrCode, 'qr')}
        {iconBtn(Bell, 'bell', true)}
      </div>
    </div>
  );

  const emailView = (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 px-3 py-2.5" style={{ color: C.ink }}>
        <ChevronLeft size={15} className={rtl ? 'rotate-180' : ''} />
        <p className="text-[12px] font-semibold">{t.inboxMail}</p>
      </div>
      {a.channels.email.enabled ? (
        <div className="lp-rise lp-scroll flex-1 overflow-y-auto px-4 pb-6">
          <p className="text-[15px] font-bold leading-snug" style={{ color: C.ink }}>{R(pickLang(channelTexts(a).email.subject, lang).text) || 'Email subject'}</p>
          <div className="mt-3 flex items-center gap-2.5">
            <span className="inline-flex size-[30px] shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white" style={{ background: C.brand }}>SP</span>
            <div className="min-w-0 text-[10.5px] leading-tight" dir="ltr">
              <p className="font-semibold" style={{ color: C.ink }}>SalesPoint</p>
              <p className="truncate" style={{ color: C.ink2 }}>no-reply@salespoint.lp · {t.toMe}</p>
            </div>
            <span className="ms-auto text-[9.5px]" style={{ color: C.ink2 }}>{fmtTime(at, a.schedule.timezone)}</span>
          </div>
          <div className="mt-4 rounded-[12px] p-3.5" style={{ background: C.card, color: C.ink }}>
            <RichText text={R(pickLang(channelTexts(a).email.body, lang).text || message.text)} className="space-y-1.5 text-[11.5px] leading-relaxed" />
          </div>
          <p className="mt-3 text-center text-[9px]" style={{ color: C.ink2 }}>SalesPoint · Leading Point</p>
        </div>
      ) : <p className="mx-3 mt-6 rounded-[12px] p-4 text-center text-[11px]" style={{ background: C.card, color: C.ink2 }}>Email is off for this announcement.</p>}
    </div>
  );

  const body = surface === 'push' ? pushView : surface === 'inbox' ? inboxView : surface === 'sms' ? smsView : surface === 'email' ? emailView : (
    <>
      {appHeader}
      <div className="lp-scroll h-[calc(100%-46px)] overflow-y-auto px-3 pb-[78px]">
        {placeIsCenter ? centerContent : featurePage ? (
          <>
            {showAnn && (fmt === 'banner' || fmt === 'card') && <div className="mb-3">{bannerLike(fmt === 'card')}</div>}
            <p className="mb-2 text-[13px] font-bold" style={{ color: C.ink }}>{placementLabel(placement)}</p>
            {[0, 1, 2].map((i) => <div key={i} className="mb-2 h-[58px] rounded-[12px]" style={{ background: C.card }} />)}
          </>
        ) : homeContent}
      </div>
      {/* floating bottom nav */}
      <div className="absolute inset-x-4 bottom-3 flex h-[52px] items-center justify-around rounded-full px-2 shadow-[0_6px_18px_rgba(0,11,37,0.14)]" style={{ background: C.tab }}>
        {[{ i: Home, l: t.home, on: true }, { i: LayoutGrid, l: t.services }, { i: Settings, l: t.settings }, { i: User, l: t.profile }].map(({ i: I, l, on }) => (
          <span key={l} aria-label={l} className="inline-flex size-[38px] items-center justify-center rounded-full" style={{ background: on ? C.brand : C.chip }}>
            <I size={16} color={on ? '#FFFFFF' : C.ink2} />
          </span>
        ))}
      </div>
    </>
  );

  const overlayFormats = surface === 'inapp' && showAnn && !placeIsCenter && (fmt === 'popup' || fmt === 'bottom_sheet' || fmt === 'fullscreen');
  const policyBody = a.type === 'policy' ? pickLang(a.policy.body, lang).text : message.text;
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

          {detailsPage && (
            <div className="lp-rise absolute inset-x-0 bottom-0 top-[34px] z-50 flex flex-col" style={{ background: C.bg }}>
              <div className="flex items-center gap-2 px-3 py-2.5" style={{ color: C.ink }}>
                <button onClick={() => { setDetailsPage(false); if (a.behavior.clearOnTap) setCleared('Cleared after the button was tapped.'); }} aria-label={t.back} className="inline-flex size-[28px] items-center justify-center rounded-full" style={{ background: C.card }}><ChevronLeft size={15} className={rtl ? 'rotate-180' : ''} /></button>
                <p className="truncate text-[13px] font-bold">{R(title.text)}</p>
              </div>
              <div className="lp-scroll flex-1 overflow-y-auto px-4 pb-6">
                <div className="rounded-[12px] p-4" style={{ background: C.card, color: C.ink }}>
                  <span className="mb-3 inline-flex size-[36px] items-center justify-center rounded-full" style={{ background: pal.bg }}><AnnIcon name={a.appearance.icon} size={17} color={pal.accent === '#FFFFFF' ? pal.fg : pal.accent} /></span>
                  <p className="text-[15px] font-bold">{R(title.text)}</p>
                  <p className="mb-3 mt-1 text-[11.5px] leading-snug" style={{ color: C.ink2 }}>{R(message.text)}</p>
                </div>
              </div>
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
                    <RichText text={R(message.text)} className="space-y-1 text-[11.5px] leading-relaxed" />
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
