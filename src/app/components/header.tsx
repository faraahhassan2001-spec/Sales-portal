import React, { useState } from 'react';
import { User, ChevronDown, Bell, Settings, LogOut, Keyboard } from 'lucide-react';
import { ThemeSwitcher } from './theme-switcher';

export interface Crumb {
  label: string;
  onClick?: () => void;
}

interface HeaderProps {
  title: string;
  description?: string;
  /** Optional breadcrumb trail; the last crumb is the current page. Replaces the title when given. */
  crumbs?: Crumb[];
}

export function Header({ title, description, crumbs }: HeaderProps) {
  const [isProfileOpen, setIsProfileOpen] = useState(false);

  return (
    <header className="h-[60px] shrink-0 border-b border-border bg-card flex items-center justify-between gap-6 px-6">
      <div className="min-w-0">
        {crumbs && crumbs.length > 1 ? (
          <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-[14px]">
            {crumbs.map((c, i) => {
              const last = i === crumbs.length - 1;
              return (
                <React.Fragment key={i}>
                  {i > 0 && <span className="text-muted-foreground/70">/</span>}
                  {last ? (
                    <span aria-current="page" className="truncate text-[17px] font-medium text-foreground">{c.label}</span>
                  ) : (
                    <button
                      onClick={c.onClick}
                      disabled={!c.onClick}
                      className="truncate text-muted-foreground hover:text-primary disabled:hover:text-muted-foreground transition-colors"
                    >
                      {c.label}
                    </button>
                  )}
                </React.Fragment>
              );
            })}
          </nav>
        ) : (
          <div className="flex items-baseline gap-3 min-w-0">
            <h1 className="text-[17px] font-medium leading-tight text-foreground truncate">{title}</h1>
            {description && (
              <p className="hidden lg:block text-[12px] text-muted-foreground truncate">{description}</p>
            )}
          </div>
        )}
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <ThemeSwitcher />

        <button
          aria-label="Notifications"
          className="relative flex size-[38px] items-center justify-center rounded-lg border border-border bg-card text-muted-foreground hover:text-primary hover:bg-muted transition-colors"
        >
          <Bell size={17} strokeWidth={1.75} />
          <span className="absolute top-2 right-2 size-2 rounded-full bg-destructive ring-2 ring-card" />
        </button>

        <div className="relative">
          <button
            onClick={() => setIsProfileOpen(!isProfileOpen)}
            aria-expanded={isProfileOpen}
            className="flex h-[38px] items-center gap-2.5 rounded-lg border border-border bg-card pl-1 pr-3 hover:bg-muted transition-colors"
          >
            <span className="flex size-[30px] items-center justify-center rounded-full bg-emerald-600 text-white text-[13px] font-semibold">A</span>
            <span className="text-[14px] font-medium text-foreground">Administrator</span>
            <ChevronDown size={15} className={`text-muted-foreground transition-transform ${isProfileOpen ? 'rotate-180' : ''}`} />
          </button>

          {isProfileOpen && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setIsProfileOpen(false)} />
              <div className="absolute right-0 mt-1.5 w-56 rounded-lg border border-border bg-popover py-1.5 shadow-[0_8px_24px_rgba(0,11,37,0.12)] z-20 animate-in fade-in zoom-in-95 duration-100">
                <div className="px-3.5 py-2 border-b border-border mb-1">
                  <p className="text-[11px] text-muted-foreground font-medium">Signed in as</p>
                  <p className="text-[13px] font-semibold text-foreground">admin@salespoint.lp</p>
                </div>
                {[
                  { Icon: User, label: 'My Profile' },
                  { Icon: Keyboard, label: 'Shortcuts', kbd: 'CTRL+K' },
                  { Icon: Settings, label: 'Preferences' },
                ].map(({ Icon, label, kbd }) => (
                  <button key={label} className="w-full flex items-center gap-3 px-3.5 py-2 text-[13px] text-foreground/80 hover:bg-accent hover:text-primary transition-colors text-left">
                    <Icon size={15} />
                    <span className="flex-1">{label}</span>
                    {kbd && <span className="text-[11px] font-medium text-muted-foreground bg-muted px-1.5 py-0.5 rounded">{kbd}</span>}
                  </button>
                ))}
                <div className="border-t border-border my-1" />
                <button className="w-full flex items-center gap-3 px-3.5 py-2 text-[13px] text-destructive hover:bg-destructive/10 transition-colors text-left">
                  <LogOut size={15} />
                  Log out
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
