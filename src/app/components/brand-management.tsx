import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Users, Trash2, Edit2, Eye, ChevronDown, IdCard, ListChecks, Check, ImageIcon } from 'lucide-react';
import { UsersHierarchyModal } from './users-hierarchy-modal';

interface Process {
  id: string;
  type: string;
  moduleName: string;
  isChecked: boolean;
}

interface BrandDetailsProps {
  brandId: string | null;
  onBack: () => void;
}

type SectionKey = 'specs' | 'processes';
const SECTIONS: { key: SectionKey; label: string; Icon: typeof IdCard }[] = [
  { key: 'specs', label: 'Brand Specifications', Icon: IdCard },
  { key: 'processes', label: 'Applicable Processes', Icon: ListChecks },
];

const inputCls =
  'h-[40px] w-full rounded-[6px] border border-lp-line bg-lp-surface px-3 text-[14px] text-lp-ink placeholder:text-lp-ink-3 transition-colors hover:border-lp-line-strong focus:border-lp-brand focus:outline-none focus:ring-2 focus:ring-lp-brand-soft';
const labelCls = 'mb-2 block text-[13.5px] text-lp-ink-2';

function Checkbox({ checked, onChange, label }: { checked: boolean; onChange: () => void; label: string }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className={`flex size-[18px] items-center justify-center rounded-[4px] border-[1.5px] transition-colors ${checked ? 'border-lp-brand bg-lp-brand text-white' : 'border-lp-brand/70 bg-lp-surface hover:border-lp-brand'}`}
    >
      {checked && <Check size={12} strokeWidth={3} />}
    </button>
  );
}

/** Numbered, collapsible section card (light-blue header, chevron), as in the SalesPoint brand form. */
function Section({ n, title, open, onToggle, children, sectionRef }: { n: number; title: string; open: boolean; onToggle: () => void; children: React.ReactNode; sectionRef: React.Ref<HTMLElement> }) {
  return (
    <section ref={sectionRef} className="scroll-mt-4 overflow-hidden rounded-[8px] border border-lp-line bg-lp-surface">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex h-[60px] w-full items-center gap-3 bg-[color-mix(in_srgb,var(--lp-brand-tint)_70%,var(--lp-surface))] px-5 text-left transition-colors hover:bg-lp-brand-tint"
      >
        <span className="flex size-[30px] items-center justify-center rounded-full bg-lp-brand-soft text-[13px] font-semibold text-lp-brand">{n}</span>
        <span className="flex-1 text-[16px] font-medium text-lp-ink">{title}</span>
        <ChevronDown size={18} className={`text-lp-ink-2 transition-transform duration-200 ${open ? '' : '-rotate-90'}`} />
      </button>
      {open && <div className="border-t border-lp-line p-5">{children}</div>}
    </section>
  );
}

export function BrandDetails({ brandId, onBack }: BrandDetailsProps) {
  const [brandName, setBrandName] = useState('');
  const [primaryColor, setPrimaryColor] = useState('#0072CE');
  const [secondaryColor, setSecondaryColor] = useState('#0072CE');
  const [isActive, setIsActive] = useState(true);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [showUsersModal, setShowUsersModal] = useState(false);
  const [processes, setProcesses] = useState<Process[]>([
    { id: '1', type: 'Prepaid', moduleName: 'Module Name', isChecked: false },
    { id: '2', type: 'Postpaid', moduleName: 'Module Name', isChecked: true },
    { id: '3', type: 'Inventory', moduleName: 'Module Name', isChecked: false },
    { id: '4', type: 'SIM Replacement', moduleName: 'Module Name', isChecked: false },
    { id: '5', type: 'Purchase Order', moduleName: 'Module Name', isChecked: false },
    { id: '6', type: 'Sales Order', moduleName: 'Module Name', isChecked: false },
    { id: '7', type: 'Visit Management', moduleName: 'Module Name', isChecked: false },
  ]);
  const [open, setOpen] = useState<Record<SectionKey, boolean>>({ specs: true, processes: true });
  const [activeTab, setActiveTab] = useState<SectionKey>('specs');
  const refs = { specs: useRef<HTMLElement>(null), processes: useRef<HTMLElement>(null) };

  // Load brand data when brandId changes
  useEffect(() => {
    if (brandId && brandId !== 'new') {
      // Load existing brand data (replace with actual API call)
      // For now, just set some default data based on brandId
      setBrandName(brandId === '1' ? 'Leading Point' : `Brand ${brandId}`);
    } else if (brandId === 'new') {
      // Reset form for new brand
      setBrandName('');
      setPrimaryColor('#0072CE');
      setSecondaryColor('#0072CE');
      setIsActive(true);
      setLogoFile(null);
    }
  }, [brandId]);

  const logoUrl = useMemo(() => (logoFile ? URL.createObjectURL(logoFile) : null), [logoFile]);
  useEffect(() => () => { if (logoUrl) URL.revokeObjectURL(logoUrl); }, [logoUrl]);

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setLogoFile(file);
    }
  };

  const toggleProcess = (id: string) => {
    setProcesses(processes.map(p =>
      p.id === id ? { ...p, isChecked: !p.isChecked } : p
    ));
  };

  const deleteProcess = (id: string) => {
    setProcesses(processes.filter(p => p.id !== id));
  };

  const allChecked = processes.length > 0 && processes.every((p) => p.isChecked);
  const toggleAll = () => setProcesses(processes.map((p) => ({ ...p, isChecked: !allChecked })));

  const goTo = (key: SectionKey) => {
    setActiveTab(key);
    setOpen((o) => ({ ...o, [key]: true }));
    requestAnimationFrame(() => refs[key].current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

  return (
    <div className="flex h-full flex-col overflow-hidden bg-lp-canvas">
      {/* Users Hierarchy Modal */}
      <UsersHierarchyModal
        isOpen={showUsersModal}
        onClose={() => setShowUsersModal(false)}
        brandName={brandName || 'Brand'}
      />

      {/* Scrollable Content Area */}
      <div className="custom-scrollbar flex-1 overflow-auto">
        <div className="flex flex-col gap-4 p-6">
          {/* Smart buttons */}
          <div className="rounded-[8px] border border-lp-line bg-lp-surface p-4">
            <button
              onClick={() => setShowUsersModal(true)}
              className="relative flex h-[46px] items-center gap-3 rounded-[8px] bg-lp-surface-2 pl-2 pr-5 transition-colors hover:bg-lp-brand-tint active:scale-[0.98]"
            >
              <span className="flex size-[32px] items-center justify-center rounded-[6px] bg-lp-brand-soft text-lp-brand">
                <Users size={17} />
              </span>
              <span className="text-[15px] font-medium text-lp-ink">Users Linked</span>
              <span className="absolute -left-1.5 -top-2 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-lp-brand px-1 text-[10.5px] font-semibold text-white">16</span>
            </button>
          </div>

          {/* Section tabs */}
          <nav aria-label="Form sections" className="flex gap-1 rounded-[8px] border border-lp-line bg-lp-surface p-1.5">
            {SECTIONS.map(({ key, label, Icon }) => (
              <button
                key={key}
                onClick={() => goTo(key)}
                aria-current={activeTab === key ? 'true' : undefined}
                className={`flex h-[40px] items-center gap-2 rounded-[6px] px-4 text-[14.5px] transition-colors ${activeTab === key ? 'bg-lp-brand-soft font-medium text-lp-brand' : 'text-lp-ink-2 hover:bg-lp-surface-2 hover:text-lp-ink'}`}
              >
                <Icon size={16} />
                {label}
              </button>
            ))}
          </nav>

          {/* 1. Brand Specifications */}
          <Section n={1} title="Brand Specifications" open={open.specs} onToggle={() => setOpen((o) => ({ ...o, specs: !o.specs }))} sectionRef={refs.specs}>
            <div className="flex flex-col gap-5">
              <div className="grid items-end gap-4 md:grid-cols-2">
                <div>
                  <label htmlFor="brand-name" className={labelCls}>Brand Name</label>
                  <input id="brand-name" type="text" value={brandName} onChange={(e) => setBrandName(e.target.value)} placeholder="Enter brand name" className={inputCls} />
                </div>
                <div className="flex items-center gap-4 rounded-[8px] border border-lp-line bg-lp-surface px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-[14px] font-medium text-lp-ink">Brand Status</p>
                    <p className="mt-0.5 text-[13px] text-lp-ink-2">{isActive ? 'This brand is currently active and visible in the system' : 'This brand is inactive and hidden in the system'}</p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isActive}
                    aria-label="Brand status"
                    onClick={() => setIsActive(!isActive)}
                    className={`flex h-[26px] w-[46px] shrink-0 items-center rounded-full px-[3px] transition-colors ${isActive ? 'justify-end bg-lp-brand' : 'justify-start bg-lp-line-strong'}`}
                  >
                    <span className="size-[20px] rounded-full bg-white shadow-sm" />
                  </button>
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                {[
                  { id: 'primary-color', label: 'Primary Color', value: primaryColor, set: setPrimaryColor },
                  { id: 'secondary-color', label: 'Secondary Color (Optional)', value: secondaryColor, set: setSecondaryColor, hint: 'Brand will use primary color as fallback' },
                ].map((c) => (
                  <div key={c.id}>
                    <label htmlFor={c.id} className={labelCls}>{c.label}</label>
                    <div className="flex gap-2">
                      <input type="color" aria-label={`${c.label} picker`} value={c.value} onChange={(e) => c.set(e.target.value)} className="size-[40px] shrink-0 cursor-pointer rounded-[6px] border border-lp-line bg-lp-surface p-1" />
                      <input id={c.id} type="text" value={c.value} onChange={(e) => c.set(e.target.value)} className={`${inputCls} font-medium tabular-nums`} />
                    </div>
                    {c.hint && <p className="mt-1.5 text-[12.5px] text-lp-ink-3">{c.hint}</p>}
                  </div>
                ))}
              </div>

              {/* Brand Logo */}
              <div className="rounded-[8px] border border-lp-line">
                <div className="flex h-[44px] items-center gap-2 border-b border-lp-line px-4">
                  <ImageIcon size={15} className="text-lp-ink-2" />
                  <p className="text-[14px] font-medium text-lp-ink">Brand Logo</p>
                </div>
                <div className="flex items-center gap-3 p-4">
                  <div className="flex size-[44px] shrink-0 items-center justify-center overflow-hidden rounded-[8px] border border-lp-line bg-lp-surface-2">
                    {logoUrl ? (
                      <img src={logoUrl} alt="Logo" className="max-h-full max-w-full object-contain" />
                    ) : (
                      <div className="size-[22px] rounded-[3px]" style={{ background: primaryColor }} />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-medium text-lp-ink">{logoFile ? logoFile.name : 'File name.pdf'}</p>
                    <p className="text-[12.5px] text-lp-ink-3">File Description</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button aria-label="Delete logo" className="flex size-[32px] items-center justify-center rounded-[6px] text-lp-bad transition-colors hover:bg-lp-bad-soft">
                      <Trash2 size={15} />
                    </button>
                    <label aria-label="Replace logo" className="flex size-[32px] cursor-pointer items-center justify-center rounded-[6px] text-lp-brand transition-colors hover:bg-lp-brand-tint">
                      <input type="file" accept="image/*,.pdf" onChange={handleLogoUpload} className="hidden" />
                      <Edit2 size={15} />
                    </label>
                    <button aria-label="Preview logo" className="flex size-[32px] items-center justify-center rounded-[6px] text-lp-ink-2 transition-colors hover:bg-lp-surface-2">
                      <Eye size={15} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </Section>

          {/* 2. Applicable Processes */}
          <Section n={2} title="List of Applicable Processes" open={open.processes} onToggle={() => setOpen((o) => ({ ...o, processes: !o.processes }))} sectionRef={refs.processes}>
            <div className="overflow-hidden rounded-[8px] border border-lp-line">
              <table className="w-full text-[13.5px]">
                <thead>
                  <tr className="bg-lp-head text-left text-lp-ink">
                    <th className="w-[52px] px-4 py-3"><Checkbox checked={allChecked} onChange={toggleAll} label="Select all processes" /></th>
                    <th className="px-4 py-3 font-medium">Process Type</th>
                    <th className="px-4 py-3 font-medium">Module Name</th>
                    <th className="w-[100px] px-4 py-3 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {processes.map((process) => (
                    <tr key={process.id} className="border-t border-lp-line transition-colors hover:bg-lp-brand-tint">
                      <td className="px-4 py-3"><Checkbox checked={process.isChecked} onChange={() => toggleProcess(process.id)} label={`Select ${process.type}`} /></td>
                      <td className="px-4 py-3 text-lp-ink">{process.type}</td>
                      <td className="px-4 py-3 text-lp-ink-2">{process.moduleName}</td>
                      <td className="px-4 py-3">
                        <button onClick={() => deleteProcess(process.id)} aria-label={`Remove ${process.type}`} className="flex size-[30px] items-center justify-center rounded-[6px] text-lp-bad transition-colors hover:bg-lp-bad-soft">
                          <Trash2 size={15} />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {processes.length === 0 && (
                    <tr><td colSpan={4} className="px-4 py-8 text-center text-lp-ink-3">No processes linked to this brand.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </Section>
        </div>
      </div>
    </div>
  );
}
