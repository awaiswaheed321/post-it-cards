'use client';

import { useState } from 'react';
import { PHASES, SIDES, type Phase, type PlanData, type PlanItem, type Rsvp, type Side } from '@/lib/wedding-logic';

export const SIDE_LABEL: Record<Side, string> = { bride: 'Bride', together: 'Together', groom: 'Groom' };
export const SIDE_COLOR: Record<Side, string> = { bride: '#F0709E', together: '#F4B860', groom: '#7CC6A6' };
export const RSVP_LABEL: Record<Rsvp, string> = { pending: 'Invited', yes: 'Coming', no: 'Not coming' };

const NOUN: Record<PlanData['kind'], string> = { task: 'task', expense: 'expense', guest: 'guest', event: 'event', target: 'target date' };

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block font-body text-xs font-bold text-cream/60">{label}</span>
      {children}
    </label>
  );
}

// A set of buttons isn't one labelable control, so it gets a group, not a <label>.
function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div role="group" aria-label={label}>
      <span className="mb-1 block font-body text-xs font-bold text-cream/60" aria-hidden>{label}</span>
      {children}
    </div>
  );
}

function Choice<T extends string>({
  value, options, onChange, color,
}: {
  value: T;
  options: { key: T; label: string }[];
  onChange: (v: T) => void;
  color?: (k: T) => string;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => {
        const on = o.key === value;
        const c = color?.(o.key) ?? '#F4E7CC';
        return (
          <button
            key={o.key}
            type="button"
            onClick={() => onChange(o.key)}
            aria-pressed={on}
            className="rounded-full border px-3 py-1 font-body text-xs font-bold transition"
            style={on ? { backgroundColor: c, borderColor: c, color: '#2a1322' } : { borderColor: 'rgba(251,233,220,0.2)', color: 'rgba(251,233,220,0.75)' }}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

const numberOrZero = (s: string) => {
  const n = Number(s.replace(/[^\d.]/g, ''));
  return Number.isFinite(n) ? n : 0;
};

// Add/edit form for any planner item. `item.id` present ⇒ editing (and deletable).
export function WeddingSheet({
  item, onSave, onDelete, onClose,
}: {
  item: PlanData | PlanItem;
  onSave: (item: PlanData | PlanItem) => Promise<void>;
  onDelete?: () => Promise<void>;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(item);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const editing = 'id' in item;
  const noun = NOUN[draft.kind];

  const set = (patch: Partial<PlanData>) => setDraft((d) => ({ ...d, ...patch }) as PlanData);
  const name = draft.kind === 'guest' ? draft.name : draft.kind === 'target' ? draft.note : draft.title;
  const valid = draft.kind === 'target'
    ? draft.from !== '' && draft.to !== '' && draft.from <= draft.to && (!draft.likely || (draft.likely >= draft.from && draft.likely <= draft.to))
    : name.trim().length > 0;

  async function run(fn: () => Promise<void>, failMsg: string) {
    setBusy(true);
    setError('');
    try {
      await fn();
      onClose();
    } catch (err) {
      console.error(err);
      setError(failMsg);
      setBusy(false);
    }
  }

  function save(e: React.FormEvent) {
    e.preventDefault();
    if (!valid || busy) return;
    const clean = draft.kind === 'guest' ? { ...draft, name: draft.name.trim() }
      : draft.kind === 'target' ? { ...draft, note: draft.note.trim() }
      : { ...draft, title: draft.title.trim() };
    void run(() => onSave(clean as PlanData), `Couldn't save this ${noun}. Check your connection and try again.`);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-3 sm:items-center" role="dialog" aria-modal="true" aria-label={`${editing ? 'Edit' : 'Add'} ${noun}`} onClick={onClose}>
      <div className="animate-fade absolute inset-0 bg-black/60 backdrop-blur-sm" />
      <form
        onSubmit={save}
        onClick={(e) => e.stopPropagation()}
        className="animate-rise relative z-10 w-full max-w-md space-y-4 rounded-3xl border border-cream/10 bg-[#2a1726] p-5 shadow-2xl"
      >
        <h2 className="font-serif text-2xl text-cream">{editing ? `Edit ${noun}` : `Add ${noun}`}</h2>

        {draft.kind === 'target' ? (
          <>
            <p className="font-body text-sm text-cream/60">No exact dates yet? Set the window you're aiming for and the countdown and checklist will work from your best guess.</p>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Earliest">
                <input type="date" value={draft.from} onChange={(e) => set({ from: e.target.value })} className="field-soft w-full px-3 py-2.5 font-body text-sm [color-scheme:dark]" />
              </Field>
              <Field label="Latest">
                <input type="date" value={draft.to} onChange={(e) => set({ to: e.target.value })} className="field-soft w-full px-3 py-2.5 font-body text-sm [color-scheme:dark]" />
              </Field>
            </div>
            <Field label="Most likely day">
              <input type="date" value={draft.likely} min={draft.from} max={draft.to} onChange={(e) => set({ likely: e.target.value })} className="field-soft w-full px-3 py-2.5 font-body text-sm [color-scheme:dark]" />
            </Field>
            <Field label="Note">
              <input value={draft.note} maxLength={200} onChange={(e) => set({ note: e.target.value })} placeholder="First weekend after Eid" className="field-soft w-full px-3 py-2.5 font-body text-sm" />
            </Field>
            {!valid && <p className="font-body text-xs font-bold text-cream/50">The latest date must come after the earliest, with the likely day in between.</p>}
          </>
        ) : (<>
        <Field label={draft.kind === 'guest' ? 'Name or family' : draft.kind === 'event' ? 'Event' : draft.kind === 'expense' ? 'What for' : 'Task'}>
          <input
            autoFocus={!editing}
            value={name}
            maxLength={200}
            onChange={(e) => set(draft.kind === 'guest' ? { name: e.target.value } : { title: e.target.value })}
            placeholder={draft.kind === 'guest' ? 'Khala Nasreen’s family' : draft.kind === 'expense' ? 'Venue, catering, outfits…' : ''}
            className="field-soft w-full px-3 py-2.5 font-body text-sm"
          />
        </Field>

        <Group label={draft.kind === 'event' ? 'Hosted by' : 'List'}>
          <Choice<Side>
            value={draft.side}
            options={SIDES.map((s) => ({ key: s, label: SIDE_LABEL[s] }))}
            onChange={(side) => set({ side })}
            color={(s) => SIDE_COLOR[s]}
          />
        </Group>
        </>)}

        {draft.kind === 'task' && (
          <Group label="When">
            <Choice<Phase> value={draft.phase} options={PHASES.map((p) => ({ key: p.key, label: p.label }))} onChange={(phase) => set({ phase })} />
          </Group>
        )}

        {draft.kind === 'expense' && (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Estimate (Rs)">
              <input inputMode="numeric" value={draft.estimate || ''} onChange={(e) => set({ estimate: numberOrZero(e.target.value) })} placeholder="0" className="field-soft w-full px-3 py-2.5 font-body text-sm tabular-nums" />
            </Field>
            <Field label="Paid so far (Rs)">
              <input inputMode="numeric" value={draft.paid || ''} onChange={(e) => set({ paid: numberOrZero(e.target.value) })} placeholder="0" className="field-soft w-full px-3 py-2.5 font-body text-sm tabular-nums" />
            </Field>
          </div>
        )}

        {draft.kind === 'guest' && (
          <>
            <Group label="How many people">
              <div className="flex items-center gap-2">
                <button type="button" aria-label="fewer people" onClick={() => set({ heads: Math.max(1, draft.heads - 1) })} className="chip h-9 w-9 font-bold">−</button>
                <span className="w-8 text-center font-serif text-xl tabular-nums">{draft.heads}</span>
                <button type="button" aria-label="more people" onClick={() => set({ heads: Math.min(999, draft.heads + 1) })} className="chip h-9 w-9 font-bold">+</button>
              </div>
            </Group>
            <Group label="RSVP">
              <Choice<Rsvp> value={draft.rsvp} options={(['pending', 'yes', 'no'] as Rsvp[]).map((r) => ({ key: r, label: RSVP_LABEL[r] }))} onChange={(rsvp) => set({ rsvp })} />
            </Group>
          </>
        )}

        {draft.kind === 'event' && (
          <>
            <Field label="Date & time">
              <input type="datetime-local" value={draft.date} onChange={(e) => set({ date: e.target.value })} className="field-soft w-full px-3 py-2.5 font-body text-sm [color-scheme:dark]" />
            </Field>
            <Field label="Venue">
              <input value={draft.venue} maxLength={200} onChange={(e) => set({ venue: e.target.value })} className="field-soft w-full px-3 py-2.5 font-body text-sm" />
            </Field>
          </>
        )}

        {error && <p className="font-body text-xs font-bold text-rani" role="alert">{error}</p>}

        <div className="flex items-center gap-2 pt-1">
          {editing && onDelete && (
            <button
              type="button"
              disabled={busy}
              onClick={() => (confirmDelete ? void run(onDelete, `Couldn't delete this ${noun}. Try again.`) : setConfirmDelete(true))}
              className={`rounded-full px-3 py-2 font-body text-xs font-bold transition ${confirmDelete ? 'bg-rani text-[#2a1322]' : 'text-rani hover:bg-rani/10'}`}
            >
              {confirmDelete ? `Delete ${noun}` : 'Delete'}
            </button>
          )}
          <button type="button" onClick={onClose} className="ml-auto px-3 py-2 font-body text-xs font-bold text-cream/70 hover:text-cream">
            Cancel
          </button>
          <button type="submit" disabled={!valid || busy} className="btn-candy px-5 py-2 text-sm">
            {busy ? 'Saving…' : editing ? 'Save changes' : `Add ${noun}`}
          </button>
        </div>
      </form>
    </div>
  );
}
