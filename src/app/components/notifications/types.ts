// Notifications module — domain model.
// Announcements are one notification *type* inside the Notifications module.
// They ride the shared engine: templates, channels, triggers, recipients, logs.

export type Lang = 'en' | 'ar';
export interface LText { en: string; ar: string }

export type AnnType = 'maintenance' | 'password_expiry' | 'new_feature' | 'policy' | 'general';

export type AnnStatus =
  | 'draft'
  | 'in_review'
  | 'scheduled'
  | 'active'
  | 'paused'
  | 'expired'
  | 'cancelled';

export type Priority = 'low' | 'normal' | 'high' | 'critical';
export type StyleKey = 'info' | 'warning' | 'critical' | 'success' | 'promotion' | 'feature' | 'policy' | 'custom';
export type Format = 'banner' | 'card' | 'popup' | 'bottom_sheet' | 'fullscreen';
export type IconKey =
  | 'megaphone' | 'info' | 'alert' | 'lock' | 'wrench' | 'gift' | 'check'
  | 'sparkles' | 'graduation' | 'shield' | 'calendar' | 'bell';

export type Category =
  | 'general' | 'information' | 'system_update' | 'maintenance' | 'warning'
  | 'critical_notice' | 'promotion' | 'training' | 'new_feature' | 'policy' | 'security';

export type ActionKind =
  | 'none' | 'details' | 'screen' | 'url' | 'document' | 'support' | 'change_password' | 'acknowledge';

export interface AnnAction {
  kind: ActionKind;
  label: LText;
  /** For kind 'details': open the details in a bottom sheet (default) or a new page. */
  detailsView?: 'sheet' | 'page';
  linkType?: string;   // Link Type id (shared with push notifications)
  url?: string;
  documentId?: string;
}

export interface Appearance {
  format: Format;
  style: StyleKey;
  icon: IconKey;
  custom: { bg: string; fg: string; accent: string };
  imageUrl?: string;
}

export type RuleOp = 'is_set' | 'is_not_set' | 'eq' | 'neq' | 'in' | 'not_in' | 'contains' | 'gt' | 'lt' | 'after_now' | 'before_now';
export interface Rule { id: string; field: string; op: RuleOp; value?: string | number | string[] }

export interface PlatformRule { enabled: boolean; minVersion: string; minBuild: string }

export type AudienceMode = 'all' | 'groups' | 'users' | 'filter';
export interface Audience {
  mode: AudienceMode;
  groups: string[];
  users: string[];
  rules: Rule[];
  excludeGroups: string[];
  excludeUsers: string[];
  platforms: { android: PlatformRule; ios: PlatformRule; huawei: PlatformRule };
  savedAudienceId?: string;
}

export type Recurrence = 'none' | 'daily' | 'weekly' | 'monthly';
export interface Schedule {
  mode: 'now' | 'scheduled';
  start: string;      // local 'YYYY-MM-DDTHH:mm' in timezone
  end: string;        // local, '' when noEnd
  noEnd: boolean;
  timezone: string;
  recurrence: Recurrence;
  recurrenceUntil: string;
  /** Days of the week it shows (0 = Sunday … 6 = Saturday). Missing = every day. */
  days?: number[];
  /** When true, the time parts of start/end are a daily window (shows only between those hours each day). */
  dailyHours?: boolean;
}

export interface MaintenanceCfg { date: string; from: string; to: string; hoursBefore: number; detailsLink?: boolean }
export interface PasswordCfg { daysBefore: number; triggerId: string }
export interface FeatureCfg { linkType: string; clearWhenTried: boolean }
export interface PolicyCfg {
  summary: LText;
  body: LText;
  requiresAck: boolean;
  checkboxText: LText;
  buttonLabel: LText;
  dueBy: string; // local datetime
  afterDue: 'overdue_style' | 'keep' | 'escalate_popup';
  reminder: 'none' | '24h' | '48h' | 'weekly';
  version: number;
  reackOnChange: boolean;
}

export type DismissMode = 'dismissible' | 'pinned' | 'ack';
export type AfterDismiss = 'never' | 'next_session' | 'next_login' | 'after_hours' | 'history';
export type Frequency = 'once' | 'session' | 'daily' | 'launch' | 'until_ack' | 'always';
export type EndsMode = 'schedule' | 'after_days' | 'record_date' | 'until_cleared' | 'maintenance_end';

export interface Behavior {
  dismissal: DismissMode;
  afterDismiss: AfterDismiss;
  reappearHours: number;
  frequency: Frequency;
  placements: string[];
  ends: EndsMode;
  endsAfterDays: number;
  clearWhenNotMatching: boolean;
  clearOnTap: boolean;
  countdownTo: string; // field id or ''
  dedup: { enabled: boolean; windowDays: number };
}

export interface Channels {
  banner: boolean;
  push: { enabled: boolean; title: LText; body: LText };
  inbox: { enabled: boolean; title: LText; summary: LText };
  sms: { enabled: boolean; text: LText };
  email: { enabled: boolean; subject: LText; body: LText };
  forceSend: boolean;
}

export interface Attachment { id: string; name: string; size: number; kind: 'pdf' | 'image' | 'doc' }

export interface Approval {
  requestedBy: string;
  requestedAt: string;
  decidedBy?: string;
  decidedAt?: string;
  decision?: 'approved' | 'rejected';
  note?: string;
}

export interface Announcement {
  id: string;
  name: string;           // internal name
  type: AnnType;
  category: Category;
  status: AnnStatus;
  priority: Priority;
  title: LText;
  message: LText;
  details: LText;         // rich text (lightweight markdown)
  attachments: Attachment[];
  appearance: Appearance;
  primaryAction: AnnAction;
  secondaryAction: AnnAction;
  audience: Audience;
  schedule: Schedule;
  maintenance: MaintenanceCfg;
  password: PasswordCfg;
  feature: FeatureCfg;
  policy: PolicyCfg;
  behavior: Behavior;
  channels: Channels;
  templateId?: string;
  ownerScope: string;     // scope id of the creating admin
  createdBy: string;
  createdAt: string;      // ISO
  updatedAt: string;      // ISO
  publishedAt?: string;   // ISO
  pausedAt?: string;
  cancelledAt?: string;
  approval?: Approval;
  seed: number;           // deterministic simulation seed
}

// ---------- Shared engine objects ----------

export type ChannelKey = 'sms' | 'email' | 'push' | 'inbox' | 'banner';

export interface NotificationTemplate {
  id: string;
  name: string;
  category: 'Announcement' | 'User' | 'Orders' | 'Commission' | 'Security';
  severity: 'Low' | 'Mid' | 'High' | 'Critical';
  channels: ChannelKey[];
  annType?: AnnType;       // when it seeds an announcement type
  description: string;
  builtIn: boolean;
  forceSend: boolean;
  preset?: Partial<Pick<Announcement, 'title' | 'message' | 'appearance' | 'priority' | 'category' | 'primaryAction' | 'behavior'>>;
  triggerIds: string[];
  updatedAt: string;
}

export interface TriggerRecipients { mode: 'field_path' | 'audience'; fieldPath: string }

export interface Trigger {
  id: string;
  name: string;
  kind: 'time' | 'event';
  active: boolean;
  templateId: string;
  model: string;           // e.g. 'user', 'announcement', 'order'
  dateField: string;       // for time-based
  offsetDays: number;      // negative = before
  event: string;           // for event-based
  rules: Rule[];
  recipients: TriggerRecipients;
  dedup: { enabled: boolean; windowDays: number };
  lastRunAt?: string;
  createdBy: string;
  updatedAt: string;
}

export type LogStatus = 'sent' | 'skipped' | 'failed' | 'cleared' | 'deduplicated' | 'resolved';
export interface ExecLog {
  id: string;
  at: string;
  source: 'trigger' | 'announcement' | 'system';
  sourceId: string;
  sourceName: string;
  event: string;
  channel?: ChannelKey;
  recipient?: string;
  status: LogStatus;
  reason: string;
  trace?: string[];
}

export interface AuditEntry {
  id: string;
  at: string;
  actor: string;
  role: string;
  action: string;
  target: string;
  targetId: string;
  detail?: string;
}

export interface SavedAudience { id: string; name: string; audience: Audience; createdBy: string; updatedAt: string }
export interface AppearancePreset { id: string; name: string; appearance: Appearance }

export type RoleId = 'super_admin' | 'central_comms' | 'channel_manager' | 'analyst';
export interface AdminRole {
  id: RoleId;
  name: string;
  person: string;
  scopeLabel: string;
  scope: { channels?: string[]; regions?: string[] };
  can: {
    create: boolean; edit: boolean; publish: boolean; approve: boolean;
    manage: boolean; analytics: boolean; recipients: boolean; export: boolean;
    triggers: boolean; settings: boolean;
  };
}

export interface ModuleSettings {
  approvalEnabled: boolean;
  approvalRules: { critical: boolean; allUsers: boolean; blocking: boolean; everything: boolean };
  roleId: RoleId;
  quietScreens: string[];
  maxPopupsPerSession: number;
}

export interface NotifState {
  version: number;
  announcements: Announcement[];
  templates: NotificationTemplate[];
  triggers: Trigger[];
  logs: ExecLog[];
  audit: AuditEntry[];
  savedAudiences: SavedAudience[];
  appearancePresets: AppearancePreset[];
  settings: ModuleSettings;
}

// ---------- Directory (simulated system records) ----------
export interface DirUser {
  id: string;
  partnerId: string;
  name: string;
  firstName: string;
  msisdn: string;
  opco: string;
  channel: string;
  subChannel: string;
  hierarchyType: string;
  role: string;
  region: string;
  branch: string;
  salesPartner: string;
  distributor: string;
  groups: string[];
  status: 'active' | 'inactive' | 'suspended';
  platform: 'android' | 'ios' | 'huawei';
  appVersion: string;
  build: number;
  activations30d: number;
  passwordExpiry: string; // ISO date
  lastOpen: string;       // ISO
}
