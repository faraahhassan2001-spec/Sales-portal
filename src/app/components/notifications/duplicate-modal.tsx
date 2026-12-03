// Duplicate an announcement with a new date and time. The copy opens in the composer, unsaved.
import React, { useEffect, useState } from 'react';
import type { Announcement } from './types';
import { actions } from './store';
import { Button, Field, Input, Modal } from './ui';

const pad = (n: number) => String(n).padStart(2, '0');
const isoDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (day: string, n: number) => { const d = new Date(`${day}T00:00`); d.setDate(d.getDate() + n); return isoDay(d); };
const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00Z`) - Date.parse(`${a}T00:00Z`)) / 864e5);

interface Draft { dFrom: string; dTo: string; tFrom: string; tTo: string }

/** Starting values: the original times, moved to today when the original dates have passed (length kept). */
function initial(a: Announcement): Draft {
  const today = isoDay(new Date());
  if (a.type === 'maintenance') {
    const d = a.maintenance.date && a.maintenance.date >= today ? a.maintenance.date : today;
    return { dFrom: d, dTo: d, tFrom: a.maintenance.from || '22:00', tTo: a.maintenance.to || '23:59' };
  }
  const [sd = '', st = '09:00'] = (a.schedule.start || '').split('T');
  const [ed = '', et = '17:00'] = (a.schedule.noEnd ? '' : a.schedule.end || '').split('T');
  const len = sd && ed ? Math.max(0, daysBetween(sd, ed)) : 6;
  const from = sd && sd >= today ? sd : today;
  return { dFrom: from, dTo: addDays(from, len), tFrom: st, tTo: et };
}

export function DuplicateModal({ a, onClose, onDone }: { a: Announcement | null; onClose: () => void; onDone: (copy: Announcement) => void }) {
  const [v, setV] = useState<Draft>({ dFrom: '', dTo: '', tFrom: '', tTo: '' });
  useEffect(() => { if (a) setV(initial(a)); }, [a]);
  const maintenance = a?.type === 'maintenance';
  const today = isoDay(new Date());
  const set = (p: Partial<Draft>) => setV((x) => ({ ...x, ...p }));

  const fromErr = !v.dFrom ? 'Choose a date.' : v.dFrom < today ? 'Can’t be in the past.' : undefined;
  const toErr = !maintenance && v.dTo && v.dFrom && v.dTo < v.dFrom ? 'Must be on or after “Date From”.' : !maintenance && !v.dTo ? 'Choose a date.' : undefined;
  const timeErr = !v.tFrom || !v.tTo ? 'Choose a time.' : !maintenance && v.tTo <= v.tFrom ? 'Must be after “Time From”.' : undefined;
  const ok = !fromErr && !toErr && !timeErr;

  const confirm = () => {
    if (!a || !ok) return;
    const copy = actions.duplicate(a.id, (c) => maintenance
      ? { ...c, maintenance: { ...c.maintenance, date: v.dFrom, from: v.tFrom, to: v.tTo } }
      : { ...c, schedule: { ...c.schedule, mode: 'scheduled', noEnd: false, recurrence: 'none', dailyHours: true, start: `${v.dFrom}T${v.tFrom}`, end: `${v.dTo}T${v.tTo}` } });
    onClose();
    if (copy) onDone(copy);
  };

  return (
    <Modal open={!!a} onOpenChange={(o) => !o && onClose()} width={480}
      title={`Duplicate “${a?.name ?? ''}”`}
      description={maintenance ? 'Pick the new maintenance window. Everything else is copied. The copy opens in the editor and is saved when you schedule it.' : 'Pick when the copy runs. Everything else is copied. The copy opens in the editor and is saved when you schedule it.'}
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" disabled={!ok} onClick={confirm}>Duplicate</Button></>}>
      {maintenance ? (
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Date" error={fromErr}><Input type="date" min={today} value={v.dFrom} onChange={(e) => set({ dFrom: e.target.value, dTo: e.target.value })} /></Field>
          <Field label="From" error={timeErr}><Input type="time" value={v.tFrom} onChange={(e) => set({ tFrom: e.target.value })} /></Field>
          <Field label="To"><Input type="time" value={v.tTo} onChange={(e) => set({ tTo: e.target.value })} /></Field>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Date From" error={fromErr}><Input type="date" min={today} value={v.dFrom} onChange={(e) => set({ dFrom: e.target.value })} /></Field>
          <Field label="Date To" error={toErr}><Input type="date" min={v.dFrom || today} value={v.dTo} onChange={(e) => set({ dTo: e.target.value })} /></Field>
          <Field label="Time From"><Input type="time" value={v.tFrom} onChange={(e) => set({ tFrom: e.target.value })} /></Field>
          <Field label="Time To" error={timeErr}><Input type="time" value={v.tTo} onChange={(e) => set({ tTo: e.target.value })} /></Field>
        </div>
      )}
    </Modal>
  );
}
