// Inventory Management module · mock data and scope engine for Stock at a Glance.
// Every number on the page is derived from HOLDINGS below, filtered through the
// viewer's authorized scope. Production must enforce the same scope on the backend.

export type Category = 'SIM Cards' | 'eSIM' | 'Starter Kits' | 'Recharge Cards' | 'Devices' | 'Routers';
export const CATEGORIES: Category[] = ['SIM Cards', 'eSIM', 'Starter Kits', 'Recharge Cards', 'Devices', 'Routers'];

export interface Product { id: string; code: string; name: string; category: Category }

export type Level =
  | 'Regional Manager' | 'Account Manager' | 'Account Supervisor' | 'Sales Partner'
  | 'Sales Promoter' | 'Distributor' | 'POS';
export const LEVELS: Level[] = ['Regional Manager', 'Account Manager', 'Account Supervisor', 'Sales Partner', 'Sales Promoter', 'Distributor', 'POS'];

export type NodeKind = 'channel' | 'group' | 'member';
export interface Node {
  id: string;
  kind: NodeKind;
  name: string;
  code: string;
  level?: Level;
  /** Wholesale tier for distributors (L1 buys from the operator, L2 from an L1). */
  wholesale?: 'Wholesale L1' | 'Wholesale L2';
  parentId: string | null;
  channelId: string;
  childIds: string[];
}

export interface Holding { added: number; onHand: number; consumed: number }
export interface Totals extends Holding { holders: number; products: number }

export const PRODUCTS: Product[] = [
  { id: 'p01', code: 'SIM-PRE', name: 'Prepaid SIM', category: 'SIM Cards' },
  { id: 'p02', code: 'SIM-POST', name: 'Postpaid SIM', category: 'SIM Cards' },
  { id: 'p03', code: 'SIM-DATA', name: 'Data-only SIM', category: 'SIM Cards' },
  { id: 'p04', code: 'ESIM-KIT', name: 'eSIM Activation Kit', category: 'eSIM' },
  { id: 'p05', code: 'ESIM-TRV', name: 'eSIM Travel Pack', category: 'eSIM' },
  { id: 'p06', code: 'SK-GO5', name: 'Prepaid Starter Kit – Go 5', category: 'Starter Kits' },
  { id: 'p07', code: 'SK-GO7', name: 'Prepaid Starter Kit – Go 7', category: 'Starter Kits' },
  { id: 'p08', code: 'SK-PLUS', name: 'Starter Kit – Go Plus', category: 'Starter Kits' },
  { id: 'p09', code: 'RCV-1', name: 'Recharge Voucher – 1 KD', category: 'Recharge Cards' },
  { id: 'p10', code: 'RCV-5', name: 'Recharge Voucher – 5 KD', category: 'Recharge Cards' },
  { id: 'p11', code: 'RCV-10', name: 'Recharge Voucher – 10 KD', category: 'Recharge Cards' },
  { id: 'p12', code: 'DEV-4GE', name: '4G Smartphone – Entry', category: 'Devices' },
  { id: 'p13', code: 'DEV-MIFI', name: '4G Mobile WiFi', category: 'Devices' },
  { id: 'p14', code: 'RTR-5G', name: '5G Router', category: 'Routers' },
  { id: 'p15', code: 'RTR-HBB', name: 'Home Broadband Router', category: 'Routers' },
];
export const productById = new Map(PRODUCTS.map((p) => [p.id, p]));

// ---------------------------------------------------------------- hierarchy
type Spec = [kind: NodeKind, code: string, name: string, level?: Level, children?: Spec[], wholesale?: Node['wholesale']];
const m = (code: string, name: string, level: Level, children?: Spec[], wholesale?: Node['wholesale']): Spec => ['member', code, name, level, children, wholesale];

const TREE: Spec[] = [
  ['channel', 'CH-DS', 'Direct Sales', undefined, [
    m('RM-1001', 'Faisal Al-Mutairi', 'Regional Manager', [
      m('AM-2001', 'Noura Al-Enezi', 'Account Manager', [
        m('AS-3001', 'Khalid Al-Ajmi', 'Account Supervisor', [
          m('SP-4001', 'Omar Al-Rashidi', 'Sales Partner', [m('PR-5001', 'Yousef Al-Hajri', 'Sales Promoter'), m('PR-5002', 'Hind Al-Kandari', 'Sales Promoter')]),
          m('SP-4002', 'Reem Al-Shammari', 'Sales Partner', [m('PR-5003', 'Majed Al-Fadhli', 'Sales Promoter')]),
        ]),
        m('AS-3002', 'Sara Al-Azmi', 'Account Supervisor', [m('SP-4003', 'Fahad Al-Dosari', 'Sales Partner')]),
      ]),
      m('AM-2002', 'Abdullah Al-Sabah', 'Account Manager', [
        m('SP-4004', 'Lama Al-Khaldi', 'Sales Partner', [m('PR-5004', 'Turki Al-Otaibi', 'Sales Promoter'), m('PR-5005', 'Nouf Al-Harbi', 'Sales Promoter')]),
        m('SP-4005', 'Bader Al-Saleh', 'Sales Partner'),
      ]),
    ]),
    m('RM-1002', 'Hassan Al-Awadhi', 'Regional Manager', [
      m('AM-2003', 'Mona Behbehani', 'Account Manager', [
        m('AS-3003', 'Ziyad Al-Qattan', 'Account Supervisor', [
          m('SP-4006', 'Rakan Al-Mulla', 'Sales Partner', [m('PR-5006', 'Jawaher Al-Roumi', 'Sales Promoter')]),
          m('SP-4007', 'Ahmed Dashti', 'Sales Partner'),
        ]),
      ]),
      m('AM-2004', 'Waleed Al-Bahar', 'Account Manager', [
        m('SP-4008', 'Dana Al-Ghanim', 'Sales Partner', [m('PR-5007', 'Saad Al-Nasser', 'Sales Promoter'), m('PR-5008', 'Ghadi Al-Yaqout', 'Sales Promoter')]),
      ]),
    ]),
  ]],
  ['channel', 'CH-IS', 'Indirect Sales', undefined, [
    ['group', 'GR-WH', 'Wholesale', undefined, [
      m('DST-6001', 'Al-Waha Distribution', 'Distributor', [
        m('DST-6101', 'Hawalli Mobile Trading', 'Distributor', [m('POS-7001', 'Salmiya Mobile Corner', 'POS'), m('POS-7002', 'Hawalli Phones', 'POS')], 'Wholesale L2'),
        m('DST-6102', 'Farwaniya Telecom Supply', 'Distributor', [m('POS-7003', 'Khaitan Connect', 'POS')], 'Wholesale L2'),
      ], 'Wholesale L1'),
      m('DST-6002', 'Gulf Gate Telecom', 'Distributor', [
        m('DST-6103', 'Ahmadi Mobile Hub', 'Distributor', [m('POS-7004', 'Fahaheel Mobile', 'POS'), m('POS-7005', 'Mangaf Phone Center', 'POS')], 'Wholesale L2'),
        m('POS-7006', 'Jahra Telecom', 'POS'),
      ], 'Wholesale L1'),
      m('DST-6003', 'Capital Trading Co.', 'Distributor', [m('POS-7007', 'Sharq Mobile', 'POS'), m('POS-7008', 'Mirqab Connect', 'POS')], 'Wholesale L1'),
    ]],
    ['group', 'GR-RT', 'Retail', undefined, [
      m('POS-7101', 'Avenues Mobile Kiosk', 'POS'),
      m('POS-7102', '360 Mall Connect', 'POS'),
      m('POS-7103', 'Marina Mall Phones', 'POS'),
      m('POS-7104', 'Fintas Mobile', 'POS'),
      m('POS-7105', 'Sabah Al-Salem Telecom', 'POS'),
    ]],
  ]],
  ['channel', 'CH-MT', 'Modern Trade', undefined, [
    m('AM-2101', 'Rania Al-Failakawi', 'Account Manager', [
      m('POS-7201', 'X-cite – Al Rai', 'POS'), m('POS-7202', 'X-cite – The Avenues', 'POS'), m('POS-7203', 'Eureka – Salmiya', 'POS'),
    ]),
    m('AM-2102', 'Tariq Al-Mansour', 'Account Manager', [
      m('POS-7204', 'Lulu – Al Qurain', 'POS'), m('POS-7205', 'Sultan Center – Shuwaikh', 'POS'), m('POS-7206', 'Lulu – Dajeej', 'POS'),
    ]),
  ]],
];

export const NODES = new Map<string, Node>();
export const CHANNEL_IDS: string[] = [];
(function build(specs: Spec[], parentId: string | null, channelId: string | null) {
  for (const [kind, code, name, level, children, wholesale] of specs) {
    const id = code;
    const ch = kind === 'channel' ? id : channelId!;
    NODES.set(id, { id, kind, name, code, level, wholesale, parentId, channelId: ch, childIds: (children ?? []).map((c) => c[1]) });
    if (kind === 'channel') CHANNEL_IDS.push(id);
    if (children) build(children, id, ch);
  }
})(TREE, null, null);
export const node = (id: string) => NODES.get(id)!;
export const MEMBER_IDS = [...NODES.values()].filter((n) => n.kind === 'member').map((n) => n.id);

// ---------------------------------------------------------------- holdings
function rng(seed: number) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const rand = rng(20261203);
const between = (a: number, b: number) => Math.round(a + rand() * (b - a));

/** Which product codes each level tends to carry, and how much. */
const PROFILE: Record<Level, { codes: string[]; chance: number; range: [number, number] }> = {
  'Regional Manager': { codes: [], chance: 0, range: [0, 0] },
  'Account Manager': { codes: ['SIM-PRE', 'SK-GO5', 'RCV-5'], chance: 0.35, range: [20, 160] },
  'Account Supervisor': { codes: ['SIM-PRE', 'SK-GO5', 'SK-GO7', 'ESIM-KIT'], chance: 0.45, range: [30, 240] },
  'Sales Partner': { codes: ['SIM-PRE', 'SIM-POST', 'SIM-DATA', 'ESIM-KIT', 'SK-GO5', 'SK-GO7', 'SK-PLUS', 'RCV-1', 'RCV-5'], chance: 0.6, range: [40, 520] },
  'Sales Promoter': { codes: ['SIM-PRE', 'SK-GO5', 'SK-GO7', 'RCV-1'], chance: 0.65, range: [10, 140] },
  Distributor: { codes: ['SIM-PRE', 'SIM-DATA', 'SK-GO5', 'SK-GO7', 'SK-PLUS', 'RCV-1', 'RCV-5', 'RCV-10', 'DEV-4GE', 'RTR-5G', 'RTR-HBB'], chance: 0.75, range: [600, 9000] },
  POS: { codes: ['SIM-PRE', 'SIM-POST', 'ESIM-KIT', 'ESIM-TRV', 'SK-GO5', 'SK-GO7', 'RCV-1', 'RCV-5', 'RCV-10', 'DEV-4GE', 'RTR-5G', 'RTR-HBB'], chance: 0.5, range: [15, 420] },
};

/** HOLDINGS[memberId][productId] — stock held directly by that member. */
export const HOLDINGS: Record<string, Record<string, Holding>> = {};
for (const id of MEMBER_IDS) {
  const n = node(id);
  const prof = PROFILE[n.level!];
  const scale = n.wholesale === 'Wholesale L1' ? 2.2 : n.wholesale === 'Wholesale L2' ? 0.6 : n.channelId === 'CH-MT' ? 1.4 : 1;
  const row: Record<string, Holding> = {};
  for (const code of prof.codes) {
    if (rand() > prof.chance) continue;
    const p = PRODUCTS.find((x) => x.code === code)!;
    const base = Math.round(between(prof.range[0], prof.range[1]) * scale);
    // Home broadband routers are fully consumed everywhere (end of stock).
    let onHand = code === 'RTR-HBB' ? 0 : rand() < 0.1 ? 0 : base;
    const consumed = Math.round(base * (0.15 + rand() * 1.4));
    // Transfers, returns and adjustments: Added is not always On hand + Consumed.
    const adjust = rand() < 0.3 ? Math.round(base * rand() * 0.08) : 0;
    if (code === 'RTR-5G' && n.level === 'POS') onHand = Math.round(onHand * 0.2);
    row[p.id] = { added: onHand + consumed + adjust, onHand, consumed };
  }
  HOLDINGS[id] = row;
}

// ---------------------------------------------------------------- roles & scope
export type Role = 'admin' | 'owner';
/** The demo owner: a Regional Manager who sees only their own branch. */
export const OWNER_ID = 'RM-1001';

export type ScopeKey = 'all' | `channel:${string}` | `member:${string}` | 'own+team' | 'own' | 'team';

export function scopeOptions(role: Role): { value: ScopeKey; label: string; group?: string }[] {
  if (role === 'owner') return [
    { value: 'own+team', label: 'My stock & hierarchy' },
    { value: 'own', label: 'My stock' },
    { value: 'team', label: 'My hierarchy' },
  ];
  return [
    { value: 'all', label: 'All members' },
    ...CHANNEL_IDS.map((c) => ({ value: `channel:${c}` as ScopeKey, label: node(c).name, group: 'Channel' })),
    ...MEMBER_IDS.filter((id) => node(id).childIds.length > 0).map((id) => ({ value: `member:${id}` as ScopeKey, label: `${node(id).name} · ${id}`, group: 'Member and their hierarchy' })),
  ];
}
export const defaultScope = (role: Role): ScopeKey => (role === 'owner' ? 'own+team' : 'all');

export function descendants(id: string): string[] {
  const out: string[] = [];
  const walk = (x: string) => { for (const c of node(x).childIds) { out.push(c); walk(c); } };
  walk(id);
  return out;
}
export function ancestors(id: string): string[] {
  const out: string[] = [];
  let p = node(id).parentId;
  while (p) { out.unshift(p); p = node(p).parentId; }
  return out;
}

export interface Scope {
  key: ScopeKey;
  label: string;
  /** Members whose own stock counts in this scope. */
  stock: Set<string>;
  /** Nodes the viewer may see (structure included). */
  visible: Set<string>;
  /** Top nodes of the visible tree. */
  roots: string[];
}

export function resolveScope(role: Role, key: ScopeKey): Scope {
  const label = scopeOptions(role).find((o) => o.value === key)?.label ?? '';
  const membersOf = (ids: string[]) => ids.filter((x) => node(x).kind === 'member');
  if (role === 'owner') {
    const team = membersOf(descendants(OWNER_ID));
    const stock = new Set(key === 'own' ? [OWNER_ID] : key === 'team' ? team : [OWNER_ID, ...team]);
    return { key, label, stock, visible: new Set(key === 'own' ? [OWNER_ID] : [OWNER_ID, ...team]), roots: [OWNER_ID] };
  }
  if (key.startsWith('channel:')) {
    const c = key.slice(8);
    const all = descendants(c);
    return { key, label, stock: new Set(membersOf(all)), visible: new Set([c, ...all]), roots: [c] };
  }
  if (key.startsWith('member:')) {
    const id = key.slice(7);
    const all = [id, ...descendants(id)];
    return { key, label, stock: new Set(membersOf(all)), visible: new Set(all), roots: [id] };
  }
  return { key, label, stock: new Set(MEMBER_IDS), visible: new Set(NODES.keys()), roots: [...CHANNEL_IDS] };
}

// ---------------------------------------------------------------- aggregation
const ZERO: Holding = { added: 0, onHand: 0, consumed: 0 };
export const add = (a: Holding, b: Holding): Holding => ({ added: a.added + b.added, onHand: a.onHand + b.onHand, consumed: a.consumed + b.consumed });

/** Stock held directly by one node, limited to the scope (structure nodes hold nothing). */
export function own(scope: Scope, id: string, productIds?: Set<string> | null): Holding {
  if (!scope.stock.has(id)) return ZERO;
  let h = ZERO;
  for (const [pid, v] of Object.entries(HOLDINGS[id] ?? {})) if (!productIds || productIds.has(pid)) h = add(h, v);
  return h;
}

/** Own / descendant / total stock for one node. Descendants are counted once each. */
export function split(scope: Scope, id: string, productIds?: Set<string> | null) {
  const o = own(scope, id, productIds);
  let team = ZERO;
  for (const d of descendants(id)) team = add(team, own(scope, d, productIds));
  return { own: o, team, total: add(o, team) };
}

/** Per-product totals over a set of members. */
export function productTotals(members: Iterable<string>): Map<string, Totals> {
  const out = new Map<string, Totals>(PRODUCTS.map((p) => [p.id, { ...ZERO, holders: 0, products: 0 }]));
  for (const id of members) {
    for (const [pid, v] of Object.entries(HOLDINGS[id] ?? {})) {
      const t = out.get(pid)!;
      t.added += v.added; t.onHand += v.onHand; t.consumed += v.consumed;
      if (v.onHand > 0) t.holders += 1;
    }
  }
  return out;
}

export function summarize(members: Iterable<string>, productIds?: Set<string> | null) {
  const list = [...members];
  const totals = productTotals(list);
  let onHand = 0, consumed = 0, added = 0, productsInStock = 0;
  for (const [pid, t] of totals) {
    if (productIds && !productIds.has(pid)) continue;
    onHand += t.onHand; consumed += t.consumed; added += t.added;
    if (t.onHand > 0) productsInStock += 1;
  }
  const holding = list.filter((id) => Object.entries(HOLDINGS[id] ?? {}).some(([pid, v]) => (!productIds || productIds.has(pid)) && v.onHand > 0)).length;
  return { onHand, consumed, added, productsInStock, holding, members: list.length };
}

/** Members whose stock counts, limited to a node's subtree. */
export function stockMembersUnder(scope: Scope, id: string, mode: 'own' | 'team' | 'total'): string[] {
  const ids = mode === 'own' ? [id] : mode === 'team' ? descendants(id) : [id, ...descendants(id)];
  return ids.filter((x) => scope.stock.has(x));
}

export const fmt = (n: number) => n.toLocaleString('en-US');
export const pctFmt = (v: number) => `${(v * 100).toFixed(v > 0 && v < 0.001 ? 2 : 1)}%`;

/** Breadcrumb of names from the channel down to the node, clipped to what the viewer may see. */
export function trail(scope: Scope, id: string): string[] {
  return [...ancestors(id), id].filter((x) => scope.visible.has(x)).map((x) => node(x).name);
}
