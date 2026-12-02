import React, { useState, useEffect, useRef } from 'react';
import { Users, Trash2, ChevronDown, IdCard, ListChecks, Check, Smartphone, Brush, Images, Boxes, Sun, Moon, Loader } from 'lucide-react';
import { UsersHierarchyModal } from './users-hierarchy-modal';
import { DropZone, ColorGuidelines, DEFAULT_COLORS, useObjectUrl, type BrandColors, type Mode, type ColorToken } from './brand-assets';
import { BrandPhonePreview, type PreviewScreen } from './brand-phone-preview';

interface Process {
  id: string;
  type: string;
  moduleName: string;
  isChecked: boolean;
}

interface SalesModel {
  id: string;
  name: string;
  description: string;
  isChecked: boolean;
}

interface BrandDetailsProps {
  brandId: string | null;
  onBack: () => void;
}

type SectionKey = 'specs' | 'splash' | 'colors' | 'logos' | 'models' | 'processes';
const SECTIONS: { key: SectionKey; label: string; title: string; Icon: typeof IdCard; screen?: PreviewScreen }[] = [
  { key: 'specs', label: 'Brand Specifications', title: 'Brand Specifications', Icon: IdCard, screen: 'home' },
  { key: 'splash', label: 'Splash Screens', title: 'Splash Screens', Icon: Smartphone, screen: 'splash' },
  { key: 'colors', label: 'Color Guidelines', title: 'Color Guidelines', Icon: Brush, screen: 'home' },
  { key: 'logos', label: 'Brand Logos & Loading Lotties', title: 'Brand Logos & Loading Lotties', Icon: Images, screen: 'loading' },
  { key: 'models', label: 'Applicable Models', title: 'Applicable Models', Icon: Boxes, screen: 'profile' },
  { key: 'processes', label: 'Applicable Processes', title: 'List of Applicable Processes', Icon: ListChecks },
];

const IMAGE_EXT = ['.png', '.jpg', '.jpeg', '.webp', '.svg'];
const IMAGE_ACCEPT = 'image/png,image/jpeg,image/webp,image/svg+xml';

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
      className={`flex size-[18px] shrink-0 items-center justify-center rounded-[4px] border-[1.5px] transition-colors ${checked ? 'border-lp-brand bg-lp-brand text-white' : 'border-lp-brand/70 bg-lp-surface hover:border-lp-brand'}`}
    >
      {checked && <Check size={12} strokeWidth={3} />}
    </button>
  );
}

/** Numbered, collapsible section card (light-blue header, chevron), as in the SalesPoint brand form. */
function Section({ n, title, open, onToggle, children, sectionRef, aside }: { n: number; title: string; open: boolean; onToggle: () => void; children: React.ReactNode; sectionRef: React.Ref<HTMLElement>; aside?: React.ReactNode }) {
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
        {aside}
        <ChevronDown size={18} className={`text-lp-ink-2 transition-transform duration-200 ${open ? '' : '-rotate-90'}`} />
      </button>
      {open && <div className="border-t border-lp-line p-5">{children}</div>}
    </section>
  );
}

const countChip = (done: number, total: number) => (
  <span className={`rounded-full px-2 py-0.5 text-[12px] font-medium tabular-nums ${done === total ? 'bg-lp-ok-soft text-lp-ok' : 'bg-lp-surface-2 text-lp-ink-3'}`}>{done}/{total}</span>
);

export function BrandDetails({ brandId, onBack }: BrandDetailsProps) {
  const [brandName, setBrandName] = useState('');
  const [colors, setColors] = useState<BrandColors>(DEFAULT_COLORS);
  const [isActive, setIsActive] = useState(true);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoDarkFile, setLogoDarkFile] = useState<File | null>(null);
  const [lottieFile, setLottieFile] = useState<File | null>(null);
  const [splashLight, setSplashLight] = useState<File | null>(null);
  const [splashDark, setSplashDark] = useState<File | null>(null);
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
  const [models, setModels] = useState<SalesModel[]>([
    { id: 'retail', name: 'Retail', description: 'Own and partner shops', isChecked: true },
    { id: 'franchise', name: 'Franchise', description: 'Franchised stores', isChecked: true },
    { id: 'distribution', name: 'Distribution', description: 'Distributors and sub-dealers', isChecked: false },
    { id: 'direct', name: 'Direct Sales', description: 'Field agents and door-to-door', isChecked: false },
    { id: 'corporate', name: 'Corporate', description: 'Business accounts', isChecked: false },
    { id: 'online', name: 'Online', description: 'Web and app orders', isChecked: false },
  ]);
  const [open, setOpen] = useState<Record<SectionKey, boolean>>({ specs: true, splash: true, colors: true, logos: true, models: true, processes: true });
  const [activeTab, setActiveTab] = useState<SectionKey>('specs');
  const [screen, setScreen] = useState<PreviewScreen>('home');
  const refs: Record<SectionKey, React.RefObject<HTMLElement>> = {
    specs: useRef<HTMLElement>(null), splash: useRef<HTMLElement>(null), colors: useRef<HTMLElement>(null),
    logos: useRef<HTMLElement>(null), models: useRef<HTMLElement>(null), processes: useRef<HTMLElement>(null),
  };

  const primaryColor = colors.light.primary;
  const secondaryColor = colors.light.secondary;
  const setColor = (mode: Mode, key: ColorToken, v: string) => setColors((c) => ({ ...c, [mode]: { ...c[mode], [key]: v } }));
  const setPrimaryColor = (v: string) => setColor('light', 'primary', v);
  const setSecondaryColor = (v: string) => setColor('light', 'secondary', v);

  // Load brand data when brandId changes
  useEffect(() => {
    if (brandId && brandId !== 'new') {
      // Load existing brand data (replace with actual API call)
      // For now, just set some default data based on brandId
      setBrandName(brandId === '1' ? 'Leading Point' : `Brand ${brandId}`);
    } else if (brandId === 'new') {
      // Reset form for new brand
      setBrandName('');
      setColors(DEFAULT_COLORS);
      setIsActive(true);
      setLogoFile(null);
      setLogoDarkFile(null);
      setLottieFile(null);
      setSplashLight(null);
      setSplashDark(null);
    }
  }, [brandId]);

  const logoUrl = useObjectUrl(logoFile);
  const logoDarkUrl = useObjectUrl(logoDarkFile);
  const splashLightUrl = useObjectUrl(splashLight);
  const splashDarkUrl = useObjectUrl(splashDark);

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
  const toggleModel = (id: string) => setModels(models.map((m) => (m.id === id ? { ...m, isChecked: !m.isChecked } : m)));

  const goTo = (key: SectionKey) => {
    setActiveTab(key);
    setOpen((o) => ({ ...o, [key]: true }));
    const s = SECTIONS.find((x) => x.key === key)?.screen;
    if (s) setScreen(s);
    requestAnimationFrame(() => refs[key].current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };
  const toggle = (key: SectionKey) => setOpen((o) => ({ ...o, [key]: !o[key] }));
  const num = (key: SectionKey) => SECTIONS.findIndex((s) => s.key === key) + 1;
  const title = (key: SectionKey) => SECTIONS.find((s) => s.key === key)!.title;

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
        <div className="grid items-start gap-4 p-6 xl:grid-cols-[minmax(0,1fr)_380px]">
          <div className="flex min-w-0 flex-col gap-4">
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
            <nav aria-label="Form sections" className="flex flex-wrap gap-1 rounded-[8px] border border-lp-line bg-lp-surface p-1.5">
              {SECTIONS.map(({ key, label, Icon }) => (
                <button
                  key={key}
                  onClick={() => goTo(key)}
                  aria-current={activeTab === key ? 'true' : undefined}
                  className={`flex h-[40px] shrink-0 items-center gap-2 whitespace-nowrap rounded-[6px] px-3.5 text-[14px] transition-colors ${activeTab === key ? 'bg-lp-brand-soft font-medium text-lp-brand' : 'text-lp-ink-2 hover:bg-lp-surface-2 hover:text-lp-ink'}`}
                >
                  <Icon size={16} />
                  {label}
                </button>
              ))}
            </nav>

            {/* 1. Brand Specifications */}
            <Section n={num('specs')} title={title('specs')} open={open.specs} onToggle={() => toggle('specs')} sectionRef={refs.specs}>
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
                        <input type="color" aria-label={`${c.label} picker`} value={c.value} onChange={(e) => c.set(e.target.value.toUpperCase())} className="size-[40px] shrink-0 cursor-pointer rounded-[6px] border border-lp-line bg-lp-surface p-1" />
                        <input id={c.id} type="text" value={c.value} onChange={(e) => c.set(e.target.value)} className={`${inputCls} font-medium tabular-nums`} />
                      </div>
                      {c.hint && <p className="mt-1.5 text-[12.5px] text-lp-ink-3">{c.hint}</p>}
                    </div>
                  ))}
                </div>
              </div>
            </Section>

            {/* 2. Splash Screens */}
            <Section n={num('splash')} title={title('splash')} open={open.splash} onToggle={() => toggle('splash')} sectionRef={refs.splash} aside={countChip(+!!splashLight + +!!splashDark, 2)}>
              <div className="grid gap-4 md:grid-cols-2" onFocusCapture={() => setScreen('splash')}>
                <DropZone title="Light Mode Splash Screen" icon={<Sun size={16} />} accept={IMAGE_ACCEPT} extensions={IMAGE_EXT} file={splashLight} onFile={(f) => { setSplashLight(f); setScreen('splash'); }} />
                <DropZone title="Dark Mode Splash Screen" icon={<Moon size={16} />} dark accept={IMAGE_ACCEPT} extensions={IMAGE_EXT} file={splashDark} onFile={(f) => { setSplashDark(f); setScreen('splash'); }} />
              </div>
              <p className="mt-3 text-[12.5px] text-lp-ink-3">Portrait image, 1080 × 2340 px recommended. The app shows the one matching the user’s appearance.</p>
            </Section>

            {/* 3. Color Guidelines */}
            <Section n={num('colors')} title={title('colors')} open={open.colors} onToggle={() => toggle('colors')} sectionRef={refs.colors}>
              <ColorGuidelines colors={colors} onChange={(m, k, v) => { setColor(m, k, v); if (screen === 'splash') setScreen('home'); }} onReset={() => setColors(DEFAULT_COLORS)} />
            </Section>

            {/* 4. Brand Logos & Loading Lotties */}
            <Section n={num('logos')} title={title('logos')} open={open.logos} onToggle={() => toggle('logos')} sectionRef={refs.logos} aside={countChip(+!!logoFile + +!!logoDarkFile + +!!lottieFile, 3)}>
              <div className="grid gap-4 md:grid-cols-2">
                <DropZone title="Logo · Light Mode" icon={<Sun size={16} />} accept={IMAGE_ACCEPT} extensions={IMAGE_EXT} maxMB={2} file={logoFile} onFile={(f) => { setLogoFile(f); setScreen('loading'); }} />
                <DropZone title="Logo · Dark Mode" icon={<Moon size={16} />} dark accept={IMAGE_ACCEPT} extensions={IMAGE_EXT} maxMB={2} file={logoDarkFile} onFile={(f) => { setLogoDarkFile(f); setScreen('loading'); }} />
                <div className="md:col-span-2">
                  <DropZone title="Loading Lottie" icon={<Loader size={16} />} accept=".json,.lottie,application/json" extensions={['.json', '.lottie']} file={lottieFile} onFile={(f) => { setLottieFile(f); setScreen('loading'); }} kindLabel="Lottie" />
                </div>
              </div>
              <p className="mt-3 text-[12.5px] text-lp-ink-3">Square logo with a transparent background works best. The dark logo falls back to the light one. The preview shows a spinner in place of the Lottie animation.</p>
            </Section>

            {/* 5. Applicable Models */}
            <Section n={num('models')} title={title('models')} open={open.models} onToggle={() => toggle('models')} sectionRef={refs.models} aside={<span className="rounded-full bg-lp-surface-2 px-2 py-0.5 text-[12px] font-medium tabular-nums text-lp-ink-3">{models.filter((m) => m.isChecked).length} selected</span>}>
              <p className="mb-3 text-[13px] text-lp-ink-2">Sales models that can sell under this brand.</p>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {models.map((m) => (
                  // The whole card toggles; the checkbox's own click bubbles up to it (keyboard included).
                  <div key={m.id} onClick={() => toggleModel(m.id)} className={`flex cursor-pointer items-start gap-3 rounded-[8px] border p-3.5 transition-colors ${m.isChecked ? 'border-lp-brand bg-lp-brand-tint' : 'border-lp-line bg-lp-surface hover:border-lp-line-strong'}`}>
                    <Checkbox checked={m.isChecked} onChange={() => {}} label={m.name} />
                    <span className="min-w-0">
                      <span className="block text-[14px] font-medium text-lp-ink">{m.name}</span>
                      <span className="block text-[12.5px] text-lp-ink-3">{m.description}</span>
                    </span>
                  </div>
                ))}
              </div>
            </Section>

            {/* 6. Applicable Processes */}
            <Section n={num('processes')} title={title('processes')} open={open.processes} onToggle={() => toggle('processes')} sectionRef={refs.processes}>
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

          {/* Phone preview: sticky beside the form on wide screens, below it otherwise */}
          <aside className="xl:sticky xl:top-0">
            <BrandPhonePreview
              brandName={brandName}
              colors={colors}
              logoUrl={logoUrl}
              logoDarkUrl={logoDarkUrl}
              splashLightUrl={splashLightUrl}
              splashDarkUrl={splashDarkUrl}
              hasLottie={!!lottieFile}
              screen={screen}
              onScreen={setScreen}
            />
          </aside>
        </div>
      </div>
    </div>
  );
}
