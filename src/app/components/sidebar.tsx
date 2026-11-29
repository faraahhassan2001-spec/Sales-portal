import React, { useState } from 'react';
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
  Bell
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

interface SidebarProps {
  activeSubItem: string;
  onSubItemClick: (subItem: string) => void;
}

export function Sidebar({ activeSubItem, onSubItemClick }: SidebarProps) {
  const [activeItem, setActiveItem] = useState('Dashboard');
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [openMenus, setOpenMenus] = useState<string[]>([]);

  const toggleMenu = (label: string) => {
    setOpenMenus(prev => 
      prev.includes(label) ? prev.filter(m => m !== label) : [...prev, label]
    );
  };

  const handleItemClick = (item: any) => {
    setActiveItem(item.label);
    if (item.subItems) {
      toggleMenu(item.label);
    } else {
      onSubItemClick(item.label);
    }
  };

  return (
    <div className={`${isCollapsed ? 'w-[64px]' : 'w-[220px]'} border-r border-slate-200 dark:border-slate-800 h-screen bg-white dark:bg-slate-950 flex flex-col shrink-0 transition-all duration-300 ease-in-out relative group`}>
      {/* Collapse Toggle */}
      <button 
        onClick={() => setIsCollapsed(!isCollapsed)}
        className="absolute -right-[10px] top-6 w-[20px] h-[20px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-full flex items-center justify-center text-slate-400 hover:text-blue-600 shadow-sm z-50 opacity-0 group-hover:opacity-100 transition-opacity"
      >
        {isCollapsed ? <ChevronRight size={10} /> : <ChevronLeft size={10} />}
      </button>

      {/* Header */}
      <div className={`h-[60px] flex items-center ${isCollapsed ? 'justify-center' : 'px-4'} border-b border-slate-100 dark:border-slate-900`}>
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 flex items-center justify-center flex-shrink-0 bg-blue-50 dark:bg-blue-900/30 rounded-md p-1">
            <img src={logo} alt="Leading Point" className="w-full h-full object-contain" />
          </div>
          {!isCollapsed && (
            <div className="flex flex-col">
              <span className="text-[13px] font-bold text-slate-900 dark:text-white leading-none">Leading Point</span>
              <span className="text-[9px] text-slate-400 font-medium mt-0.5 tracking-tight">Enterprise Suite</span>
            </div>
          )}
        </div>
      </div>
      
      {/* Navigation */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden py-4 px-2 custom-scrollbar">
        <nav className="space-y-0.5">
          {[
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
          ].map((item) => (
            <div key={item.label} className="space-y-0.5">
              <button 
                onClick={() => handleItemClick(item)}
                className={`w-full flex items-center justify-between h-[36px] px-2.5 rounded-md text-[12px] text-left transition-all duration-200 relative ${
                  activeItem === item.label 
                  ? 'text-blue-600 bg-blue-50/50 dark:bg-blue-950/40 font-semibold' 
                  : 'text-slate-500 hover:text-slate-900 hover:bg-slate-50 dark:text-slate-400 dark:hover:bg-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0 overflow-hidden">
                  <item.icon size={16} strokeWidth={activeItem === item.label ? 2.5 : 2} className={`shrink-0 ${activeItem === item.label ? 'text-blue-600' : 'text-slate-400'}`} />
                  {!isCollapsed && <span className="truncate">{item.label}</span>}
                </div>
                
                {!isCollapsed && item.subItems && (
                  <ChevronDown size={12} className={`transition-transform duration-200 ${openMenus.includes(item.label) ? '' : '-rotate-90'}`} />
                )}

                {/* Active Indicator Bar */}
                {activeItem === item.label && (
                  <div className="absolute left-0 w-[2.5px] h-[14px] bg-blue-600 rounded-r-full" />
                )}
              </button>
              
              {/* Sub Items */}
              {!isCollapsed && item.subItems && openMenus.includes(item.label) && (
                <div className="ml-7 space-y-0.5 border-l border-slate-100 dark:border-slate-800 my-0.5">
                  {item.subItems.map((sub: any) => {
                    const isObject = typeof sub === 'object';
                    const subLabel = isObject ? sub.label : sub;
                    const hasThirdLevel = isObject && sub.subItems;
                    const isSubActive = activeSubItem === subLabel || (isObject && openMenus.includes(subLabel));

                    return (
                      <div key={subLabel}>
                        <button
                          onClick={() => onSubItemClick(subLabel)}
                          className={`w-full flex items-center justify-between h-[28px] px-3.5 text-[11px] transition-all duration-300 active:scale-[0.96] ${
                            isSubActive
                            ? 'text-blue-600 font-medium bg-blue-50/50 dark:bg-blue-900/10' 
                            : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                          }`}
                        >
                          <span>{subLabel}</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ))}
        </nav>
      </div>
      
      {/* Footer */}
      <div className={`p-3 border-t border-slate-100 dark:border-slate-900 ${isCollapsed ? 'flex justify-center' : ''}`}>
        {!isCollapsed ? (
          <div className="flex flex-col">
            <span className="text-[10px] font-bold text-slate-900 dark:text-white uppercase tracking-wider">Enterprise</span>
            <span className="text-[9px] text-slate-400">Stable v2.4.0</span>
          </div>
        ) : (
          <div className="w-6 h-[1px] bg-slate-200 dark:bg-slate-800" />
        )}
      </div>

      <style dangerouslySetInnerHTML={{ __html: `
        .custom-scrollbar::-webkit-scrollbar {
          width: 4px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #e2e8f0;
          border-radius: 10px;
        }
        .dark .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #1e293b;
        }
      `}} />
    </div>
  );
}