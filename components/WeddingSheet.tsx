'use client';

import { useState } from 'react';
import { PHASES, SIDES, type Phase, type PlanData as AnyPlanData, type PlanItem as AnyPlanItem, type DatesData, type WeddingEvent, type Rsvp, type Side } from '@/lib/wedding-logic';

// The date plan has its own screen (Dates tab), never this form.
export type PlanData = Exclude<AnyPlanData, DatesData>;
type PlanItem = AnyPlanItem<PlanData>;
import { Icon } from './WeddingArt';

export const SIDE_LABEL: Record<Side, string> = { bride: 'Bride', together: 'Together', groom: 'Groom' };
export const SIDE_COLOR: Record<Side, string> = { bride: '#E0306F', together: '#F6B800', groom: '#0F7F8C' };
// Text drawn on a side's colour: turmeric is light, so it takes navy ink.
export const SIDE_ON: Record<Side, string> = { bride: '#FFFFFF', together: '#14213D', groom: '#FFFFFF' };
export const RSVP_LABEL: Record<Rsvp, string> = { pending: 'Invited', yes: 'Coming', no: 'Not coming' };

export const NOTES_MAX = 1000;
const MENU_MAX = 30;
const DISH_MAX = 60;

const NOUN: Record<PlanData['kind'], string> = { task: 'task', expense: 'expense', guest: 'guest', event: 'event', target: 'shaadi window' };

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block">
        <span className="mb-1 block text-sm font-bold text-ink">{label}</span>
        {children}
      </label>
      {/* a running count, kept out of the field's name */}
      {hint && <span className="mt-1 block text-xs text-[#5A6275]">{hint}</span>}
    </div>
  );
}

// A set of buttons isn't one labelable control, so it gets a group, not a <label>.
function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div role="group" aria-label={label}>
      <span className="mb-1 block text-sm font-bold text-ink" aria-hidden>{label}</span>
      {children}
    </div>
  );
}

function Choice<T extends string>({
  value, options, onChange, color, onColor,
}: {
  value: T;
  options: { key: T; label: string }[];
  onChange: (v: T) => void;
  color?: (k: T) => string;
  onColor?: (k: T) => string;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => {
        const on = o.key === value;
        return (
          <button
            key={o.key}
            type="button"
            onClick={() => onChange(o.key)}
            aria-pressed={on}
            className="rounded-md border-2 px-3 py-1.5 text-sm font-bold transition"
            style={on
              ? { backgroundColor: color?.(o.key) ?? '#14213D', borderColor: color?.(o.key) ?? '#14213D', color: onColor?.(o.key) ?? '#FFFFFF' }
              : { borderColor: '#C9CDD6', color: '#14213D', backgroundColor: '#fff' }}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

// The dishes served at one event: a list you add to and remove from.
function MenuEditor({ menu, onChange }: { menu: string[]; onChange: (menu: string[]) => void }) {
  const [dish, setDish] = useState('');
  const full = menu.length >= MENU_MAX;
  const add = () => {
    const d = dish.trim();
    if (!d || full) return;
    onChange([...menu, d]);
    setDish('');
  };
  return (
    <div role="group" aria-label="Menu">
      <span className="mb-1 block text-sm font-bold text-ink" aria-hidden>Menu</span>
      {menu.length > 0 && (
        <ul className="mb-2 divide-y divide-[#E2E4E8] rounded-lg border-2 border-[#E2E4E8] bg-white">
          {menu.map((d, i) => (
            <li key={`${i}-${d}`} className="flex items-center gap-2 py-1.5 pl-3 pr-1">
              <span className="flex-1 text-[15px]">{d}</span>
              <button
                type="button"
                onClick={() => onChange(menu.filter((_, j) => j !== i))}
                aria-label={`Remove ${d}`}
                className="grid h-8 w-8 place-items-center rounded-md text-[#5A6275] hover:bg-[#F3F4F1] hover:text-truckdeep"
              >
                <Icon name="close" className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex gap-2">
        <input
          value={dish}
          maxLength={DISH_MAX}
          disabled={full}
          onChange={(e) => setDish(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }}
          placeholder={full ? 'Menu is full' : 'Add a dish, e.g. Mutton korma'}
          aria-label="New dish"
          className="tk-field min-w-0 flex-1"
        />
        <button type="button" onClick={add} disabled={!dish.trim() || full} className="rounded-lg border-2 border-ink px-3 text-sm font-bold text-ink disabled:opacity-40">
          Add
        </button>
      </div>
    </div>
  );
}

const numberOrZero = (s: string) => {
  const n = Number(s.replace(/[^\d.]/g, ''));
  return Number.isFinite(n) ? n : 0;
};

// Add/edit form for any planner item. `item.id` present ⇒ editing (and deletable).
const longDay = (day: string) => new Date(`${day}T00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
const timeOf = (date: string) => /T(\d{2}:\d{2})/.exec(date)?.[1] ?? '';

export function WeddingSheet({
  item, onSave, onDelete, onClose, events = [], planDay = null,
}: {
  item: PlanData | PlanItem;
  events?: WeddingEvent[];   // for a task's "For event" choice
  planDay?: string | null;   // for an event: the day the date plan gives it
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
      : draft.kind === 'task' ? { ...draft, title: draft.title.trim(), notes: draft.notes.trim() }
      : draft.kind === 'event' && draft.dateFromPlan && planDay ? { ...draft, title: draft.title.trim(), date: `${planDay}T${timeOf(draft.date) || '19:00'}` }
      : { ...draft, title: draft.title.trim() };
    void run(() => onSave(clean as PlanData), `Couldn't save this ${noun}. Check your connection and try again.`);
  }

  return (
    <div className="wedding fixed inset-0 z-50 flex items-end justify-center bg-transparent sm:items-center sm:p-3" role="dialog" aria-modal="true" aria-label={`${editing ? 'Edit' : 'Add'} ${noun}`} onClick={onClose}>
      <div className="animate-fade absolute inset-0 bg-ink/55" />
      <form
        onSubmit={save}
        onClick={(e) => e.stopPropagation()}
        className="animate-rise relative z-10 max-h-[92dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-2xl border-t-[6px] border-truck bg-ground px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4 shadow-[0_-8px_30px_rgba(20,33,61,0.25)] sm:rounded-2xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-balance font-sign text-2xl leading-tight">{editing ? `Edit ${noun}` : `Add ${noun}`}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="grid h-9 w-9 place-items-center rounded-md hover:bg-white">
            <Icon name="close" />
          </button>
        </div>

        <div className="space-y-4">
          {draft.kind === 'target' ? (
            <>
              <p className="text-[15px] text-[#3D465C]">No exact dates yet? Set the window you&rsquo;re aiming for, and the countdown and checklist work from your best guess.</p>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Earliest">
                  <input type="date" value={draft.from} onChange={(e) => set({ from: e.target.value })} className="tk-field" />
                </Field>
                <Field label="Latest">
                  <input type="date" value={draft.to} onChange={(e) => set({ to: e.target.value })} className="tk-field" />
                </Field>
              </div>
              <Field label="Most likely day">
                <input type="date" value={draft.likely} min={draft.from} max={draft.to} onChange={(e) => set({ likely: e.target.value })} className="tk-field" />
              </Field>
              <Field label="Note">
                <input value={draft.note} maxLength={200} onChange={(e) => set({ note: e.target.value })} placeholder="First weekend after Eid" className="tk-field" />
              </Field>
              {!valid && <p className="text-sm font-bold text-truckdeep">The latest date must come after the earliest, with the likely day in between.</p>}
            </>
          ) : (
            <>
              <Field label={draft.kind === 'guest' ? 'Name or family' : draft.kind === 'event' ? 'Event' : draft.kind === 'expense' ? 'What for' : 'Task'}>
                <input
                  autoFocus={!editing}
                  value={name}
                  maxLength={200}
                  onChange={(e) => set(draft.kind === 'guest' ? { name: e.target.value } : { title: e.target.value })}
                  placeholder={draft.kind === 'guest' ? 'Khala Nasreen’s family' : draft.kind === 'expense' ? 'Venue, catering, outfits…' : ''}
                  className="tk-field"
                />
              </Field>

              <Group label={draft.kind === 'event' ? 'Hosted by' : 'List'}>
                <Choice<Side>
                  value={draft.side}
                  options={SIDES.map((s) => ({ key: s, label: SIDE_LABEL[s] }))}
                  onChange={(side) => set({ side })}
                  color={(s) => SIDE_COLOR[s]}
                  onColor={(s) => SIDE_ON[s]}
                />
              </Group>
            </>
          )}

          {draft.kind === 'task' && (
            <>
              <Group label="When">
                <Choice<Phase> value={draft.phase} options={PHASES.map((p) => ({ key: p.key, label: p.label }))} onChange={(phase) => set({ phase })} />
              </Group>
              {events.length > 0 && (
                <Group label="For event">
                  <Choice<string>
                    value={events.some((e) => e.id === draft.eventId) ? draft.eventId : ''}
                    options={[{ key: '', label: 'No event' }, ...events.map((e) => ({ key: e.id, label: e.title || 'Untitled' }))]}
                    onChange={(eventId) => set({ eventId })}
                  />
                </Group>
              )}
              <Field label="Notes" hint={`${draft.notes.length}/${NOTES_MAX}`}>
                <textarea
                  value={draft.notes}
                  maxLength={NOTES_MAX}
                  rows={4}
                  onChange={(e) => set({ notes: e.target.value })}
                  placeholder="Reminders, who to call, what was agreed…"
                  className="tk-field resize-y leading-snug"
                />
              </Field>
            </>
          )}

          {draft.kind === 'expense' && (
            <div className="grid grid-cols-2 gap-3">
              <Field label="Estimate (Rs)">
                <input inputMode="numeric" value={draft.estimate || ''} onChange={(e) => set({ estimate: numberOrZero(e.target.value) })} placeholder="0" className="tk-field tabular-nums" />
              </Field>
              <Field label="Paid so far (Rs)">
                <input inputMode="numeric" value={draft.paid || ''} onChange={(e) => set({ paid: numberOrZero(e.target.value) })} placeholder="0" className="tk-field tabular-nums" />
              </Field>
            </div>
          )}

          {draft.kind === 'guest' && (
            <>
              <Group label="How many people">
                <div className="flex items-center gap-2">
                  <button type="button" aria-label="fewer people" onClick={() => set({ heads: Math.max(1, draft.heads - 1) })} className="grid h-10 w-10 place-items-center rounded-md border-2 border-[#C9CDD6] bg-white"><Icon name="minus" /></button>
                  <span className="w-10 text-center font-sign text-2xl tabular-nums">{draft.heads}</span>
                  <button type="button" aria-label="more people" onClick={() => set({ heads: Math.min(999, draft.heads + 1) })} className="grid h-10 w-10 place-items-center rounded-md border-2 border-[#C9CDD6] bg-white"><Icon name="plus" /></button>
                </div>
              </Group>
              <Group label="RSVP">
                <Choice<Rsvp> value={draft.rsvp} options={(['pending', 'yes', 'no'] as Rsvp[]).map((r) => ({ key: r, label: RSVP_LABEL[r] }))} onChange={(rsvp) => set({ rsvp })} />
              </Group>
            </>
          )}

          {draft.kind === 'event' && (
            <>
              {planDay && draft.dateFromPlan ? (
                <div>
                  <Field label="Time">
                    <input type="time" value={timeOf(draft.date) || '19:00'} onChange={(e) => set({ date: `${planDay}T${e.target.value}` })} className="tk-field" />
                  </Field>
                  <p className="mt-1.5 text-sm text-[#3D465C]">
                    The day comes from your date plan: <b className="text-ink">{longDay(planDay)}</b>. Change your picks on the Dates tab and it moves with them.{' '}
                    <button type="button" onClick={() => set({ dateFromPlan: false, date: `${planDay}T${timeOf(draft.date) || '19:00'}` })} className="font-bold text-mor underline underline-offset-2">
                      Set the day by hand
                    </button>
                  </p>
                </div>
              ) : (
                <div>
                  <Field label="Date & time">
                    <input type="datetime-local" value={draft.date} onChange={(e) => set({ date: e.target.value })} className="tk-field" />
                  </Field>
                  {planDay && (
                    <button type="button" onClick={() => set({ dateFromPlan: true })} className="mt-1.5 text-sm font-bold text-mor underline underline-offset-2">
                      Use the date plan&rsquo;s day ({longDay(planDay)})
                    </button>
                  )}
                </div>
              )}
              <Field label="Venue">
                <input value={draft.venue} maxLength={200} onChange={(e) => set({ venue: e.target.value })} className="tk-field" />
              </Field>
              <MenuEditor menu={draft.menu} onChange={(menu) => set({ menu })} />
            </>
          )}

          {error && <p className="text-sm font-bold text-truckdeep" role="alert">{error}</p>}
        </div>

        <div className="mt-6 flex items-center gap-2">
          {editing && onDelete && (
            <button
              type="button"
              disabled={busy}
              onClick={() => (confirmDelete ? void run(onDelete, `Couldn't delete this ${noun}. Try again.`) : setConfirmDelete(true))}
              className={`rounded-lg px-3 py-2.5 text-sm font-bold transition ${confirmDelete ? 'bg-truck text-white' : 'text-truckdeep hover:bg-white'}`}
            >
              {confirmDelete ? `Delete ${noun}` : 'Delete'}
            </button>
          )}
          <button type="button" onClick={onClose} className="ml-auto rounded-lg px-3 py-2.5 text-sm font-bold text-[#3D465C] hover:bg-white">
            Cancel
          </button>
          <button type="submit" disabled={!valid || busy} className="rounded-lg bg-truck px-5 py-2.5 text-sm font-bold text-white shadow-[0_2px_6px_rgba(183,30,51,0.35)] transition hover:bg-truckdeep disabled:opacity-40">
            {busy ? 'Saving…' : editing ? 'Save changes' : `Add ${noun}`}
          </button>
        </div>
      </form>
    </div>
  );
}
