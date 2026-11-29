// Simulated user directory (stands in for Users / partners from the backend).
// Deterministic: the same 2,400 records are produced on every load.
import type { DirUser } from './types';
import { REGIONS, OPCOS, CHANNELS, HIERARCHY_TYPES, PARTNERS, DISTRIBUTORS, APP_VERSIONS } from './catalog';

export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function hash(str: string) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) / 4294967296;
}

const FIRST = ['Hamza', 'Sara', 'Omar', 'Layla', 'Faisal', 'Noura', 'Khalid', 'Reem', 'Yousef', 'Maha', 'Abdullah', 'Huda', 'Saad', 'Lama', 'Turki', 'Aisha', 'Majed', 'Rania', 'Nasser', 'Dana', 'Fahad', 'Joud', 'Bandar', 'Hessa', 'Ali', 'Amal', 'Ziyad', 'Ghada', 'Mansour', 'Shahad'];
const LAST = ['Al-Qahtani', 'Al-Otaibi', 'Al-Harbi', 'Al-Zahrani', 'Al-Ghamdi', 'Al-Dossari', 'Al-Shehri', 'Al-Mutairi', 'Al-Anazi', 'Al-Subaie', 'Haddad', 'Al-Juhani'];
const ROLE_BY_CHANNEL: Record<string, string[]> = {
  Retail: ['Sales rep', 'Sales rep', 'Store manager', 'Promoter', 'Supervisor'],
  Franchise: ['Sales rep', 'Store manager', 'Sales rep', 'Supervisor'],
  Distributor: ['Distributor agent', 'Distributor agent', 'Supervisor'],
  'Direct Sales': ['Sales rep', 'Supervisor'],
};

const DAY = 86400000;
const pick = <T,>(r: () => number, arr: T[]) => arr[Math.floor(r() * arr.length)];

function build(): DirUser[] {
  const r = rng(20261129);
  const now = Date.now();
  const regions = Object.keys(REGIONS);
  const regionWeights = [0.32, 0.27, 0.18, 0.12, 0.11];
  const channelKeys = Object.keys(CHANNELS);
  const channelWeights = [0.42, 0.3, 0.18, 0.1];
  const weighted = (w: number[]) => { const x = r(); let acc = 0; for (let i = 0; i < w.length; i++) { acc += w[i]; if (x < acc) return i; } return w.length - 1; };

  const fixed: Partial<DirUser>[] = [
    { name: 'Hamza Al-Qahtani', firstName: 'Hamza', msisdn: '123456789', channel: 'Franchise', region: 'Central', platform: 'android', appVersion: '3.2.1' },
    { name: 'Sara Al-Otaibi', firstName: 'Sara', msisdn: '98765432', channel: 'Retail', region: 'Central', platform: 'ios', appVersion: '3.2.0' },
    { name: 'Omar Al-Harbi', firstName: 'Omar', msisdn: '55512345', channel: 'Franchise', region: 'Western', platform: 'android', appVersion: '3.2.0' },
    { name: 'Layla Al-Zahrani', firstName: 'Layla', msisdn: '66654321', channel: 'Retail', region: 'Central', platform: 'android', appVersion: '3.1.4' },
  ];

  const out: DirUser[] = [];
  for (let i = 0; i < 2400; i++) {
    const f = fixed[i] ?? {};
    const first = f.firstName ?? pick(r, FIRST);
    const name = f.name ?? `${first} ${pick(r, LAST)}`;
    const region = f.region ?? regions[weighted(regionWeights)];
    const channel = f.channel ?? channelKeys[weighted(channelWeights)];
    const platformRoll = r();
    const platform = f.platform ?? (platformRoll < 0.64 ? 'android' : platformRoll < 0.93 ? 'ios' : 'huawei');
    const vRoll = r();
    const appVersion = f.appVersion ?? (platform === 'huawei'
      ? (vRoll < 0.5 ? '3.1.4' : '3.2.0')
      : APP_VERSIONS[vRoll < 0.12 ? 0 : vRoll < 0.34 ? 1 : vRoll < 0.62 ? 2 : vRoll < 0.86 ? 3 : 4]);
    const role = pick(r, ROLE_BY_CHANNEL[channel]);
    const statusRoll = r();
    const status: DirUser['status'] = statusRoll < 0.9 ? 'active' : statusRoll < 0.97 ? 'inactive' : 'suspended';
    const groups: string[] = [];
    if (status === 'active' || r() < 0.5) groups.push('Dealer app users');
    if (channel === 'Franchise') groups.push('Franchise dealers');
    if (role === 'Store manager') groups.push('Store managers');
    if (channel === 'Distributor') groups.push('Distributor agents');
    if (channel === 'Retail' && r() < 0.14) groups.push('Retail champions');
    if (r() < 0.04) groups.push('Beta testers');
    if (r() < 0.1) groups.push('New joiners (90 days)');
    out.push({
      id: `U${(10230 + i * 7).toString()}`,
      partnerId: `P-${(40100 + Math.floor(i / 3)).toString()}`,
      name,
      firstName: first,
      msisdn: f.msisdn ?? `5${Math.floor(10000000 + r() * 89999999)}`,
      opco: i < 4 ? 'Leading Point' : OPCOS[r() < 0.7 ? 0 : r() < 0.6 ? 1 : 2],
      channel,
      subChannel: pick(r, CHANNELS[channel]),
      hierarchyType: pick(r, HIERARCHY_TYPES),
      role,
      region,
      branch: pick(r, REGIONS[region]),
      salesPartner: pick(r, PARTNERS),
      distributor: pick(r, DISTRIBUTORS),
      groups,
      status: i < 4 ? 'active' : status,
      platform,
      appVersion,
      build: 1 + Math.floor(r() * 14),
      activations30d: Math.floor(Math.pow(r(), 1.8) * 60),
      passwordExpiry: new Date(now + Math.round((r() * 100 - 10) * DAY)).toISOString(),
      lastOpen: new Date(now - Math.round(Math.pow(r(), 2.2) * 25 * DAY)).toISOString(),
    });
  }
  // Fixed sample record used by previews: Hamza's password expires in 5 days.
  out[0].passwordExpiry = new Date(now + 5 * DAY + 4 * 3600000).toISOString();
  out[0].groups = ['Dealer app users', 'Franchise dealers'];
  out[0].activations30d = 23;
  return out;
}

export const DIRECTORY: DirUser[] = build();
export const SAMPLE_USERS = DIRECTORY.slice(0, 4);
export const userById = (id: string) => DIRECTORY.find((u) => u.id === id);
