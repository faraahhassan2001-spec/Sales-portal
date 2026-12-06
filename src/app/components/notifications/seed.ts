// Factories and seed data (simulated, relative to "now" so states stay realistic).
import type {
  Announcement, AnnType, Audience, NotifState, NotificationTemplate, Trigger, ExecLog, AuditEntry, LText,
} from './types';
import { utcToLocal, DAY, HOUR } from './engine';
import { TYPE_META } from './catalog';

export const lt = (en = '', ar = ''): LText => ({ en, ar });
export const uid = (p = 'id') => `${p}-${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-3)}`;
const TZ = 'Asia/Riyadh';

export const blankAudience = (): Audience => ({
  mode: 'all', groups: [], users: [], rules: [], excludeGroups: [], excludeUsers: [],
  platforms: {
    android: { enabled: false, minVersion: '', minBuild: '' },
    ios: { enabled: false, minVersion: '', minBuild: '' },
    huawei: { enabled: false, minVersion: '', minBuild: '' },
  },
});

function base(type: AnnType, now: number): Announcement {
  const tomorrow = utcToLocal(now + DAY, TZ).slice(0, 10);
  return {
    id: uid('ann'),
    name: '',
    type,
    category: 'general',
    status: 'draft',
    priority: 'normal',
    title: lt(), message: lt(), details: lt(),
    attachments: [],
    appearance: { format: 'banner', style: 'info', icon: TYPE_META[type].icon, custom: { bg: '#0B3A66', fg: '#FFFFFF', accent: '#FFD166' } },
    primaryAction: { kind: 'none', label: lt() },
    secondaryAction: { kind: 'none', label: lt() },
    audience: blankAudience(),
    // Date range today → +7 days, shown daily 08:00–22:00.
    schedule: { mode: 'now', start: `${utcToLocal(now, TZ).slice(0, 10)}T08:00`, end: `${utcToLocal(now + 7 * DAY, TZ).slice(0, 10)}T22:00`, noEnd: false, timezone: TZ, recurrence: 'none', recurrenceUntil: '', dailyHours: true },
    maintenance: { date: tomorrow, from: '01:00', to: '03:00', hoursBefore: 6 },
    password: { daysBefore: 5, triggerId: 'trg-pwd' },
    feature: { linkType: '', clearWhenTried: true },
    policy: {
      summary: lt(), body: lt(), requiresAck: true,
      checkboxText: lt('I have read and understood this policy.', 'قرأت هذه السياسة وفهمتها.'),
      buttonLabel: lt('Acknowledge', 'أقرّ بذلك'),
      dueBy: utcToLocal(now + 5 * DAY, TZ), afterDue: 'overdue_style', reminder: '24h', version: 1, reackOnChange: true,
    },
    behavior: {
      dismissal: 'dismissible', afterDismiss: 'never', reappearHours: 24, frequency: 'session',
      placements: ['home_top'], ends: 'schedule', endsAfterDays: 7, clearWhenNotMatching: false, clearOnTap: false,
      countdownTo: '', dedup: { enabled: false, windowDays: 1 },
    },
    channels: {
      banner: true,
      push: { enabled: false, title: lt(), body: lt() },
      inbox: { enabled: false, title: lt(), summary: lt() },
      sms: { enabled: false, text: lt() },
      email: { enabled: false, subject: lt(), body: lt() },
      forceSend: false,
    },
    ownerScope: 'super_admin',
    createdBy: '',
    createdAt: new Date(now).toISOString(),
    updatedAt: new Date(now).toISOString(),
    seed: Math.floor(Math.random() * 1e6),
  };
}

/** A new announcement pre-configured with the type's business logic. */
export function newAnnouncement(type: AnnType, now = Date.now()): Announcement {
  const a = base(type, now);
  switch (type) {
    case 'maintenance':
      Object.assign(a, {
        name: 'Planned maintenance', category: 'maintenance', priority: 'high',
        title: lt('Maintenance in {hours} hours', 'صيانة خلال {hours} ساعات'),
        message: lt('The app will be unavailable from {start} to {end}.', 'سيكون التطبيق غير متاح من {start} إلى {end}.'),
        details: lt('**What is affected**\n- New line activations\n- E-Reload and voucher sales\n- Order submission\n\nComplete pending orders before {start}. Everything else keeps working offline and syncs when service returns.',
          '**الخدمات المتأثرة**\n- تفعيل الخطوط الجديدة\n- الشحن الإلكتروني وبيع القسائم\n- إرسال الطلبات\n\nيرجى إكمال الطلبات المعلقة قبل {start}.'),
        primaryAction: { kind: 'details', label: lt('Details', 'التفاصيل') },
      });
      a.appearance.style = 'critical';
      a.behavior = { ...a.behavior, dismissal: 'pinned', frequency: 'always', ends: 'maintenance_end', countdownTo: 'maintenance_start', placements: ['home_top', 'app_launch'] };
      a.channels.push = { enabled: true, title: lt('Planned maintenance {date}', 'صيانة مجدولة {date}'), body: lt('Sales will be unavailable from {start} to {end} (Riyadh time).', 'ستتوقف المبيعات من {start} إلى {end} بتوقيت الرياض.') };
      a.channels.inbox = { enabled: true, title: lt('Planned maintenance {date}', 'صيانة مجدولة {date}'), summary: lt('Service unavailable {start}–{end}.', 'الخدمة غير متاحة {start}–{end}.') };
      break;
    case 'password_expiry':
      Object.assign(a, {
        name: 'Password expiry reminder', category: 'security', priority: 'normal',
        title: lt('Your password expires in {days_left} days', 'تنتهي كلمة المرور خلال {days_left} أيام'),
        message: lt('Change it now to keep access to your account.', 'غيّرها الآن للحفاظ على الوصول إلى حسابك.'),
        primaryAction: { kind: 'change_password', label: lt('Change password', 'تغيير كلمة المرور'), linkType: 'change_password' },
      });
      a.appearance.style = 'warning';
      a.audience.mode = 'filter';
      a.audience.rules = [
        { id: uid('r'), field: 'status', op: 'is_set' },
        { id: uid('r'), field: 'groups', op: 'contains', value: ['Dealer app users'] },
        { id: uid('r'), field: 'passwordExpiry', op: 'after_now' },
      ];
      a.behavior = { ...a.behavior, dismissal: 'dismissible', afterDismiss: 'next_login', ends: 'record_date', clearWhenNotMatching: true, countdownTo: 'password_expiry_date', dedup: { enabled: true, windowDays: 1 }, frequency: 'session' };
      a.channels.push = { enabled: true, title: lt('Password expiring soon', 'كلمة المرور على وشك الانتهاء'), body: lt('Your password expires on {expiry_date}. Change it to keep access.', 'تنتهي كلمة المرور في {expiry_date}. غيّرها للحفاظ على الوصول.') };
      break;
    case 'new_feature':
      Object.assign(a, {
        name: 'New feature launch', category: 'new_feature', priority: 'normal',
        title: lt('New: {feature}', 'جديد: {feature}'),
        message: lt('Try it from the button below.', 'جرّبها من الزر أدناه.'),
        primaryAction: { kind: 'screen', label: lt('Try it', 'جرّبها'), linkType: '' },
      });
      a.appearance.style = 'feature';
      a.schedule = { ...a.schedule, mode: 'scheduled' };
      a.behavior = { ...a.behavior, afterDismiss: 'never', placements: ['home_top', 'announcement_center'] };
      break;
    case 'policy':
      Object.assign(a, {
        name: 'Policy acknowledgement', category: 'policy', priority: 'high',
        title: lt('Policy update: action needed', 'تحديث السياسة: مطلوب إجراء'),
        message: lt('Read and confirm the updated policy by {due_date}.', 'اقرأ السياسة المحدثة وأكّدها قبل {due_date}.'),
        primaryAction: { kind: 'acknowledge', label: lt('Review & acknowledge', 'مراجعة وإقرار') },
      });
      a.appearance.icon = 'shield';
      a.appearance.style = 'policy';
      a.behavior = { ...a.behavior, dismissal: 'ack', frequency: 'until_ack', ends: 'until_cleared', countdownTo: 'policy_due', placements: ['home_top', 'after_login', 'announcement_center'] };
      a.channels.inbox = { enabled: true, title: lt('Policy update', 'تحديث السياسة'), summary: lt('Please review and acknowledge.', 'يرجى المراجعة والإقرار.') };
      break;
    case 'general':
      Object.assign(a, { name: 'General notice', category: 'general' });
      a.schedule = { ...a.schedule, mode: 'scheduled', noEnd: false };
      break;
  }
  return a;
}

// ---------------- seed ----------------
export function seedState(): NotifState {
  const now = Date.now();
  const ago = (d: number, h = 0) => new Date(now - d * DAY - h * HOUR).toISOString();
  const local = (d: number, h = 0) => utcToLocal(now + d * DAY + h * HOUR, TZ);
  const by = (person: string, scope = 'super_admin') => ({ createdBy: person, ownerScope: scope });

  const maint = newAnnouncement('maintenance', now);
  Object.assign(maint, { id: 'ann-maint', name: 'Core billing upgrade – maintenance', status: 'scheduled', publishedAt: ago(0, 1), createdAt: ago(1), updatedAt: ago(0, 1), seed: 11, ...by('Faisal Al-Otaibi', 'central_comms') });

  const pwd = newAnnouncement('password_expiry', now);
  Object.assign(pwd, { id: 'ann-pwd', name: 'Password expiry reminder', status: 'active', publishedAt: ago(40), createdAt: ago(41), updatedAt: ago(12), seed: 12, templateId: 'tpl-pwd', ...by('Noura Al-Harbi') });

  const feat = newAnnouncement('new_feature', now);
  Object.assign(feat, {
    id: 'ann-feature', name: 'Re-print from History launch', status: 'active', publishedAt: ago(3), createdAt: ago(4), updatedAt: ago(3), seed: 13, templateId: 'tpl-feature',
    title: lt('New: re-print from History', 'جديد: إعادة الطباعة من السجل'),
    message: lt('Re-print any voucher you sold in the last 30 days.', 'أعد طباعة أي قسيمة بعتها خلال آخر ٣٠ يومًا.'),
    ...by('Faisal Al-Otaibi', 'central_comms'),
  });
  feat.feature.linkType = 'reprint_voucher';
  feat.primaryAction.linkType = 'reprint_voucher';
  feat.schedule = { ...feat.schedule, mode: 'scheduled', start: local(-3), end: local(11), noEnd: false };
  feat.audience.mode = 'groups'; feat.audience.groups = ['Franchise dealers'];
  feat.audience.platforms.android = { enabled: true, minVersion: '3.2.0', minBuild: '' };
  feat.audience.platforms.ios = { enabled: true, minVersion: '3.2.0', minBuild: '' };
  feat.appearance.style = 'info';

  const policy = newAnnouncement('policy', now);
  Object.assign(policy, {
    id: 'ann-policy', name: 'Updated KYC policy (v2)', status: 'active', publishedAt: ago(2, 3), createdAt: ago(3), updatedAt: ago(2, 3), seed: 14, priority: 'high', templateId: 'tpl-policy',
    title: lt('Updated KYC policy', 'سياسة اعرف عميلك المحدثة'),
    message: lt('New ID requirements for line activations. Confirm by {due_date}.', 'متطلبات هوية جديدة لتفعيل الخطوط. أكّد قبل {due_date}.'),
    ...by('Noura Al-Harbi'),
  });
  policy.policy = {
    ...policy.policy,
    summary: lt('New ID requirements for line activations.', 'متطلبات هوية جديدة لتفعيل الخطوط.'),
    body: lt('**Effective 1 December**\n\nEvery new line activation must include:\n- A valid national ID or Iqama, scanned in the app\n- A live selfie match\n- The customer’s signature on the device\n\nActivations without all three are rejected by the onboarding check. See the full policy document for exceptions.',
      '**اعتبارًا من ١ ديسمبر**\n\nيجب أن يتضمن كل تفعيل خط جديد:\n- هوية وطنية أو إقامة سارية ممسوحة في التطبيق\n- مطابقة صورة شخصية مباشرة\n- توقيع العميل على الجهاز'),
    checkboxText: lt('I have read and understood the updated KYC policy.', 'قرأت سياسة اعرف عميلك المحدثة وفهمتها.'),
    buttonLabel: lt('Acknowledge', 'أقرّ بذلك'),
    dueBy: local(1, 6), version: 2,
  };
  policy.audience.mode = 'filter';
  policy.audience.rules = [
    { id: 'r1', field: 'status', op: 'is_set' },
    { id: 'r2', field: 'groups', op: 'contains', value: ['Dealer app users'] },
    { id: 'r3', field: 'channel', op: 'in', value: ['Franchise', 'Retail'] },
    { id: 'r4', field: 'activations30d', op: 'gt', value: 0 },
  ];
  policy.audience.platforms.android = { enabled: true, minVersion: '3.2.0', minBuild: '8' };
  policy.audience.platforms.ios = { enabled: true, minVersion: '3.1.4', minBuild: '' };
  policy.attachments = [{ id: 'doc-kyc-v2', name: 'KYC policy v2.pdf', size: 421888, kind: 'pdf' }];

  const q4 = newAnnouncement('general', now);
  Object.assign(q4, {
    id: 'ann-q4', name: 'Q4 commission rules', status: 'active', publishedAt: ago(9), createdAt: ago(10), updatedAt: ago(9), seed: 15, priority: 'high', category: 'information',
    title: lt('Q4 commission rules are live', 'قواعد عمولة الربع الرابع متاحة'),
    message: lt('New tiers for postpaid and 5G routers apply from today.', 'تطبق شرائح جديدة للفواتير وأجهزة 5G من اليوم.'),
    primaryAction: { kind: 'document', label: lt('Read rules', 'اقرأ القواعد'), documentId: 'doc-q4' },
    ...by('Faisal Al-Otaibi', 'central_comms'),
  });
  q4.appearance = { ...q4.appearance, format: 'banner', icon: 'megaphone' };
  q4.schedule = { ...q4.schedule, mode: 'scheduled', start: local(-9), end: local(32), noEnd: false };
  q4.channels.push = { enabled: true, title: lt('Q4 commission rules are live'), body: lt('Open the app to see the new tiers.') };
  q4.channels.inbox = { enabled: true, title: lt('Q4 commission rules'), summary: lt('New tiers for postpaid and 5G routers.') };

  const promo = newAnnouncement('general', now);
  Object.assign(promo, {
    id: 'ann-promo', name: '5G Home Router promo', status: 'active', publishedAt: ago(14), createdAt: ago(15), updatedAt: ago(14), seed: 16, category: 'promotion',
    title: lt('Sell a 5G router, earn double', 'بِع راوتر 5G واربح الضعف'),
    message: lt('Double commission on every 5G Home Router until {region} stock runs out.', 'عمولة مضاعفة على كل راوتر 5G منزلي.'),
    primaryAction: { kind: 'url', label: lt('Sales kit', 'دليل البيع'), url: 'https://salespoint.lp/5g-router-kit' },
    ...by('Faisal Al-Otaibi', 'central_comms'),
  });
  promo.appearance = { ...promo.appearance, format: 'banner', style: 'promotion', icon: 'gift' };
  promo.audience.mode = 'groups'; promo.audience.groups = ['Retail champions', 'Store managers'];
  promo.schedule = { ...promo.schedule, mode: 'scheduled', start: local(-14), end: local(16), noEnd: false };

  const release = newAnnouncement('general', now);
  Object.assign(release, {
    id: 'ann-release', name: 'App 4.2 release notes', status: 'scheduled', publishedAt: ago(0, 5), createdAt: ago(1), updatedAt: ago(0, 5), seed: 17, priority: 'low', category: 'system_update',
    title: lt('What’s new in 4.2', 'الجديد في الإصدار 4.2'),
    message: lt('Faster checkout, offline orders and a new Visit Plan.', 'دفع أسرع وطلبات دون اتصال وخطة زيارات جديدة.'),
    details: lt('**Highlights**\n- Checkout is 40% faster\n- Orders queue offline and sync later\n- Plan visits from the new Visit Plan tab'),
    primaryAction: { kind: 'details', label: lt('See what’s new', 'شاهد الجديد') },
    ...by('Noura Al-Harbi'),
  });
  release.appearance = { ...release.appearance, format: 'banner', style: 'success', icon: 'sparkles' };
  release.schedule = { ...release.schedule, mode: 'scheduled', start: local(3), end: local(17), noEnd: false };
  release.behavior.placements = ['after_login'];
  release.behavior.frequency = 'once';

  const visit = newAnnouncement('general', now);
  Object.assign(visit, {
    id: 'ann-visit', name: 'Riyadh North visit targets', status: 'active', publishedAt: ago(5), createdAt: ago(6), updatedAt: ago(5), seed: 18, category: 'information',
    title: lt('November visit targets', 'أهداف زيارات نوفمبر'),
    message: lt('Hit 40 store visits this month to unlock the field bonus.', 'حقق ٤٠ زيارة متجر هذا الشهر لتفعيل حافز الميدان.'),
    primaryAction: { kind: 'screen', label: lt('Open plan', 'افتح الخطة'), linkType: 'visit_plan' },
    ...by('Reem Al-Zahrani', 'channel_manager'),
  });
  visit.audience.mode = 'filter';
  visit.audience.rules = [{ id: 'rv1', field: 'branch', op: 'in', value: ['Riyadh North'] }, { id: 'rv2', field: 'status', op: 'is_set' }];
  visit.schedule = { ...visit.schedule, mode: 'scheduled', start: local(-5), end: local(2), noEnd: false };

  const awards = newAnnouncement('general', now);
  Object.assign(awards, {
    id: 'ann-awards', name: 'Year-end awards', status: 'draft', createdAt: ago(0, 20), updatedAt: ago(0, 2), seed: 19, category: 'general',
    title: lt('Nominate your star seller'), message: lt(''),
    ...by('Faisal Al-Otaibi', 'central_comms'),
  });
  awards.appearance.style = 'promotion'; awards.appearance.icon = 'gift';

  const ramadan = newAnnouncement('general', now);
  Object.assign(ramadan, {
    id: 'ann-hours', name: 'Store hours change', status: 'paused', publishedAt: ago(6), pausedAt: ago(1, 4), createdAt: ago(7), updatedAt: ago(1, 4), seed: 20, category: 'information',
    title: lt('New store hours from Sunday', 'مواعيد جديدة للمتاجر من الأحد'),
    message: lt('Stores open 9:00–23:00. Update your shift plan.', 'تفتح المتاجر من ٩:٠٠ حتى ٢٣:٠٠.'),
    ...by('Reem Al-Zahrani', 'channel_manager'),
  });
  ramadan.audience.mode = 'filter';
  ramadan.audience.rules = [{ id: 'rr1', field: 'region', op: 'in', value: ['Central'] }, { id: 'rr2', field: 'channel', op: 'in', value: ['Retail'] }];
  ramadan.schedule = { ...ramadan.schedule, mode: 'scheduled', start: local(-6), end: local(8), noEnd: false };

  const simSwap = newAnnouncement('general', now);
  Object.assign(simSwap, {
    id: 'ann-simswap', name: 'SIM swap process change', status: 'active', publishedAt: ago(25), createdAt: ago(26), updatedAt: ago(25), seed: 21, category: 'warning', priority: 'high',
    title: lt('SIM swaps need two IDs', 'استبدال الشريحة يتطلب هويتين'),
    message: lt('From today, scan both IDs before any SIM swap.', 'من اليوم، امسح الهويتين قبل أي استبدال.'),
    ...by('Noura Al-Harbi'),
  });
  simSwap.appearance.style = 'warning'; simSwap.appearance.icon = 'alert';
  simSwap.schedule = { ...simSwap.schedule, mode: 'scheduled', start: local(-25), end: local(-5), noEnd: false };

  const training = newAnnouncement('general', now);
  Object.assign(training, {
    id: 'ann-training', name: 'KYC capture training', status: 'cancelled', publishedAt: ago(8), cancelledAt: ago(3), createdAt: ago(9), updatedAt: ago(3), seed: 22, category: 'training',
    title: lt('Training: new KYC capture', 'تدريب: التقاط الهوية الجديد'),
    message: lt('A 10-minute walkthrough of the new camera flow.', 'شرح لمدة ١٠ دقائق لمسار الكاميرا الجديد.'),
    primaryAction: { kind: 'screen', label: lt('Start', 'ابدأ'), linkType: 'training' },
    ...by('Faisal Al-Otaibi', 'central_comms'),
  });
  training.appearance.icon = 'graduation';
  training.schedule = { ...training.schedule, mode: 'scheduled', start: local(-8), end: local(6), noEnd: false };

  const announcements = [maint, policy, feat, q4, pwd, promo, visit, release, ramadan, awards, simSwap, training];

  const templates: NotificationTemplate[] = [
    { id: 'tpl-announcement', name: 'Announcement delivery (shared)', category: 'Announcement', severity: 'Mid', channels: ['banner', 'push', 'inbox'], description: 'Used by every published announcement through the announcement.published trigger.', builtIn: true, forceSend: false, triggerIds: ['trg-ann-published'], updatedAt: ago(30) },
    { id: 'tpl-maint', name: 'Maintenance window', category: 'Announcement', severity: 'High', channels: ['banner', 'push', 'inbox'], annType: 'maintenance', description: 'Critical, pinned countdown that starts N hours before and clears at the end.', builtIn: true, forceSend: true, triggerIds: [], updatedAt: ago(30) },
    { id: 'tpl-pwd', name: 'Password expiry', category: 'User', severity: 'Mid', channels: ['push', 'banner'], annType: 'password_expiry', description: 'Personal reminder N days before each user’s password expires.', builtIn: true, forceSend: false, triggerIds: ['trg-pwd'], updatedAt: ago(41) },
    { id: 'tpl-feature', name: 'New feature', category: 'Announcement', severity: 'Low', channels: ['banner', 'push'], annType: 'new_feature', description: 'Purple New feature style with a sparkle icon and a button that opens the new screen.', builtIn: true, forceSend: false, triggerIds: [], updatedAt: ago(30) },
    { id: 'tpl-policy', name: 'Policy acknowledgement', category: 'Announcement', severity: 'High', channels: ['banner', 'inbox', 'push'], annType: 'policy', description: 'Pinned until each user confirms; versioned and exportable.', builtIn: true, forceSend: false, triggerIds: ['trg-policy-reminder'], updatedAt: ago(30) },
    { id: 'tpl-general', name: 'General notice', category: 'Announcement', severity: 'Mid', channels: ['banner'], annType: 'general', description: 'Blank canvas: choose style, icon, button and lifetime yourself.', builtIn: true, forceSend: false, triggerIds: [], updatedAt: ago(30) },
    { id: 'tpl-order', name: 'Order delivered', category: 'Orders', severity: 'Low', channels: ['push', 'sms'], description: 'Sent when an order is marked delivered.', builtIn: true, forceSend: false, triggerIds: [], updatedAt: ago(60) },
    { id: 'tpl-commission', name: 'Commission statement ready', category: 'Commission', severity: 'Mid', channels: ['push', 'email', 'inbox'], description: 'Sent to cycle members when a commission cycle closes.', builtIn: true, forceSend: false, triggerIds: ['trg-cycle'], updatedAt: ago(45) },
    { id: 'tpl-otp', name: 'Login one-time code', category: 'Security', severity: 'Critical', channels: ['sms'], description: 'Sign-in verification code.', builtIn: true, forceSend: true, triggerIds: [], updatedAt: ago(90) },
  ];

  const triggers: Trigger[] = [
    {
      id: 'trg-pwd', name: 'Password expiry reminder', kind: 'time', active: true, templateId: 'tpl-pwd', model: 'user',
      dateField: 'password_expiry_date', offsetDays: -5, event: '',
      rules: [
        { id: 't1', field: 'status', op: 'is_set' },
        { id: 't2', field: 'groups', op: 'contains', value: ['Dealer app users'] },
        { id: 't3', field: 'passwordExpiry', op: 'after_now' },
      ],
      recipients: { mode: 'field_path', fieldPath: 'partner_id' }, dedup: { enabled: true, windowDays: 1 },
      lastRunAt: ago(0, 3), createdBy: 'Noura Al-Harbi', updatedAt: ago(12),
    },
    {
      id: 'trg-ann-published', name: 'Announcement published', kind: 'event', active: true, templateId: 'tpl-announcement', model: 'announcement',
      dateField: '', offsetDays: 0, event: 'announcement.published', rules: [],
      recipients: { mode: 'field_path', fieldPath: 'recipient_partner_ids' }, dedup: { enabled: true, windowDays: 1 },
      lastRunAt: ago(0, 1), createdBy: 'System', updatedAt: ago(60),
    },
    {
      id: 'trg-policy-reminder', name: 'Policy reminder while pending', kind: 'time', active: true, templateId: 'tpl-policy', model: 'announcement',
      dateField: 'published_at', offsetDays: 1, event: '', rules: [],
      recipients: { mode: 'field_path', fieldPath: 'recipient_partner_ids' }, dedup: { enabled: true, windowDays: 1 },
      lastRunAt: ago(0, 6), createdBy: 'Noura Al-Harbi', updatedAt: ago(20),
    },
    {
      id: 'trg-cycle', name: 'Commission cycle closed', kind: 'event', active: false, templateId: 'tpl-commission', model: 'commission_cycle',
      dateField: '', offsetDays: 0, event: 'commission.cycle_closed', rules: [],
      recipients: { mode: 'field_path', fieldPath: 'member_partner_ids' }, dedup: { enabled: false, windowDays: 1 },
      lastRunAt: ago(18), createdBy: 'Noura Al-Harbi', updatedAt: ago(18),
    },
  ];

  const logs: ExecLog[] = [];
  for (let d = 0; d < 6; d++) {
    const at = new Date(now - d * DAY - 3 * HOUR).toISOString();
    const matched = 31 + ((d * 7) % 9), dup = 22 + ((d * 5) % 6), failed = d === 2 ? 2 : 0;
    logs.push({ id: uid('log'), at, source: 'trigger', sourceId: 'trg-pwd', sourceName: 'Password expiry reminder', event: 'trigger.run', status: 'resolved', reason: `Matched ${matched} users whose password expires in 5 days.`, trace: ['Model: User · date field password_expiry_date − 5 days', 'Filter: Active is set AND Groups contains Dealer app users AND Password expiry date is after now', `Recipients via partner_id → ${matched} partners`] });
    logs.push({ id: uid('log'), at, source: 'trigger', sourceId: 'trg-pwd', sourceName: 'Password expiry reminder', event: 'notification.send', channel: 'push', status: 'deduplicated', reason: `${dup} skipped: already notified inside the 1-day dedup window.` });
    logs.push({ id: uid('log'), at, source: 'trigger', sourceId: 'trg-pwd', sourceName: 'Password expiry reminder', event: 'notification.send', channel: 'banner', status: 'sent', reason: `${matched - dup - failed} banners delivered; countdown kept live by the app.` });
    if (failed) logs.push({ id: uid('log'), at, source: 'trigger', sourceId: 'trg-pwd', sourceName: 'Password expiry reminder', event: 'notification.send', channel: 'push', status: 'failed', reason: '2 push tokens expired. Banner still delivered at next app open.', recipient: 'U10251' });
  }
  logs.push({ id: uid('log'), at: ago(0, 1), source: 'trigger', sourceId: 'trg-ann-published', sourceName: 'Announcement published', event: 'announcement.published', status: 'resolved', reason: 'Core billing upgrade – maintenance: recipients resolved through recipient_partner_ids.', trace: ['Event: announcement.published (ann-maint)', 'Template: Announcement delivery (shared)', 'Recipients: field path recipient_partner_ids'] });
  logs.push({ id: uid('log'), at: ago(18), source: 'trigger', sourceId: 'trg-cycle', sourceName: 'Commission cycle closed', event: 'trigger.disabled', status: 'skipped', reason: 'Trigger set to inactive by Noura Al-Harbi.' });

  const audit: AuditEntry[] = [];
  const A = (at: string, actor: string, role: string, action: string, target: Announcement, detail?: string) => audit.push({ id: uid('aud'), at, actor, role, action, target: target.name, targetId: target.id, detail });
  for (const a of announcements) {
    const role = a.ownerScope === 'channel_manager' ? 'Channel manager' : a.ownerScope === 'central_comms' ? 'Central communications' : 'Super admin';
    A(a.createdAt, a.createdBy, role, 'Created', a, `Type: ${TYPE_META[a.type].label}`);
    if (a.publishedAt) A(a.publishedAt, a.createdBy, role, a.status === 'scheduled' ? 'Scheduled' : 'Published', a);
    if (a.pausedAt) A(a.pausedAt, a.createdBy, role, 'Paused', a, 'Waiting for updated hours from HR.');
    if (a.cancelledAt) A(a.cancelledAt, 'Noura Al-Harbi', 'Super admin', 'Cancelled', a, 'Training moved to classroom sessions.');
  }
  A(ago(2, 1), 'Noura Al-Harbi', 'Super admin', 'Policy version changed', policy, 'v1 → v2: users must acknowledge again.');
  audit.sort((x, y) => Date.parse(y.at) - Date.parse(x.at));

  const fa = blankAudience();
  fa.mode = 'filter';
  fa.rules = [{ id: 's1', field: 'status', op: 'is_set' }, { id: 's2', field: 'channel', op: 'in', value: ['Franchise'] }];
  fa.platforms.android = { enabled: true, minVersion: '3.2.0', minBuild: '' };
  fa.platforms.ios = { enabled: true, minVersion: '3.2.0', minBuild: '' };
  const cr = blankAudience();
  cr.mode = 'filter';
  cr.rules = [{ id: 's3', field: 'region', op: 'in', value: ['Central'] }, { id: 's4', field: 'channel', op: 'in', value: ['Retail'] }, { id: 's5', field: 'status', op: 'is_set' }];

  return {
    version: 1,
    announcements,
    templates,
    triggers,
    logs,
    audit,
    savedAudiences: [
      { id: 'aud-franchise', name: 'Active franchise dealers · app 3.2+', audience: fa, createdBy: 'Faisal Al-Otaibi', updatedAt: ago(12) },
      { id: 'aud-central-retail', name: 'Central retail stores', audience: cr, createdBy: 'Reem Al-Zahrani', updatedAt: ago(5) },
    ],
    appearancePresets: [
      { id: 'ap-critical', name: 'Critical outage banner', appearance: { format: 'banner', style: 'critical', icon: 'wrench', custom: { bg: '#0B3A66', fg: '#FFFFFF', accent: '#FFD166' } } },
      { id: 'ap-promo', name: 'Promotion card', appearance: { format: 'banner', style: 'promotion', icon: 'gift', custom: { bg: '#0B3A66', fg: '#FFFFFF', accent: '#FFD166' } } },
    ],
    settings: {
      approvalEnabled: false,
      approvalRules: { critical: true, allUsers: true, blocking: true, everything: false },
      roleId: 'super_admin',
      quietScreens: ['activation_submit', 'payment', 'e_reload_checkout', 'kyc_capture'],
      maxPopupsPerSession: 1,
    },
  };
}
