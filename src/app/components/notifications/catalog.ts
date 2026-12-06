// Static registries for the Notifications module.
// Anything marked `simulated` / `prerequisite` stands in for backend data that
// this Portal build does not have access to yet.
import type {
  AnnType, AnnStatus, Priority, StyleKey, Format, IconKey, Category, ActionKind,
  RuleOp, AdminRole, RoleId, DismissMode, AfterDismiss, Frequency, EndsMode, ChannelKey,
} from './types';

export const TYPE_META: Record<AnnType, {
  label: string; short: string; description: string; icon: IconKey; automated: boolean;
  logic: string[];
}> = {
  maintenance: {
    label: 'Maintenance',
    short: 'Planned outage countdown',
    description: 'Shows a pinned countdown a set number of hours before a planned outage and removes itself when the outage ends.',
    icon: 'wrench',
    automated: false,
    logic: ['Visible from start − N hours', 'Live {hours} countdown', 'Auto-removed at end time'],
  },
  password_expiry: {
    label: 'Password expiry',
    short: 'Personal, trigger-driven reminder',
    description: 'Sent automatically to each user before their password expires, with a personal countdown and a Change Password button.',
    icon: 'lock',
    automated: true,
    logic: ['Fires N days before each user’s expiry', 'Personal {days_left} countdown', 'Clears when the password is changed'],
  },
  new_feature: {
    label: 'New feature',
    short: 'Drive people to a new screen',
    description: 'Announces a released feature with a button that opens its screen. Can end for a user once they try it.',
    icon: 'sparkles',
    automated: false,
    logic: ['Button opens a Link Type screen', 'Tracks first seen and taps', 'Optional: clear after tap'],
  },
  policy: {
    label: 'Policy / acknowledgement',
    short: 'Pinned until each user confirms',
    description: 'Keeps a policy pinned until every recipient acknowledges it. Every confirmation is recorded with its policy version.',
    icon: 'shield',
    automated: false,
    logic: ['Pinned until acknowledged', 'Due date, reminders, overdue style', 'Versioned re-acknowledgement'],
  },
  general: {
    label: 'General notice',
    short: 'Any other message',
    description: 'A fully customisable message: you choose style, icon, button, schedule, audience and lifetime.',
    icon: 'megaphone',
    automated: false,
    logic: ['No predefined logic', 'Every setting is yours', 'Optional push and inbox copy'],
  },
};
export const TYPE_ORDER: AnnType[] = ['general', 'maintenance', 'new_feature', 'policy', 'password_expiry'];

export const STATUS_META: Record<AnnStatus, { label: string; tone: Tone; hint: string }> = {
  draft: { label: 'Draft', tone: 'mute', hint: 'Not visible to anyone yet.' },
  in_review: { label: 'In review', tone: 'violet', hint: 'Waiting for an approver.' },
  scheduled: { label: 'Scheduled', tone: 'info', hint: 'Will go live at its start time.' },
  active: { label: 'Active', tone: 'ok', hint: 'Live for eligible users.' },
  paused: { label: 'Paused', tone: 'warn', hint: 'Hidden from users; can resume.' },
  expired: { label: 'Expired', tone: 'mute', hint: 'Its window has ended.' },
  cancelled: { label: 'Cancelled', tone: 'bad', hint: 'Withdrawn by an admin.' },
};
export type Tone = 'ok' | 'warn' | 'bad' | 'info' | 'violet' | 'mute' | 'brand';

export const PRIORITY_META: Record<Priority, { label: string; rank: number; tone: Tone }> = {
  low: { label: 'Low', rank: 0, tone: 'mute' },
  normal: { label: 'Mid', rank: 1, tone: 'info' },
  high: { label: 'High', rank: 2, tone: 'warn' },
  critical: { label: 'Critical', rank: 3, tone: 'bad' },
};

export const CATEGORY_LABEL: Record<Category, string> = {
  general: 'General announcement', information: 'Information', system_update: 'System update',
  maintenance: 'Maintenance', warning: 'Warning', critical_notice: 'Critical notice', promotion: 'Promotion',
  training: 'Training', new_feature: 'New feature', policy: 'Policy', security: 'Security',
};

export interface StylePalette { bg: string; fg: string; sub: string; accent: string; btnBg: string; btnFg: string }
export const STYLE_META: Record<Exclude<StyleKey, 'custom'>, { label: string; light: StylePalette; dark: StylePalette; severity: number }> = {
  info: {
    label: 'Info', severity: 1,
    light: { bg: '#E8F2FC', fg: '#062D52', sub: '#24476B', accent: '#0072CE', btnBg: '#0072CE', btnFg: '#FFFFFF' },
    dark: { bg: '#0F2E4C', fg: '#E3F0FC', sub: '#B9D3EC', accent: '#6CB4F0', btnBg: '#6CB4F0', btnFg: '#06213A' },
  },
  warning: {
    label: 'Warning', severity: 2,
    light: { bg: '#FFF3D1', fg: '#3D2800', sub: '#5C4310', accent: '#A86400', btnBg: '#3D2800', btnFg: '#FFF3D1' },
    dark: { bg: '#3A2A06', fg: '#FDEBB5', sub: '#E5CF91', accent: '#F5B83D', btnBg: '#F5B83D', btnFg: '#2B1E02' },
  },
  critical: {
    label: 'Critical', severity: 3,
    light: { bg: '#B42318', fg: '#FFFFFF', sub: '#FDE3E0', accent: '#FFFFFF', btnBg: '#FFFFFF', btnFg: '#8F1B12' },
    dark: { bg: '#8C1D15', fg: '#FFFFFF', sub: '#F9CFCB', accent: '#FFFFFF', btnBg: '#FFFFFF', btnFg: '#8C1D15' },
  },
  success: {
    label: 'Success', severity: 0,
    light: { bg: '#E3F5E9', fg: '#073B20', sub: '#1F5536', accent: '#0E8345', btnBg: '#0E8345', btnFg: '#FFFFFF' },
    dark: { bg: '#0E3522', fg: '#D5F5E1', sub: '#A9DDBD', accent: '#4ADE80', btnBg: '#4ADE80', btnFg: '#06210F' },
  },
  promotion: {
    label: 'Promotion', severity: 0,
    light: { bg: '#0C5B45', fg: '#FFFFFF', sub: '#CBEBDD', accent: '#FFD166', btnBg: '#FFD166', btnFg: '#2A2100' },
    dark: { bg: '#0A4535', fg: '#F0FBF6', sub: '#B8E2D1', accent: '#FFD166', btnBg: '#FFD166', btnFg: '#2A2100' },
  },
  // New feature: purple, so launches read as 'new' and never as a general info notice.
  feature: {
    label: 'New feature', severity: 0,
    light: { bg: '#F1EBFF', fg: '#2A0F5C', sub: '#4B2E83', accent: '#6D28D9', btnBg: '#6D28D9', btnFg: '#FFFFFF' },
    dark: { bg: '#2A1A4F', fg: '#EFE7FF', sub: '#CDBEF0', accent: '#B794F6', btnBg: '#B794F6', btnFg: '#1C0E3A' },
  },
  // Policy: teal, so a required acknowledgement stands apart from info blue and feature purple.
  policy: {
    label: 'Policy', severity: 1,
    light: { bg: '#E0F5F2', fg: '#08332F', sub: '#1E4F49', accent: '#0F766E', btnBg: '#0F766E', btnFg: '#FFFFFF' },
    dark: { bg: '#0B3532', fg: '#D9F7F2', sub: '#A6DCD4', accent: '#2DD4BF', btnBg: '#2DD4BF', btnFg: '#042521' },
  },
};
export const STYLE_KEYS: Exclude<StyleKey, 'custom'>[] = ['info', 'warning', 'critical', 'success', 'promotion', 'feature', 'policy'];

export const FORMAT_META: Record<Format, { label: string; hint: string; weight: number; bannerRules: boolean }> = {
  banner: { label: 'App Banner', hint: 'Pinned to the top of Home, above other content.', weight: 1, bannerRules: true },
  card: { label: 'Card', hint: 'Sits inside the Home feed; scrolls with content.', weight: 1, bannerRules: false },
  bottom_sheet: { label: 'Bottom sheet', hint: 'Slides up over the screen; one tap away.', weight: 2, bannerRules: false },
  popup: { label: 'Pop-up', hint: 'Centred dialog that interrupts the current screen.', weight: 3, bannerRules: false },
  fullscreen: { label: 'Full screen', hint: 'Takes over the app until dismissed or acknowledged.', weight: 4, bannerRules: false },
};
export const FORMAT_ORDER: Format[] = ['banner', 'card', 'bottom_sheet', 'popup', 'fullscreen'];

export const ICONS: IconKey[] = ['megaphone', 'info', 'alert', 'lock', 'wrench', 'gift', 'check', 'sparkles', 'graduation', 'shield', 'calendar', 'bell'];

export const ACTION_META: Record<ActionKind, { label: string; hint: string; needsLabel: boolean }> = {
  none: { label: 'No button', hint: 'The announcement is read-only.', needsLabel: false },
  details: { label: 'Open details', hint: 'Opens a bottom sheet with the full details text.', needsLabel: true },
  screen: { label: 'Open app screen', hint: 'Navigates to a Link Type (shared with push).', needsLabel: true },
  url: { label: 'Open external URL', hint: 'Opens a web page in the browser.', needsLabel: true },
  document: { label: 'Open document', hint: 'Opens an attached PDF or file.', needsLabel: true },
  support: { label: 'Contact support', hint: 'Opens the in-app support chat.', needsLabel: true },
  change_password: { label: 'Change password', hint: 'Opens the Change Password screen.', needsLabel: true },
  acknowledge: { label: 'Acknowledge', hint: 'Records the user’s confirmation.', needsLabel: true },
};

// Link Types — reused from push notifications. minVersion is the first app
// version that ships the destination screen.
export const LINK_TYPES: { id: string; label: string; minVersion: string; area: string }[] = [
  { id: 'home', label: 'Home', minVersion: '3.0.0', area: 'Core' },
  { id: 'reprint_voucher', label: 'Re-print Voucher', minVersion: '3.2.0', area: 'E-Reload' },
  { id: 'e_reload', label: 'E-Reload', minVersion: '3.0.0', area: 'E-Reload' },
  { id: 'new_activation', label: 'New Line Activation', minVersion: '3.0.0', area: 'Sales' },
  { id: 'orders', label: 'My Orders', minVersion: '3.0.0', area: 'Orders' },
  { id: 'commission', label: 'My Commission', minVersion: '3.1.0', area: 'Commission' },
  { id: 'kyc_upload', label: 'KYC Document Upload', minVersion: '4.0.0', area: 'Sales' },
  { id: 'visit_plan', label: 'Visit Plan', minVersion: '3.1.0', area: 'Field' },
  { id: 'training', label: 'Training Hub', minVersion: '3.2.0', area: 'Learning' },
  { id: 'change_password', label: 'Change Password', minVersion: '3.0.0', area: 'Account' },
  { id: 'announcement_center', label: 'Announcement Center', minVersion: '3.1.0', area: 'Core' },
];
export const linkLabel = (id?: string) => LINK_TYPES.find((l) => l.id === id)?.label ?? '—';

export const DOCUMENTS: { id: string; name: string; size: string }[] = [
  { id: 'doc-kyc-v2', name: 'KYC policy v2.pdf', size: '412 KB' },
  { id: 'doc-maint', name: 'Maintenance runbook (dealers).pdf', size: '188 KB' },
  { id: 'doc-q4', name: 'Q4 commission rules.pdf', size: '264 KB' },
  { id: 'doc-router', name: '5G Router sales kit.pdf', size: '1.2 MB' },
];

export const PLACEMENTS: { id: string; label: string; hint: string }[] = [
  { id: 'home_top', label: 'Home · top', hint: 'Above all Home content' },
  { id: 'home_feed', label: 'Home · feed', hint: 'Inline with Home cards' },
  { id: 'after_login', label: 'After login', hint: 'First screen after sign-in' },
  { id: 'app_launch', label: 'App launch', hint: 'Every cold start' },
  { id: 'announcement_center', label: 'Announcement Center', hint: 'History list in the app' },
  { id: 'e_reload', label: 'E-Reload', hint: 'Feature page' },
  { id: 'orders', label: 'Orders', hint: 'Feature page' },
  { id: 'commission', label: 'My Commission', hint: 'Feature page' },
];
export const placementLabel = (id: string) => PLACEMENTS.find((p) => p.id === id)?.label ?? id;

export const QUIET_SCREENS: { id: string; label: string }[] = [
  { id: 'activation_submit', label: 'Line activation · submit' },
  { id: 'payment', label: 'Payment & top-up' },
  { id: 'e_reload_checkout', label: 'E-Reload checkout' },
  { id: 'kyc_capture', label: 'KYC camera capture' },
];

export const DISMISS_META: Record<DismissMode, { label: string; hint: string }> = {
  dismissible: { label: 'User can dismiss', hint: 'A close button is shown.' },
  pinned: { label: 'Pinned', hint: 'Stays until it ends or is cleared.' },
  ack: { label: 'Requires acknowledgement', hint: 'Stays until the user confirms.' },
};
export const AFTER_DISMISS_META: Record<AfterDismiss, string> = {
  never: 'Never show again',
  next_session: 'Show again next session',
  next_login: 'Show again at next login',
  after_hours: 'Show again after a delay',
  history: 'Keep only in Announcement Center',
};
export const FREQUENCY_META: Record<Frequency, string> = {
  once: 'Once per user',
  session: 'Once per session',
  daily: 'Once per day',
  launch: 'Every app launch',
  until_ack: 'Until acknowledged',
  always: 'Always visible until it ends',
};
export const ENDS_META: Record<EndsMode, string> = {
  schedule: 'At the scheduled end',
  after_days: 'After N days per user',
  record_date: 'At a date on the user record',
  until_cleared: 'Only when cleared',
  maintenance_end: 'When maintenance ends',
};

export const CHANNEL_META: Record<ChannelKey, { label: string; hint: string }> = {
  banner: { label: 'App Banner', hint: 'In-app surface (banner, card, pop-up…)' },
  push: { label: 'Push', hint: 'Lock-screen notification, sent once' },
  inbox: { label: 'App Inbox', hint: 'Kept in Notifications after the banner ends' },
  sms: { label: 'SMS', hint: 'Text message to the registered number' },
  email: { label: 'Email', hint: 'Email to the registered address' },
};

// ---------- Placeholders ----------
export interface PlaceholderDef {
  key: string;
  label: string;
  types: AnnType[] | 'all';
  live: boolean;          // re-computed by the app on each render
  source: string;
  example: string;
  prerequisite?: string;
}
export const PLACEHOLDERS: PlaceholderDef[] = [
  { key: 'first_name', label: 'Recipient first name', types: 'all', live: false, source: 'User · first_name', example: 'Hamza' },
  { key: 'region', label: 'Recipient region', types: 'all', live: false, source: 'User · region', example: 'Central' },
  { key: 'hours', label: 'Hours until maintenance starts', types: ['maintenance'], live: true, source: 'Computed from maintenance start', example: '6' },
  { key: 'start', label: 'Maintenance start time', types: ['maintenance'], live: false, source: 'Maintenance · from', example: '01:00' },
  { key: 'end', label: 'Maintenance end time', types: ['maintenance'], live: false, source: 'Maintenance · to', example: '03:00' },
  { key: 'date', label: 'Maintenance date', types: ['maintenance'], live: false, source: 'Maintenance · date', example: '30 Nov' },
  { key: 'days_left', label: 'Days until the password expires', types: ['password_expiry'], live: true, source: 'User · password_expiry_date', example: '5', prerequisite: 'password_expiry_date must be a stored field on Users.' },
  { key: 'expiry_date', label: 'Password expiry date', types: ['password_expiry'], live: false, source: 'User · password_expiry_date', example: '4 Dec', prerequisite: 'password_expiry_date must be a stored field on Users.' },
  { key: 'countdown', label: 'Live countdown to the “Countdown to” field', types: ['password_expiry', 'policy', 'maintenance'], live: true, source: 'Behavior · Countdown to', example: '2d 4h' },
  { key: 'feature', label: 'Feature screen name', types: ['new_feature'], live: false, source: 'New feature · Opens screen', example: 'Re-print Voucher' },
  { key: 'due_date', label: 'Acknowledgement due date', types: ['policy'], live: false, source: 'Policy · Due by', example: '30 Nov' },
  { key: 'version', label: 'Policy version', types: ['policy'], live: false, source: 'Policy · version', example: 'v2' },
];

// ---------- Audience / trigger rule fields ----------
export type FieldKind = 'enum' | 'multi' | 'number' | 'date' | 'version' | 'text';
export interface FieldDef { id: string; label: string; kind: FieldKind; options?: string[]; stored?: boolean; group: string }

export const REGIONS: Record<string, string[]> = {
  Central: ['Riyadh North', 'Riyadh South', 'Al-Kharj', 'Qassim'],
  Western: ['Jeddah Corniche', 'Makkah', 'Madinah', 'Taif'],
  Eastern: ['Dammam', 'Khobar', 'Al-Ahsa'],
  Southern: ['Abha', 'Jazan', 'Najran'],
  Northern: ['Tabuk', 'Hail', 'Al-Jouf'],
};
export const OPCOS = ['Leading Point', 'TechCorp', 'GlobalSales'];
export const CHANNELS: Record<string, string[]> = {
  Retail: ['Flagship store', 'Mall kiosk'],
  Franchise: ['Gold franchise', 'Silver franchise'],
  Distributor: ['Tier 1', 'Tier 2'],
  'Direct Sales': ['Enterprise', 'SME'],
};
export const HIERARCHY_TYPES = ['Sales', 'Territory', 'Organizational'];
export const ROLES = ['Sales rep', 'Store manager', 'Supervisor', 'Distributor agent', 'Promoter'];
export const PARTNERS = ['Al-Jazeera Mobile', 'Najm Telecom', 'Sahara Connect', 'Rawabi Retail', 'Tamimi Digital', 'Wafa Partners'];
export const DISTRIBUTORS = ['Gulf Distribution Co.', 'Al-Faisal Trading', 'Red Sea Logistics', 'Eastern Link'];
export const GROUPS = ['Dealer app users', 'Franchise dealers', 'Retail champions', 'Store managers', 'Distributor agents', 'Beta testers', 'New joiners (90 days)'];
export const APP_VERSIONS = ['3.1.4', '3.2.0', '3.2.1', '4.0.0', '4.1.0'];

export const RULE_FIELDS: FieldDef[] = [
  { id: 'status', label: 'User status', kind: 'enum', options: ['active', 'inactive', 'suspended'], group: 'User' },
  { id: 'groups', label: 'Groups', kind: 'multi', options: GROUPS, group: 'User' },
  { id: 'role', label: 'User role', kind: 'enum', options: ROLES, group: 'User' },
  { id: 'opco', label: 'OpCo / Brand', kind: 'enum', options: OPCOS, group: 'Organisation' },
  { id: 'channel', label: 'Channel › Type', kind: 'enum', options: Object.keys(CHANNELS), group: 'Organisation' },
  { id: 'subChannel', label: 'Sub-channel', kind: 'enum', options: Object.values(CHANNELS).flat(), group: 'Organisation' },
  { id: 'hierarchyType', label: 'Hierarchy type', kind: 'enum', options: HIERARCHY_TYPES, group: 'Organisation' },
  { id: 'region', label: 'Region', kind: 'enum', options: Object.keys(REGIONS), group: 'Organisation' },
  { id: 'branch', label: 'Branch', kind: 'enum', options: Object.values(REGIONS).flat(), group: 'Organisation' },
  { id: 'salesPartner', label: 'Sales partner', kind: 'enum', options: PARTNERS, group: 'Organisation' },
  { id: 'distributor', label: 'Distributor', kind: 'enum', options: DISTRIBUTORS, group: 'Organisation' },
  { id: 'platform', label: 'Mobile platform', kind: 'enum', options: ['android', 'ios', 'huawei'], group: 'Device' },
  { id: 'appVersion', label: 'App version', kind: 'version', options: APP_VERSIONS, group: 'Device' },
  { id: 'activations30d', label: 'Activations (last 30 days)', kind: 'number', group: 'Performance' },
  { id: 'passwordExpiry', label: 'Password expiry date', kind: 'date', stored: false, group: 'User' },
  { id: 'lastOpen', label: 'Last app open', kind: 'date', group: 'Device' },
];
export const fieldDef = (id: string) => RULE_FIELDS.find((f) => f.id === id);

export const OPS_BY_KIND: Record<FieldKind, { op: RuleOp; label: string }[]> = {
  enum: [{ op: 'in', label: 'is in' }, { op: 'not_in', label: 'is not in' }, { op: 'eq', label: 'is' }, { op: 'neq', label: 'is not' }],
  multi: [{ op: 'contains', label: 'contains' }, { op: 'not_in', label: 'does not contain' }],
  number: [{ op: 'gt', label: '>' }, { op: 'lt', label: '<' }, { op: 'eq', label: '=' }],
  date: [{ op: 'after_now', label: 'is after now' }, { op: 'before_now', label: 'is before now' }, { op: 'is_set', label: 'is set' }],
  version: [{ op: 'gt', label: 'is newer than' }, { op: 'lt', label: 'is older than' }, { op: 'eq', label: 'is' }],
  text: [{ op: 'eq', label: 'is' }, { op: 'contains', label: 'contains' }],
};
export const opLabel = (op: RuleOp) => {
  for (const k of Object.values(OPS_BY_KIND)) { const f = k.find((o) => o.op === op); if (f) return f.label; }
  return op === 'is_set' ? 'is set' : op;
};

// ---------- Trigger models (validated field paths) ----------
export const MODELS: Record<string, {
  label: string;
  dateFields: { id: string; label: string; stored: boolean; note?: string }[];
  recipientPaths: { path: string; label: string }[];
}> = {
  user: {
    label: 'User',
    dateFields: [
      { id: 'password_expiry_date', label: 'Password expiry date', stored: false, note: 'Computed today from last password update + password_security expiry days, and only checked at login. Must become a stored field.' },
      { id: 'created_at', label: 'Created at', stored: true },
      { id: 'last_login', label: 'Last login', stored: true },
    ],
    recipientPaths: [{ path: 'partner_id', label: 'partner_id (the user’s own partner)' }],
  },
  announcement: {
    label: 'Announcement',
    dateFields: [{ id: 'published_at', label: 'Published at', stored: true }],
    recipientPaths: [{ path: 'recipient_partner_ids', label: 'recipient_partner_ids (resolved audience)' }],
  },
  order: {
    label: 'Order',
    dateFields: [{ id: 'created_at', label: 'Created at', stored: true }, { id: 'delivery_due', label: 'Delivery due', stored: true }],
    recipientPaths: [{ path: 'dealer_partner_id', label: 'dealer_partner_id' }],
  },
  commission_cycle: {
    label: 'Commission cycle',
    dateFields: [{ id: 'closing_date', label: 'Closing date', stored: true }],
    recipientPaths: [{ path: 'member_partner_ids', label: 'member_partner_ids' }],
  },
};
export const EVENTS: { id: string; label: string; model: string }[] = [
  { id: 'announcement.published', label: 'Announcement published', model: 'announcement' },
  { id: 'announcement.updated', label: 'Announcement content changed', model: 'announcement' },
  { id: 'user.created', label: 'User created', model: 'user' },
  { id: 'user.password_changed', label: 'Password changed', model: 'user' },
  { id: 'order.completed', label: 'Order completed', model: 'order' },
  { id: 'commission.cycle_closed', label: 'Commission cycle closed', model: 'commission_cycle' },
];

// ---------- Admin roles (demo role switcher) ----------
export const ROLES_ADMIN: Record<RoleId, AdminRole> = {
  super_admin: {
    id: 'super_admin', name: 'Super admin', person: 'Noura Al-Harbi', scopeLabel: 'Entire network',
    scope: {},
    can: { create: true, edit: true, publish: true, approve: true, manage: true, analytics: true, recipients: true, export: true, triggers: true, settings: true },
  },
  central_comms: {
    id: 'central_comms', name: 'Central communications', person: 'Faisal Al-Otaibi', scopeLabel: 'All channels · all regions',
    scope: {},
    can: { create: true, edit: true, publish: true, approve: false, manage: true, analytics: true, recipients: true, export: true, triggers: true, settings: false },
  },
  channel_manager: {
    id: 'channel_manager', name: 'Channel manager', person: 'Reem Al-Zahrani', scopeLabel: 'Retail · Central region',
    scope: { channels: ['Retail'], regions: ['Central'] },
    can: { create: true, edit: true, publish: true, approve: false, manage: true, analytics: true, recipients: true, export: true, triggers: false, settings: false },
  },
  analyst: {
    id: 'analyst', name: 'Analyst (read only)', person: 'Omar Haddad', scopeLabel: 'All channels · read only',
    scope: {},
    can: { create: false, edit: false, publish: false, approve: false, manage: false, analytics: true, recipients: false, export: true, triggers: false, settings: false },
  },
};

export const TIMEZONES: { id: string; label: string; offset: number }[] = [
  { id: 'Asia/Riyadh', label: 'Riyadh (UTC+3)', offset: 180 },
  { id: 'Asia/Dubai', label: 'Dubai (UTC+4)', offset: 240 },
  { id: 'Africa/Cairo', label: 'Cairo (UTC+2)', offset: 120 },
  { id: 'UTC', label: 'UTC', offset: 0 },
];
