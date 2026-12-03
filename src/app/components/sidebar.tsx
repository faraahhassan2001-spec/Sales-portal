import React, { useEffect, useRef, useState } from 'react';
import { 
  ChartBar, 
  MapPin, 
  Gauge, 
  FileText, 
  Users, 
  Briefcase, 
  ShoppingCart,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  Smartphone,
  Map,
  LayoutDashboard,
  UserCircle,
  Palette,
  Bell,
  Search,
  PanelLeft,
  Boxes
} from 'lucide-react';
import logo from 'figma:asset/7a47870d2a1694273f16e4200d2c98592ab1c763.png';

const initialNavItems = [
  { icon: LayoutDashboard, label: 'Dashboard' },
  { icon: Palette, label: 'Brand Management' },
  { icon: ChartBar, label: 'Reporting engine' },
  { icon: MapPin, label: 'Visit Management' },
  { icon: Gauge, label: 'KPI Builder' },
  { icon: FileText, label: 'SFTP File Manager' },
  { icon: Users, label: 'Users' },
  {
    icon: Bell,
    label: 'Notifications',
    subItems: ['Announcements', 'Notification Templates', 'Triggers', 'Execution Logs', 'Notification Settings']
  },
  {
    icon: Briefcase, 
    label: 'Commission Engine', 
    subItems: [
      {
        label: 'Cycle Plans',
        subItems: ['Draft Plans', 'Active Plans', 'Archived Plans']
      },
      'Cycle Runs',
      'Excluded Members',
      'Actions',
      'Commission Plans',
      'Commission Payouts',
      'Cycle Runs Simulations',
      'Commission Criterias',
      'Configuration'
    ]
  },
  { icon: ShoppingCart, label: 'Orders Management' },
  {
    icon: Boxes,
    label: 'Inventory Management',
    subItems: ['Stock at a Glance']
  },
  {
    icon: UserCircle, 
    label: 'Sales Team',
    subItems: ['Profile']
  },
  { 
    icon: Smartphone, 
    label: 'E-Reload',
    subItems: [
      {
        label: 'E-Voucher',
        subItems: ['Download Vouchers']
      }
    ]
  },
  { 
    icon: Map, 
    label: 'Hierarchy',
    subItems: [
      {
        label: 'Territory',
        subItems: ['Territory Hierarchy']
      }
    ]
  }
];

const NAV_ITEMS: any[] = [
      ...initialNavItems.slice(0, 1),
      {
        label: 'STC Hierarchy',
        icon: ({ size = 16, strokeWidth = 2, className }: any) => (
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
            className={className}
          >
            <rect x="9" y="2" width="6" height="5" rx="1" />
            <rect x="2" y="17" width="6" height="5" rx="1" />
            <rect x="16" y="17" width="6" height="5" rx="1" />
            <path d="M12 7v5" />
            <path d="M5 17v-2a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v2" />
            <path d="M12 12v2" />
          </svg>
        ),
      },
      ...initialNavItems.slice(1),
      {
        label: 'SLA Management',
        icon: ({ size = 16, strokeWidth = 2, className }: any) => (
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
            className={className}
          >
            <circle cx="12" cy="12" r="9" />
            <polyline points="12 7 12 12 15 14" />
            <path d="M8.5 18.5 10 20l3-3" />
          </svg>
        ),
      },
      {
        label: 'QC AI Agent',
        icon: ({ size = 16, strokeWidth = 2, className }: any) => (
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
            className={className}
          >
            <path d="M12 8V4H8" />
            <rect width="16" height="12" x="4" y="8" rx="2" />
            <path d="M2 14h2" />
            <path d="M20 14h2" />
            <path d="m15 13-2 2-2-2" />
            <path d="M9 13h6" />
          </svg>
        ),
      },
      {
        label: 'Component States',
        icon: ({ size = 16, strokeWidth = 2, className }: any) => (
          <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className}>
            <rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>
          </svg>
        ),
      },
      {
        label: 'Onboarding Rejection Report',
        icon: ({ size = 16, strokeWidth = 2, className }: any) => (
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
            className={className}
          >
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14 2 14 8 20 8" />
            <line x1="16" y1="13" x2="8" y2="13" />
            <line x1="16" y1="17" x2="8" y2="17" />
            <polyline points="10 9 9 9 8 9" />
          </svg>
        ),
      },
];

interface SidebarProps {
  activeSubItem: string;
  onSubItemClick: (subItem: string) => void;
}

type Sub = string | { label: string; subItems: string[] };
const subLabel = (s: Sub) => (typeof s === 'string' ? s : s.label);

/** Does a nav entry (or any of its descendants) match the search query? */
function matches(item: any, q: string): boolean {
  if (!q) return true;
  if (item.label.toLowerCase().includes(q)) return true;
  return (item.subItems ?? []).some((s: Sub) =>
    typeof s === 'string' ? s.toLowerCase().includes(q) : matches(s, q),
  );
}

function containsActive(item: any, active: string): boolean {
  return (item.subItems ?? []).some((s: Sub) =>
    typeof s === 'string' ? s === active : s.label === active || s.subItems.includes(active),
  );
}

function Wordmark({ name, strong, size }: { name: string; strong: string; size: string }) {
  return (
    <span className={`inline-flex items-baseline leading-none select-none tracking-[-0.02em] ${size}`}>
      <span className="font-bold text-primary">{strong}</span>
      <span className="relative font-light text-primary/75">
        {name}
        <span aria-hidden className="absolute -top-[0.16em] right-[0.66em] size-[0.2em] rounded-full bg-primary" />
      </span>
    </span>
  );
}

export function Sidebar({ activeSubItem, onSubItemClick }: SidebarProps) {
  const [activeItem, setActiveItem] = useState('Dashboard');
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [openMenus, setOpenMenus] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);
  const q = query.trim().toLowerCase();

  // "/" focuses the menu search, as the shortcut hint shows
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey) return;
      const t = e.target as HTMLElement;
      if (t.closest('input, textarea, select, [contenteditable="true"]')) return;
      e.preventDefault();
      setIsCollapsed(false);
      requestAnimationFrame(() => searchRef.current?.focus());
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const toggleMenu = (label: string) => {
    setOpenMenus((prev) => (prev.includes(label) ? prev.filter((m) => m !== label) : [...prev, label]));
  };

  const handleItemClick = (item: any) => {
    setActiveItem(item.label);
    if (item.subItems) {
      if (isCollapsed) {
        setIsCollapsed(false);
        setOpenMenus((prev) => (prev.includes(item.label) ? prev : [...prev, item.label]));
      } else toggleMenu(item.label);
    } else {
      onSubItemClick(item.label);
    }
  };

  const clearSearch = (el: HTMLInputElement) => {
    setQuery('');
    el.blur();
  };

  const items = NAV_ITEMS.filter((it) => matches(it, q));

  return (
    <aside
      className={`${isCollapsed ? 'w-[76px]' : 'w-[264px]'} h-screen shrink-0 flex flex-col border-r border-sidebar-border bg-sidebar transition-[width] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]`}
    >
      {/* Brand */}
      <div className={`h-[60px] shrink-0 flex items-center border-b border-sidebar-border ${isCollapsed ? 'justify-center' : 'justify-between pl-5 pr-3'}`}>
        {!isCollapsed && <Wordmark strong="Sales" name="point" size="text-[25px]" />}
        <button
          onClick={() => setIsCollapsed(!isCollapsed)}
          aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="flex size-9 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
        >
          <PanelLeft size={19} strokeWidth={1.6} />
        </button>
      </div>

      {/* Search */}
      {!isCollapsed && (
        <div className="px-3 pt-3 pb-2">
          <label className="flex h-[40px] items-center gap-2.5 rounded-lg border border-sidebar-border bg-muted/70 px-3 focus-within:border-primary focus-within:bg-card transition-colors">
            <Search size={16} className="shrink-0 text-muted-foreground" />
            <input
              ref={searchRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') clearSearch(e.currentTarget);
              }}
              placeholder="Search menu"
              aria-label="Search menu"
              className="min-w-0 flex-1 bg-transparent text-[14px] text-foreground placeholder:text-muted-foreground outline-none"
            />
            <kbd className="flex size-[22px] items-center justify-center rounded-[5px] border border-sidebar-border bg-card text-[11px] font-medium text-muted-foreground">/</kbd>
          </label>
        </div>
      )}

      {/* Navigation */}
      <nav aria-label="Main" className={`flex-1 overflow-y-auto overflow-x-hidden pb-3 ${isCollapsed ? 'px-2 pt-3' : 'px-3 pt-1'}`}>
        {items.length === 0 && (
          <p className="px-2 py-6 text-center text-[13px] text-muted-foreground">No menu items match “{query}”.</p>
        )}
        <ul className="space-y-0.5">
          {items.map((item) => {
            const open = !isCollapsed && !!item.subItems && (openMenus.includes(item.label) || !!q);
            const isActive = item.subItems
              ? containsActive(item, activeSubItem) || (activeItem === item.label && open)
              : activeSubItem === item.label;
            const Icon = item.icon;
            return (
              <li key={item.label}>
                <button
                  onClick={() => handleItemClick(item)}
                  title={isCollapsed ? item.label : undefined}
                  aria-expanded={item.subItems ? open : undefined}
                  aria-current={!item.subItems && isActive ? 'page' : undefined}
                  className={`w-full flex items-center gap-3 h-[46px] rounded-lg text-left transition-colors ${
                    isCollapsed ? 'justify-center' : 'pl-1.5 pr-2'
                  } ${!item.subItems && isActive ? 'bg-sidebar-accent' : 'hover:bg-muted'}`}
                >
                  <span className={`sp-nav-icon ${isActive ? 'sp-nav-icon-on' : ''}`}>
                    <Icon size={17} strokeWidth={1.75} />
                  </span>
                  {!isCollapsed && (
                    <>
                      <span className={`flex-1 truncate text-[14px] ${isActive ? 'font-semibold text-foreground' : 'font-medium text-foreground/90'}`}>
                        {item.label}
                      </span>
                      {item.subItems && (
                        <ChevronRight size={16} className={`shrink-0 text-muted-foreground transition-transform duration-200 ${open ? 'rotate-90' : ''}`} />
                      )}
                    </>
                  )}
                </button>

                {open && (
                  <ul className="ml-[22px] mt-0.5 mb-1.5 space-y-0.5 border-l border-sidebar-border pl-3">
                    {item.subItems
                      .filter((s: Sub) => !q || item.label.toLowerCase().includes(q) || (typeof s === 'string' ? s.toLowerCase().includes(q) : matches(s, q)))
                      .map((s: Sub) => {
                        const label = subLabel(s);
                        const third = typeof s === 'object' ? s.subItems : null;
                        const thirdOpen = !!third && (openMenus.includes(label) || !!q);
                        const subActive = activeSubItem === label;
                        return (
                          <li key={label} className="relative">
                            {subActive && <span aria-hidden className="absolute -left-[13px] top-2 bottom-2 w-[2px] rounded-full bg-primary" />}
                            <button
                              onClick={() => {
                                onSubItemClick(label);
                                if (third) toggleMenu(label);
                              }}
                              aria-current={subActive ? 'page' : undefined}
                              aria-expanded={third ? thirdOpen : undefined}
                              className={`w-full flex items-center justify-between gap-2 h-[38px] px-3 rounded-lg text-[13.5px] text-left transition-colors ${
                                subActive
                                  ? 'bg-sidebar-accent text-primary font-semibold'
                                  : third && thirdOpen
                                    ? 'text-foreground font-semibold hover:bg-muted'
                                    : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                              }`}
                            >
                              <span className="truncate">{label}</span>
                              {third && (
                                <ChevronRight size={15} className={`shrink-0 text-muted-foreground transition-transform duration-200 ${thirdOpen ? 'rotate-90' : ''}`} />
                              )}
                            </button>
                            {third && thirdOpen && (
                              <ul className="ml-3 mt-0.5 space-y-0.5 border-l border-sidebar-border pl-3">
                                {third.map((t) => {
                                  const tActive = activeSubItem === t;
                                  return (
                                    <li key={t} className="relative">
                                      {tActive && <span aria-hidden className="absolute -left-[13px] top-2 bottom-2 w-[2px] rounded-full bg-primary" />}
                                      <button
                                        onClick={() => onSubItemClick(t)}
                                        aria-current={tActive ? 'page' : undefined}
                                        className={`w-full flex items-center h-[36px] px-3 rounded-lg text-[13px] text-left transition-colors ${
                                          tActive ? 'bg-sidebar-accent text-primary font-semibold' : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                                        }`}
                                      >
                                        <span className="truncate">{t}</span>
                                      </button>
                                    </li>
                                  );
                                })}
                              </ul>
                            )}
                          </li>
                        );
                      })}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Footer */}
      <div className={`h-[52px] shrink-0 flex items-center border-t border-sidebar-border ${isCollapsed ? 'justify-center' : 'gap-2 px-6'}`}>
        {isCollapsed ? (
          <img src={logo} alt="Leading Point" className="size-5 object-contain" />
        ) : (
          <>
            <span className="text-[12px] text-muted-foreground">Powered by</span>
            <Wordmark strong="Leading" name="point" size="text-[17px]" />
          </>
        )}
      </div>
    </aside>
  );
}
