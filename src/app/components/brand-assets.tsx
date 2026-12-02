// Building blocks for the brand form: file drop zones, the color-token table
// and the shared brand theme types used by the phone preview.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { File as FileIcon, Upload, X, Sun, Moon } from 'lucide-react';
import { toast } from 'sonner';

// ---------------- Theme tokens ----------------
export type Mode = 'light' | 'dark';
export type ColorToken = 'primary' | 'secondary' | 'background' | 'surface' | 'text' | 'textMuted';
export type BrandColors = Record<Mode, Record<ColorToken, string>>;

export const COLOR_TOKENS: { key: ColorToken; label: string; hint: string }[] = [
  { key: 'primary', label: 'Primary', hint: 'Buttons, links, active states' },
  { key: 'secondary', label: 'Secondary', hint: 'Badges and highlights; falls back to primary' },
  { key: 'background', label: 'Background', hint: 'App canvas behind cards' },
  { key: 'surface', label: 'Surface', hint: 'Cards, sheets and inputs' },
  { key: 'text', label: 'Text', hint: 'Headings and body copy' },
  { key: 'textMuted', label: 'Muted text', hint: 'Captions and secondary labels' },
];

export const DEFAULT_COLORS: BrandColors = {
  light: { primary: '#0072CE', secondary: '#0072CE', background: '#F4F6F9', surface: '#FFFFFF', text: '#000B25', textMuted: '#5B6475' },
  dark: { primary: '#3896E3', secondary: '#3896E3', background: '#0B1220', surface: '#16213A', text: '#E6ECF5', textMuted: '#A3B1C6' },
};

const HEX = /^#[0-9a-f]{6}$/i;

/** Object URL for a picked file, revoked when the file changes or the view unmounts. */
export function useObjectUrl(file: File | null) {
  const url = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  return url;
}

const fmtSize = (b: number) => (b < 1024 * 1024 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1024 / 1024).toFixed(1)} MB`);

// ---------------- Drop zone ----------------
interface DropZoneProps {
  title: string;
  icon?: React.ReactNode;
  /** Dark card, for dark-mode assets. */
  dark?: boolean;
  accept: string;
  /** File extensions allowed, lower case, with dot. Checked on drop as well as on pick. */
  extensions: string[];
  maxMB?: number;
  file: File | null;
  onFile: (f: File | null) => void;
  /** Shown instead of a thumbnail when the file is not an image (e.g. Lottie JSON). */
  kindLabel?: string;
}

export function DropZone({ title, icon, dark, accept, extensions, maxMB = 5, file, onFile, kindLabel }: DropZoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const url = useObjectUrl(file);
  const isImage = !!file && file.type.startsWith('image/');

  const take = (f: File | undefined | null) => {
    if (!f) return;
    const ext = '.' + (f.name.split('.').pop() ?? '').toLowerCase();
    if (!extensions.includes(ext)) { toast.error('File type not supported', { description: `${title} accepts ${extensions.join(', ')}.` }); return; }
    if (f.size > maxMB * 1024 * 1024) { toast.error('File is too large', { description: `${f.name} is ${fmtSize(f.size)}. The limit is ${maxMB} MB.` }); return; }
    onFile(f);
  };

  const shell = dark
    ? 'border-white/10 bg-[#0f1b33] text-white'
    : 'border-lp-line bg-lp-surface text-lp-ink';
  const zone = dark
    ? `border-white/20 ${over ? 'bg-white/10 border-[#5aa9ea]' : 'bg-white/[0.03] hover:bg-white/[0.06]'}`
    : `border-lp-line-strong ${over ? 'bg-lp-brand-tint border-lp-brand' : 'bg-lp-surface-2/60 hover:bg-lp-brand-tint'}`;
  const muted = dark ? 'text-white/60' : 'text-lp-ink-3';
  const link = dark ? 'text-[#7cbdf0]' : 'text-lp-brand';

  return (
    <div className={`rounded-[8px] border p-4 ${shell}`}>
      <p className="mb-3 flex items-center gap-2 text-[14.5px] font-medium">{icon}{title}</p>
      {file ? (
        <div className={`flex items-center gap-3 rounded-[8px] border border-dashed p-3 ${zone}`}>
          <div className={`flex size-[52px] shrink-0 items-center justify-center overflow-hidden rounded-[8px] ${dark ? 'bg-white/10' : 'bg-lp-surface-2'}`}>
            {isImage && url ? <img src={url} alt="" className="size-full object-cover" /> : <span className={`text-[10.5px] font-semibold uppercase ${muted}`}>{kindLabel ?? file.name.split('.').pop()}</span>}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13.5px] font-medium">{file.name}</p>
            <p className={`text-[12px] ${muted}`}>{fmtSize(file.size)}</p>
          </div>
          <button type="button" onClick={() => inputRef.current?.click()} className={`rounded-[6px] px-2.5 py-1.5 text-[12.5px] font-medium ${link} ${dark ? 'hover:bg-white/10' : 'hover:bg-lp-brand-tint'}`}>Replace</button>
          <button type="button" aria-label={`Remove ${title}`} onClick={() => onFile(null)} className={`flex size-[30px] items-center justify-center rounded-[6px] ${dark ? 'text-white/70 hover:bg-white/10' : 'text-lp-ink-3 hover:bg-lp-bad-soft hover:text-lp-bad'}`}><X size={15} /></button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setOver(true); }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => { e.preventDefault(); setOver(false); take(e.dataTransfer.files?.[0]); }}
          className={`flex w-full items-center gap-4 rounded-[8px] border border-dashed px-4 py-5 text-left transition-colors ${zone}`}
        >
          <span className={`flex size-[44px] shrink-0 items-center justify-center rounded-full ${dark ? 'bg-white/10 text-[#7cbdf0]' : 'bg-lp-brand-soft text-lp-brand'}`}><FileIcon size={19} /></span>
          <span className="min-w-0">
            <span className="block text-[14px] font-medium">Drag &amp; drop your file here, or click to browse</span>
            <span className={`block text-[12.5px] ${muted}`}>Max {maxMB}MB · Single file · {extensions.join(', ')}</span>
            <span className={`mt-1 inline-flex items-center gap-1.5 text-[13px] font-medium ${link}`}>Upload file <Upload size={13} /></span>
          </span>
        </button>
      )}
      <input ref={inputRef} type="file" accept={accept} className="hidden" onChange={(e) => { take(e.target.files?.[0]); e.target.value = ''; }} />
    </div>
  );
}

// ---------------- Color guidelines table ----------------
function ColorCell({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  const commit = () => {
    const v = draft.startsWith('#') ? draft : `#${draft}`;
    if (HEX.test(v)) onChange(v.toUpperCase()); else setDraft(value);
  };
  return (
    <div className="flex items-center gap-2">
      <input type="color" aria-label={`${label} picker`} value={value} onChange={(e) => onChange(e.target.value.toUpperCase())} className="size-[34px] shrink-0 cursor-pointer rounded-[6px] border border-lp-line bg-lp-surface p-0.5" />
      <input
        aria-label={label}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && (e.currentTarget as HTMLInputElement).blur()}
        className="h-[34px] w-[100px] rounded-[6px] border border-lp-line bg-lp-surface px-2.5 font-mono text-[12.5px] text-lp-ink focus:border-lp-brand focus:outline-none focus:ring-2 focus:ring-lp-brand-soft"
      />
    </div>
  );
}

export function ColorGuidelines({ colors, onChange, onReset }: { colors: BrandColors; onChange: (mode: Mode, key: ColorToken, v: string) => void; onReset: () => void }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="overflow-x-auto rounded-[8px] border border-lp-line">
        <table className="w-full min-w-[620px] text-[13.5px]">
          <thead>
            <tr className="bg-lp-head text-left text-lp-ink">
              <th className="px-4 py-3 font-medium">Color Token</th>
              <th className="px-4 py-3 font-medium"><span className="inline-flex items-center gap-1.5"><Sun size={14} /> Light Mode</span></th>
              <th className="px-4 py-3 font-medium"><span className="inline-flex items-center gap-1.5"><Moon size={14} /> Dark Mode</span></th>
            </tr>
          </thead>
          <tbody>
            {COLOR_TOKENS.map((t) => (
              <tr key={t.key} className="border-t border-lp-line">
                <td className="px-4 py-3">
                  <p className="font-medium text-lp-ink">{t.label}</p>
                  <p className="text-[12px] text-lp-ink-3">{t.hint}</p>
                </td>
                <td className="px-4 py-3"><ColorCell label={`${t.label} light`} value={colors.light[t.key]} onChange={(v) => onChange('light', t.key, v)} /></td>
                <td className="px-4 py-3"><ColorCell label={`${t.label} dark`} value={colors.dark[t.key]} onChange={(v) => onChange('dark', t.key, v)} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex items-center justify-between gap-3">
        <p className="text-[12.5px] text-lp-ink-3">Primary and Secondary (light) are the same colors as in Brand Specifications.</p>
        <button type="button" onClick={onReset} className="sp-btn sp-btn-ghost h-[32px] text-[13px]">Reset to defaults</button>
      </div>
    </div>
  );
}
