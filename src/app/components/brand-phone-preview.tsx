// Live phone preview for the brand form: renders the dealer app's key screens
// with the brand's colors, logo and splash images, in light or dark mode.
import React, { useState } from 'react';
import { Sun, Moon, Search, Bell, QrCode, ArrowLeftRight, ChevronRight, X, Home, ShoppingBag, User, Globe, LogOut, Palette, Signal, Wifi, BatteryFull } from 'lucide-react';
import type { BrandColors, Mode } from './brand-assets';

export type PreviewScreen = 'splash' | 'loading' | 'home' | 'switcher' | 'profile';
const SCREENS: { key: PreviewScreen; label: string }[] = [
  { key: 'splash', label: 'Splash' },
  { key: 'loading', label: 'Loading' },
  { key: 'home', label: 'Home' },
  { key: 'switcher', label: 'Switcher' },
  { key: 'profile', label: 'Profile' },
];

interface Props {
  brandName: string;
  colors: BrandColors;
  logoUrl: string | null;
  logoDarkUrl: string | null;
  splashLightUrl: string | null;
  splashDarkUrl: string | null;
  hasLottie: boolean;
  /** Screen to show; the form switches it when the user works on a related section. */
  screen: PreviewScreen;
  onScreen: (s: PreviewScreen) => void;
}

/** Translucent version of a hex color. */
const alpha = (hex: string, a: number) => `${hex}${Math.round(a * 255).toString(16).padStart(2, '0')}`;

// Ticket status pills keep fixed status colors in both modes.
const TICKETS = [
  { n: 100, l: 'Progress', fg: '#9a6700', bg: '#fdf0c4', fgD: '#fbd36b', bgD: 'rgba(251,211,107,0.16)' },
  { n: 50, l: 'Closed', fg: '#c4261d', bg: '#fde2df', fgD: '#ff9a92', bgD: 'rgba(255,154,146,0.16)' },
  { n: 20, l: 'Resolved', fg: '#0e7a43', bg: '#d6f3e2', fgD: '#6fe0a3', bgD: 'rgba(111,224,163,0.16)' },
];

export function BrandPhonePreview({ brandName, colors, logoUrl, logoDarkUrl, splashLightUrl, splashDarkUrl, hasLottie, screen, onScreen }: Props) {
  const [mode, setMode] = useState<Mode>('light');
  const c = colors[mode];
  const dark = mode === 'dark';
  const name = brandName.trim() || 'Brand';
  const initial = name[0]?.toUpperCase();
  const logo = dark ? logoDarkUrl ?? logoUrl : logoUrl;
  const splash = dark ? splashDarkUrl : splashLightUrl;
  const line = alpha(c.textMuted, dark ? 0.22 : 0.16);
  const chip = alpha(c.textMuted, dark ? 0.16 : 0.08);

  const Logo = ({ size }: { size: number }) =>
    logo ? (
      <img src={logo} alt="" style={{ width: size, height: size }} className="object-contain" />
    ) : (
      <span style={{ width: size, height: size, background: c.primary, fontSize: size * 0.45 }} className="flex items-center justify-center rounded-[22%] font-bold text-white">{initial}</span>
    );

  const Avatar = ({ letter, on, size = 26 }: { letter: string; on?: boolean; size?: number }) => (
    <span className="flex shrink-0 items-center justify-center rounded-full font-semibold" style={{ width: size, height: size, fontSize: size * 0.42, background: alpha(c.primary, on ? 0.16 : 0.12), color: c.primary }}>{letter}</span>
  );

  const IconBtn = ({ children, dot }: { children: React.ReactNode; dot?: boolean }) => (
    <span className="relative flex size-[30px] items-center justify-center rounded-full" style={{ background: chip, color: c.text }}>
      {children}
      {dot && <span className="absolute right-[7px] top-[6px] size-[6px] rounded-full ring-[1.5px]" style={{ background: c.primary, boxShadow: `0 0 0 1.5px ${c.background}` }} />}
    </span>
  );

  const homeBody = (
    <div className="flex h-full flex-col gap-3 pb-3" style={{ background: c.background, color: c.text }}>
      {/* greeting + actions */}
      <div className="flex items-center gap-1.5 px-3.5">
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-semibold leading-tight">Hello, Agent</p>
          <p className="text-[9.5px] tabular-nums" style={{ color: c.textMuted }}>123456789</p>
        </div>
        <span className="flex h-[30px] items-center gap-1.5 rounded-full pl-[3px] pr-2" style={{ background: chip }}>
          <Avatar letter={initial} size={24} />
          <ArrowLeftRight size={12} style={{ color: c.textMuted }} />
        </span>
        <IconBtn><QrCode size={13} /></IconBtn>
        <IconBtn dot><Bell size={13} fill="currentColor" /></IconBtn>
      </div>

      {/* hero banner */}
      <div className="relative mx-3.5 overflow-hidden rounded-[14px] px-3.5 pb-3 pt-3.5 text-white" style={{ background: c.primary }}>
        <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(120% 140% at 100% 50%, rgba(255,255,255,0.32), rgba(255,255,255,0) 60%)' }} />
        <p className="relative text-[14px] font-bold leading-tight">Unlock Your Potential</p>
        <p className="relative mt-1 text-[10px] leading-snug opacity-85">Drive Sales, Expand Reach<br />Achieve Success</p>
        <div className="relative mt-3.5 flex items-center gap-1">
          <span className="size-[4px] rounded-full bg-white/50" />
          <span className="size-[4px] rounded-full bg-white/50" />
          <span className="h-[4px] w-[14px] rounded-full bg-white" />
        </div>
      </div>

      {/* search */}
      <div className="mx-3.5 flex h-[34px] items-center gap-2 rounded-[10px] border px-3 text-[10.5px]" style={{ background: c.surface, borderColor: line, color: c.textMuted }}>
        <Search size={12} /> Search services
      </div>

      {/* tickets */}
      <div className="mx-3.5 rounded-[12px] border p-2.5" style={{ background: c.surface, borderColor: line }}>
        <div className="mb-2 flex items-center justify-between px-0.5">
          <span className="text-[11.5px] font-semibold">Tickets</span>
          <span className="flex items-center gap-0.5 text-[10px] font-semibold" style={{ color: c.primary }}>See all <ChevronRight size={11} /></span>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {TICKETS.map((t) => (
            <div key={t.l} className="flex flex-col items-center gap-1 rounded-[9px] py-2" style={{ background: chip }}>
              <p className="text-[14px] font-semibold tabular-nums leading-none">{t.n}</p>
              <span className="rounded-full px-1.5 py-[1px] text-[8.5px] font-medium" style={{ background: dark ? t.bgD : t.bg, color: dark ? t.fgD : t.fg }}>{t.l}</span>
            </div>
          ))}
        </div>
      </div>

      {/* tab bar */}
      <div className="mt-auto mx-3.5 flex justify-around rounded-[14px] border py-2" style={{ background: c.surface, borderColor: line }}>
        {[Home, ShoppingBag, User].map((I, i) => <I key={i} size={15} style={{ color: i === 0 ? c.primary : c.textMuted }} />)}
      </div>
    </div>
  );

  let body: React.ReactNode;
  if (screen === 'splash') {
    body = splash ? (
      <img src={splash} alt="" className="size-full object-cover" />
    ) : (
      <div className="flex size-full flex-col items-center justify-center gap-3" style={{ background: c.background, color: c.text }}>
        <Logo size={64} />
        <p className="text-[15px] font-semibold">{name}</p>
        <p className="absolute bottom-6 px-6 text-center text-[9.5px]" style={{ color: c.textMuted }}>Upload a {mode} splash screen to see it here</p>
      </div>
    );
  } else if (screen === 'loading') {
    body = (
      <div className="flex size-full flex-col items-center justify-center gap-4" style={{ background: c.background, color: c.text }}>
        <Logo size={48} />
        <span className="size-[30px] animate-spin rounded-full border-[3px]" style={{ borderColor: alpha(c.primary, 0.2), borderTopColor: c.primary }} />
        <p className="text-[10.5px]" style={{ color: c.textMuted }}>{hasLottie ? 'Loading animation: your Lottie file' : 'Loading…'}</p>
      </div>
    );
  } else if (screen === 'home') {
    body = homeBody;
  } else if (screen === 'switcher') {
    body = (
      <div className="relative size-full">
        {homeBody}
        <div className="absolute inset-0" style={{ background: dark ? 'rgba(0,0,0,0.55)' : 'rgba(15,23,42,0.32)' }} />
        <div className="absolute inset-x-0 bottom-0 rounded-t-[22px] px-3.5 pb-5 pt-2" style={{ background: c.surface, color: c.text, boxShadow: '0 -8px 24px rgba(0,0,0,0.12)' }}>
          <div className="mx-auto h-[4px] w-[40px] rounded-full" style={{ background: line }} />
          <span className="absolute right-3 top-3 flex size-[24px] items-center justify-center rounded-full" style={{ background: chip }}><X size={12} /></span>
          <p className="mt-4 text-center text-[13.5px] font-semibold">Switch Brands</p>
          <p className="mb-3.5 mt-1 text-center text-[9.5px]" style={{ color: c.textMuted }}>Choose the operator you’re selling for</p>
          <div className="flex flex-col gap-2">
            {[{ n: 'Other brand', on: false }, { n: name, on: true }].map((b) => (
              <div key={b.n} className="flex items-center gap-2.5 rounded-[12px] border px-2.5 py-2.5" style={{ borderColor: b.on ? alpha(c.primary, 0.55) : line, background: b.on ? alpha(c.primary, dark ? 0.14 : 0.07) : chip }}>
                <Avatar letter={b.n[0]?.toUpperCase()} on={b.on} />
                <span className="flex-1 truncate text-[11.5px] font-semibold">{b.n}</span>
                {b.on && <span className="rounded-full px-2 py-[2px] text-[8.5px] font-semibold" style={{ background: alpha(c.primary, 0.14), color: c.primary }}>Selected</span>}
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  } else {
    body = (
      <div className="flex size-full flex-col gap-3" style={{ background: c.background, color: c.text }}>
        <div className="mx-3.5 flex flex-col items-center gap-1.5 rounded-[14px] border px-4 py-4" style={{ background: c.surface, borderColor: line }}>
          <span className="flex size-[48px] items-center justify-center rounded-full text-[17px] font-semibold" style={{ background: alpha(c.primary, 0.14), color: c.primary }}>A</span>
          <p className="text-[12.5px] font-semibold">Agent Name</p>
          <span className="rounded-full px-2 py-0.5 text-[9px] font-medium" style={{ background: alpha(c.primary, 0.12), color: c.primary }}>{name} · Retail</span>
        </div>
        <div className="mx-3.5 overflow-hidden rounded-[12px] border" style={{ background: c.surface, borderColor: line }}>
          {[{ I: Globe, l: 'Language', v: 'English' }, { I: Palette, l: 'Appearance', v: dark ? 'Dark' : 'Light' }, { I: ArrowLeftRight, l: 'Switch brand', v: name }].map(({ I, l, v }, i) => (
            <div key={l} className="flex items-center gap-2.5 px-3 py-2.5 text-[10.5px]" style={{ borderTop: i ? `1px solid ${line}` : undefined }}>
              <span className="flex size-[22px] items-center justify-center rounded-full" style={{ background: alpha(c.primary, 0.12), color: c.primary }}><I size={11} /></span>
              <span className="flex-1 font-medium">{l}</span>
              <span className="max-w-[80px] truncate" style={{ color: c.textMuted }}>{v}</span>
              <ChevronRight size={11} style={{ color: c.textMuted }} />
            </div>
          ))}
        </div>
        <div className="mx-3.5 flex items-center gap-2.5 rounded-[12px] border px-3 py-2.5 text-[10.5px] font-medium" style={{ background: c.surface, borderColor: line, color: dark ? '#ff9a92' : '#c4261d' }}>
          <LogOut size={13} /> Log out
        </div>
      </div>
    );
  }

  const statusInk = screen === 'splash' && splash ? '#fff' : c.text;
  const segBtn = (on: boolean) => `flex items-center justify-center gap-1.5 rounded-[8px] text-[13px] transition-colors ${on ? 'bg-lp-surface font-semibold text-lp-brand shadow-[0_1px_2px_rgba(0,11,37,0.08)]' : 'text-lp-ink-2 hover:text-lp-ink'}`;
  return (
    <div className="rounded-[12px] border border-lp-line bg-lp-surface p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-[16px] font-semibold text-lp-ink">Phone preview</p>
        <div role="radiogroup" aria-label="Preview appearance" className="flex rounded-[10px] bg-lp-surface-2 p-1">
          {([['light', Sun, 'Light'], ['dark', Moon, 'Dark']] as const).map(([m, I, l]) => (
            <button key={m} role="radio" aria-checked={mode === m} onClick={() => setMode(m)} className={`${segBtn(mode === m)} h-[30px] px-3`}>
              <I size={14} fill={mode === m ? 'currentColor' : 'none'} /> {l}
            </button>
          ))}
        </div>
      </div>
      <div role="tablist" aria-label="Preview screen" className="mb-5 flex gap-0.5 rounded-[10px] bg-lp-surface-2 p-1">
        {SCREENS.map((s) => (
          <button key={s.key} role="tab" aria-selected={screen === s.key} onClick={() => onScreen(s.key)} className={`${segBtn(screen === s.key)} h-[32px] min-w-0 flex-auto px-1.5 !text-[12px] 2xl:!text-[13px]`}>
            <span className="truncate">{s.label}</span>
          </button>
        ))}
      </div>

      {/* device */}
      <div className="mx-auto w-[272px] rounded-[46px] bg-[#1f2430] p-[9px] shadow-[0_18px_40px_-12px_rgba(0,11,37,0.35)] ring-1 ring-black/5">
        <div className="relative flex h-[540px] flex-col overflow-hidden rounded-[37px]" style={{ background: c.background }}>
          <div className="absolute inset-x-0 top-0 z-10 flex h-[38px] items-center justify-between px-6 text-[11px] font-semibold" style={{ color: statusInk }}>
            <span className="tabular-nums">9:41</span>
            <span className="absolute left-1/2 top-[9px] h-[22px] w-[84px] -translate-x-1/2 rounded-full bg-black" />
            <span className="flex items-center gap-1"><Signal size={11} strokeWidth={2.5} /><Wifi size={11} strokeWidth={2.5} /><BatteryFull size={13} strokeWidth={2} /></span>
          </div>
          <div className={`relative flex-1 overflow-hidden ${screen === 'splash' || screen === 'loading' ? '' : 'pt-[50px]'}`}>{body}</div>
        </div>
      </div>
    </div>
  );
}
