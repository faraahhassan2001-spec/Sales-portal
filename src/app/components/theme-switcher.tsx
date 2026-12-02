import React, { useEffect, useState } from 'react';
import { Monitor, Sun, Moon } from 'lucide-react';

export type ThemeMode = 'system' | 'light' | 'dark';
const KEY = 'lp.theme';

function readMode(): ThemeMode {
  try {
    const v = localStorage.getItem(KEY);
    if (v === 'system' || v === 'light' || v === 'dark') return v;
  } catch {}
  return 'light';
}

function apply(mode: ThemeMode) {
  const dark = mode === 'dark' || (mode === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', dark);
}

/** Shared theme state: every switcher on screen stays in sync. */
export function useThemeMode() {
  const [mode, setModeState] = useState<ThemeMode>(readMode);

  useEffect(() => {
    apply(mode);
    if (mode !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => apply('system');
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [mode]);

  useEffect(() => {
    const sync = (e: Event) => setModeState((e as CustomEvent<ThemeMode>).detail);
    window.addEventListener('lp-theme', sync);
    return () => window.removeEventListener('lp-theme', sync);
  }, []);

  const setMode = (m: ThemeMode) => {
    try { localStorage.setItem(KEY, m); } catch {}
    setModeState(m);
    window.dispatchEvent(new CustomEvent('lp-theme', { detail: m }));
  };

  return [mode, setMode] as const;
}

const OPTIONS: { id: ThemeMode; label: string; Icon: typeof Sun }[] = [
  { id: 'system', label: 'System theme', Icon: Monitor },
  { id: 'light', label: 'Light theme', Icon: Sun },
  { id: 'dark', label: 'Dark theme', Icon: Moon },
];

export function ThemeSwitcher() {
  const [mode, setMode] = useThemeMode();
  return (
    <div role="radiogroup" aria-label="Appearance" className="flex items-center gap-0.5 rounded-lg border border-border bg-card p-[3px]">
      {OPTIONS.map(({ id, label, Icon }) => {
        const on = mode === id;
        return (
          <button
            key={id}
            role="radio"
            aria-checked={on}
            title={label}
            aria-label={label}
            onClick={() => setMode(id)}
            className={`flex size-[30px] items-center justify-center rounded-md transition-colors ${
              on ? 'bg-secondary text-primary' : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            }`}
          >
            <Icon size={16} strokeWidth={1.75} />
          </button>
        );
      })}
    </div>
  );
}
