// Live phone preview for the brand form: renders the dealer app's key screens
// with the brand's colors, logo and splash images, in light or dark mode.
import React, { useState } from 'react';
import { Sun, Moon, Search, Bell, LayoutGrid, ArrowLeftRight, ChevronRight, X, Home, ShoppingBag, User, Globe, LogOut, Palette } from 'lucide-react';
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

export function BrandPhonePreview({ brandName, colors, logoUrl, logoDarkUrl, splashLightUrl, splashDarkUrl, hasLottie, screen, onScreen }: Props) {
  const [mode, setMode] = useState<Mode>('light');
  const c = colors[mode];
  const name = brandName.trim() || 'Brand';
  const logo = mode === 'dark' ? logoDarkUrl ?? logoUrl : logoUrl;
  const splash = mode === 'dark' ? splashDarkUrl : splashLightUrl;
  const accent = c.secondary || c.primary;

  const Logo = ({ size }: { size: number }) =>
    logo ? (
      <img src={logo} alt="" style={{ width: size, height: size }} className="object-contain" />
    ) : (
      <span style={{ width: size, height: size, background: c.primary, fontSize: size * 0.45 }} className="flex items-center justify-center rounded-[22%] font-bold text-white">{name[0]?.toUpperCase()}</span>
    );

  const homeBody = (
    <div className="flex h-full flex-col" style={{ background: c.background, color: c.text }}>
      <div className="flex items-center gap-2 px-4 pb-3 pt-1">
        <div className="min-w-0 flex-1">
          <p className="text-[12.5px] font-semibold">Hello, Agent</p>
          <p className="text-[9.5px]" style={{ color: c.textMuted }}>ID 100245</p>
        </div>
        <span className="flex h-[24px] items-center gap-1 rounded-full px-1.5" style={{ background: alpha(c.primary, 0.14) }}>
          <span className="flex size-[16px] items-center justify-center rounded-full text-[8.5px] font-bold text-white" style={{ background: c.primary }}>{name[0]?.toUpperCase()}</span>
          <ArrowLeftRight size={11} style={{ color: c.primary }} />
        </span>
        <LayoutGrid size={15} style={{ color: c.textMuted }} />
        <Bell size={15} style={{ color: c.textMuted }} />
      </div>
      <div className="mx-4 rounded-[12px] p-3.5 text-white" style={{ background: c.primary }}>
        <p className="text-[12px] font-semibold">Today’s target</p>
        <p className="mt-0.5 text-[9.5px] opacity-80">18 of 25 activations</p>
        <div className="mt-2.5 h-[5px] rounded-full bg-white/25"><div className="h-full w-[72%] rounded-full bg-white" /></div>
      </div>
      <div className="mx-4 mt-3 flex h-[30px] items-center gap-2 rounded-[8px] px-2.5 text-[10px]" style={{ background: c.surface, color: c.textMuted }}>
        <Search size={11} /> Search services
      </div>
      <div className="mx-4 mt-3 rounded-[10px] p-3" style={{ background: c.surface }}>
        <div className="mb-2 flex items-center justify-between text-[10.5px]">
          <span className="font-semibold">This week</span>
          <span className="flex items-center text-[9.5px] font-medium" style={{ color: c.primary }}>See all <ChevronRight size={10} /></span>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {[{ n: '42', l: 'Orders' }, { n: '17', l: 'Visits' }, { n: '9', l: 'Reloads' }].map((s) => (
            <div key={s.l} className="rounded-[8px] py-2 text-center" style={{ background: alpha(accent, 0.1) }}>
              <p className="text-[13px] font-semibold">{s.n}</p>
              <p className="text-[8.5px] font-medium" style={{ color: accent }}>{s.l}</p>
            </div>
          ))}
        </div>
      </div>
      <div className="mt-auto flex justify-around border-t px-4 py-2" style={{ background: c.surface, borderColor: alpha(c.textMuted, 0.15) }}>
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
        <p className="absolute bottom-6 text-[9.5px]" style={{ color: c.textMuted }}>Upload a {mode} splash screen to see it here</p>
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
        <div className="absolute inset-0 bg-black/40" />
        <div className="absolute inset-x-0 bottom-0 rounded-t-[18px] px-4 pb-5 pt-2" style={{ background: c.surface, color: c.text }}>
          <div className="mx-auto mb-2 h-[4px] w-[36px] rounded-full" style={{ background: alpha(c.textMuted, 0.3) }} />
          <span className="absolute right-3 top-3 flex size-[20px] items-center justify-center rounded-full" style={{ background: alpha(c.textMuted, 0.12) }}><X size={11} /></span>
          <p className="mt-2 text-center text-[12.5px] font-semibold">Switch Brands</p>
          <p className="mb-3 text-center text-[9.5px]" style={{ color: c.textMuted }}>Choose the operator you’re selling for</p>
          {[{ n: 'Other brand', on: false }, { n: name, on: true }].map((b) => (
            <div key={b.n} className="mb-2 flex items-center gap-2.5 rounded-[10px] border px-3 py-2.5" style={{ borderColor: b.on ? c.primary : 'transparent', background: b.on ? alpha(c.primary, 0.08) : c.background }}>
              <span className="flex size-[22px] items-center justify-center rounded-full text-[9.5px] font-bold" style={{ background: b.on ? c.primary : alpha(c.textMuted, 0.18), color: b.on ? '#fff' : c.textMuted }}>{b.n[0]?.toUpperCase()}</span>
              <span className="flex-1 truncate text-[11px] font-medium">{b.n}</span>
              {b.on && <span className="rounded-full px-1.5 py-0.5 text-[8.5px] font-semibold" style={{ background: alpha(c.primary, 0.15), color: c.primary }}>Selected</span>}
            </div>
          ))}
        </div>
      </div>
    );
  } else {
    body = (
      <div className="flex size-full flex-col" style={{ background: c.background, color: c.text }}>
        <div className="flex flex-col items-center gap-1.5 px-4 pb-4 pt-3" style={{ background: c.surface }}>
          <span className="flex size-[48px] items-center justify-center rounded-full text-[17px] font-semibold text-white" style={{ background: c.primary }}>A</span>
          <p className="text-[12.5px] font-semibold">Agent Name</p>
          <span className="rounded-full px-2 py-0.5 text-[9px] font-medium" style={{ background: alpha(accent, 0.14), color: accent }}>{name} · Retail</span>
        </div>
        <div className="mx-4 mt-3 overflow-hidden rounded-[10px]" style={{ background: c.surface }}>
          {[{ I: Globe, l: 'Language', v: 'English' }, { I: Palette, l: 'Appearance', v: mode === 'dark' ? 'Dark' : 'Light' }, { I: ArrowLeftRight, l: 'Switch brand', v: name }].map(({ I, l, v }, i) => (
            <div key={l} className="flex items-center gap-2.5 px-3 py-2.5 text-[10.5px]" style={{ borderTop: i ? `1px solid ${alpha(c.textMuted, 0.15)}` : undefined }}>
              <I size={13} style={{ color: c.primary }} />
              <span className="flex-1">{l}</span>
              <span className="max-w-[80px] truncate" style={{ color: c.textMuted }}>{v}</span>
              <ChevronRight size={11} style={{ color: c.textMuted }} />
            </div>
          ))}
        </div>
        <div className="mx-4 mt-3 flex items-center gap-2.5 rounded-[10px] px-3 py-2.5 text-[10.5px] text-[#d92d20]" style={{ background: c.surface }}>
          <LogOut size={13} /> Log out
        </div>
      </div>
    );
  }

  const statusInk = screen === 'splash' && splash ? '#fff' : c.text;
  return (
    <div className="rounded-[8px] border border-lp-line bg-lp-surface p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-[15px] font-medium text-lp-ink">Phone preview</p>
        <div role="radiogroup" aria-label="Preview appearance" className="flex rounded-[6px] border border-lp-line bg-lp-surface-2 p-0.5">
          {([['light', Sun, 'Light'], ['dark', Moon, 'Dark']] as const).map(([m, I, l]) => (
            <button key={m} role="radio" aria-checked={mode === m} onClick={() => setMode(m)} className={`flex h-[28px] items-center gap-1.5 rounded-[5px] px-2.5 text-[12.5px] transition-colors ${mode === m ? 'bg-lp-surface font-medium text-lp-brand shadow-sm' : 'text-lp-ink-2 hover:text-lp-ink'}`}>
              <I size={13} /> {l}
            </button>
          ))}
        </div>
      </div>
      <div role="tablist" aria-label="Preview screen" className="mb-4 flex rounded-[6px] bg-lp-surface-2 p-0.5">
        {SCREENS.map((s) => (
          <button key={s.key} role="tab" aria-selected={screen === s.key} onClick={() => onScreen(s.key)} className={`h-[30px] flex-1 rounded-[5px] text-[12.5px] transition-colors ${screen === s.key ? 'bg-lp-surface font-medium text-lp-brand shadow-sm' : 'text-lp-ink-2 hover:text-lp-ink'}`}>
            {s.label}
          </button>
        ))}
      </div>
      <div className="mx-auto w-[260px] rounded-[38px] bg-[#1d2433] p-[8px] shadow-[0_12px_32px_rgba(0,11,37,0.18)]">
        <div className="relative flex h-[520px] flex-col overflow-hidden rounded-[30px]" style={{ background: c.background }}>
          <div className="absolute inset-x-0 top-0 z-10 flex h-[30px] items-center justify-between px-5 text-[10px] font-semibold" style={{ color: statusInk }}>
            <span>9:41</span>
            <span className="h-[18px] w-[72px] rounded-full bg-black" />
            <span className="flex gap-0.5"><span className="h-[7px] w-[12px] rounded-[2px] border" style={{ borderColor: statusInk }} /></span>
          </div>
          <div className={`relative flex-1 overflow-hidden ${screen === 'splash' || screen === 'loading' ? '' : 'pt-[32px]'}`}>{body}</div>
        </div>
      </div>
    </div>
  );
}
