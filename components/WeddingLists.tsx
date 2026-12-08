'use client';

import { useState } from 'react';
import {
  PHASES, budgetTotals, eventTime, formatRupees, guestTotals, rupeesShort, sortEvents,
  type Expense, type Guest, type Phase, type Rsvp, type ShownEvent, type Side, type Task, type WeddingEvent,
} from '@/lib/wedding-logic';
import { RSVP_LABEL, SIDE_COLOR, SIDE_LABEL, SIDE_ON } from './WeddingSheet';
import { Board, Icon, Phool } from './WeddingArt';

const MUTED = '#5A6275'; // secondary text on the light ground (≥4.5:1)

// One task: tick box, title (opens the editor), notes, and the event it's for.
export function TaskRow({
  task: t, event, stamp, meta, onToggle, onEdit, onOpenEvent,
}: {
  task: Task;
  event?: WeddingEvent | null;     // shown as a tag that opens the event
  stamp: boolean;                  // the "ho gaya" stamp thumps on the task just ticked
  meta?: React.ReactNode;          // extra line, e.g. phase and list on an event's page
  onToggle: () => void;
  onEdit: () => void;
  onOpenEvent?: (id: string) => void;
}) {
  return (
    <li className="flex items-start gap-3 py-3" data-task={t.title}>
      <button
        onClick={onToggle}
        role="checkbox"
        aria-checked={t.done}
        aria-label={t.title}
        className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-[5px] border-[2.5px] transition active:scale-90"
        style={t.done ? { backgroundColor: '#1FA34A', borderColor: '#1FA34A' } : { borderColor: '#14213D', backgroundColor: '#fff' }}
      >
        {t.done && (
          <svg viewBox="0 0 16 16" className="h-4 w-4" aria-hidden>
            <path d="M3 8.5l3.2 3L13 4.5" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </button>
      <div className="min-w-0 flex-1">
        <button onClick={onEdit} className="block w-full text-left">
          <span className={`block text-base leading-snug ${t.done ? 'text-[#6B7283]' : 'text-ink'}`}>{t.title}</span>
          {meta && <span className="mt-0.5 block text-[13px]" style={{ color: MUTED }}>{meta}</span>}
          {t.notes && (
            <span className="mt-0.5 flex items-start gap-1 text-[13px] leading-snug" style={{ color: MUTED }}>
              <Icon name="note" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span className="line-clamp-2 whitespace-pre-line">{t.notes}</span>
            </span>
          )}
        </button>
        {event && (
          <button
            onClick={() => onOpenEvent?.(event.id)}
            className="mt-1 inline-flex items-center gap-1 rounded border-[1.5px] border-ink/70 bg-white px-1.5 py-0.5 text-xs font-bold"
            aria-label={`For the ${event.title}. Open the event`}
          >
            <Icon name="events" className="h-3.5 w-3.5" /> {event.title}
          </button>
        )}
      </div>
      {t.done && (
        <span className={`mt-0.5 shrink-0 rounded border-2 border-tota px-1.5 text-[11px] font-extrabold uppercase tracking-wide text-[#15803D] ${stamp ? 'tk-stamp' : '-rotate-6'}`} aria-hidden>
          Ho gaya
        </span>
      )}
    </li>
  );
}

// Inline "add a task" row at the foot of the list — type, press Enter.
export function AddTaskRow({ onAdd, label = 'Add a task' }: { onAdd: (title: string) => Promise<void>; label?: string }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [busy, setBusy] = useState(false);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const t = title.trim();
    if (!t || busy) return;
    setBusy(true);
    try {
      await onAdd(t);
      setTitle('');
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <button onClick={() => setOpen(true)} className="flex w-full items-center gap-3 py-3 text-left text-[15px] font-bold text-mor">
        <span className="grid h-6 w-6 place-items-center rounded-[5px] border-2 border-dashed border-mor"><Icon name="plus" className="h-3.5 w-3.5" /></span>
        {label}
      </button>
    );
  }
  return (
    <form onSubmit={add} className="flex items-center gap-2 py-2">
      <input
        autoFocus
        value={title}
        maxLength={200}
        onChange={(e) => setTitle(e.target.value)}
        onBlur={() => { if (!title.trim()) setOpen(false); }}
        onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); } }}
        placeholder="New task"
        aria-label="New task"
        className="tk-field min-w-0 flex-1"
      />
      <button type="submit" disabled={!title.trim() || busy} className="rounded-lg bg-truck px-4 py-2.5 text-sm font-bold text-white disabled:opacity-40">Add</button>
    </form>
  );
}

// The five phases as one line of stops; today's phase is ringed in turmeric.
function PhaseLine({
  counts, phaseNow, selected, onSelect,
}: {
  counts: { phase: Phase; open: number; total: number }[];
  phaseNow: Phase | null;
  selected: Phase;
  onSelect: (p: Phase) => void;
}) {
  const nowIndex = phaseNow ? PHASES.findIndex((p) => p.key === phaseNow) : -1;
  return (
    <div role="tablist" aria-label="When" className="grid grid-cols-5 rounded-xl border-2 border-[#D5D8DE] bg-white px-1 pb-2 pt-2.5">
      {PHASES.map((p, i) => {
        const c = counts[i];
        const here = i === nowIndex;
        const behind = i < nowIndex && c.open > 0;
        const cleared = c.total > 0 && c.open === 0;
        const on = p.key === selected;
        const short = ['6–12 mo', '3–5 mo', '1–2 mo', '1 week', 'Day'][i];
        return (
          <button
            key={p.key}
            role="tab"
            aria-selected={on}
            aria-label={`${p.label}${here ? ', you are here' : ''}, ${c.open} open`}
            onClick={() => onSelect(p.key)}
            className="group relative flex flex-col items-center pt-1"
          >
            {/* the line itself: solid up to today, dashed ahead */}
            {i > 0 && (
              <span
                className="absolute right-1/2 top-[15px] h-[3px] w-full -translate-y-1/2"
                style={{ background: i <= nowIndex ? '#14213D' : 'repeating-linear-gradient(90deg,#14213D 0 5px,transparent 5px 9px)' }}
                aria-hidden
              />
            )}
            <span
              className="relative z-10 grid place-items-center rounded-full border-[3px] border-ink transition"
              style={{
                width: here ? 26 : 18, height: here ? 26 : 18, marginTop: here ? -4 : 0,
                backgroundColor: here ? '#F6B800' : cleared ? '#14213D' : '#F3F4F1',
              }}
              aria-hidden
            >
              {behind && <span className="absolute -right-2 -top-2 grid h-4 min-w-4 place-items-center rounded-full bg-truck px-1 text-[10px] font-bold leading-none text-white">{c.open}</span>}
            </span>
            <span className={`mt-1.5 text-xs ${on ? 'font-extrabold text-ink underline decoration-[3px] decoration-truck underline-offset-4' : 'font-semibold'}`} style={on ? undefined : { color: MUTED }}>
              {short}
            </span>
          </button>
        );
      })}
    </div>
  );
}

// Filter chips: every task, general ones, or one event's.
function EventFilter({ events, counts, value, onChange }: {
  events: WeddingEvent[];
  counts: Map<string, number>;
  value: string | null;
  onChange: (v: string | null) => void;
}) {
  const chip = (key: string | null, label: string, n?: number) => {
    const on = value === key;
    return (
      <button
        key={key ?? 'all'}
        onClick={() => onChange(key)}
        aria-pressed={on}
        className={`shrink-0 rounded-full border-2 px-3 py-1 text-sm font-bold transition ${on ? 'border-ink bg-ink text-white' : 'border-[#C9CDD6] bg-white text-ink hover:border-ink'}`}
      >
        {label}{n !== undefined && <span className={`ml-1 tabular-nums ${on ? 'text-haldi' : ''}`} style={on ? undefined : { color: MUTED }}>{n}</span>}
      </button>
    );
  };
  return (
    <div role="group" aria-label="Show tasks for" className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1">
      {chip(null, 'All tasks')}
      {chip('', 'General', counts.get('') ?? 0)}
      {events.map((e) => chip(e.id, e.title || 'Untitled', counts.get(e.id) ?? 0))}
    </div>
  );
}

export function Checklist({
  tasks, events, side, phaseNow, onToggle, onEdit, onAdd, onOpenEvent,
}: {
  events: WeddingEvent[];
  onOpenEvent: (id: string) => void;
  tasks: Task[];
  side: Side;
  phaseNow: Phase | null; // where today falls on the timeline (null: no date yet)
  onToggle: (t: Task) => void;
  onEdit: (t: Task) => void;
  onAdd: (phase: Phase, title: string, eventId: string) => Promise<void>;
}) {
  const [picked, setPicked] = useState<Phase | null>(null);
  const [only, setOnly] = useState<string | null>(null); // null: every task; '': general; else an event id
  const [justDone, setJustDone] = useState<string | null>(null); // the stamp only thumps on the task just ticked
  const selected = picked ?? phaseNow ?? '6-12m';
  const byId = new Map(events.map((e) => [e.id, e]));
  const eventOf = (t: Task) => byId.get(t.eventId) ?? null;
  const linkOf = (t: Task) => (byId.has(t.eventId) ? t.eventId : ''); // a deleted event's tasks count as general
  const sideTasks = tasks.filter((t) => t.side === side);
  const counts = new Map<string, number>();
  for (const t of sideTasks) counts.set(linkOf(t), (counts.get(linkOf(t)) ?? 0) + 1);
  const mine = only === null ? sideTasks : sideTasks.filter((t) => linkOf(t) === only);
  const phaseCounts = PHASES.map(({ key }) => {
    const ts = mine.filter((t) => t.phase === key);
    return { phase: key, open: ts.filter((t) => !t.done).length, total: ts.length };
  });
  const list = mine.filter((t) => t.phase === selected);
  const label = PHASES.find((p) => p.key === selected)!.label;
  const nowIndex = phaseNow ? PHASES.findIndex((p) => p.key === phaseNow) : -1;
  const selIndex = PHASES.findIndex((p) => p.key === selected);
  const { open, total } = phaseCounts[selIndex];
  const status = selIndex === nowIndex ? { text: `You are here, ${total - open} of ${total} done`, color: '#15803D' }
    : selIndex < nowIndex && open > 0 ? { text: `Catch up: ${open} still open`, color: '#C21F35' }
    : total > 0 && open === 0 ? { text: 'Sab ho gaya! Everything here is done', color: '#15803D' }
    : { text: `Coming up: ${total} ${total === 1 ? 'task' : 'tasks'}`, color: MUTED };

  return (
    <div>
      <PhaseLine counts={phaseCounts} phaseNow={phaseNow} selected={selected} onSelect={setPicked} />
      {events.length > 0 && <div className="mt-3"><EventFilter events={events} counts={counts} value={only} onChange={setOnly} /></div>}

      <Board color={SIDE_COLOR[side]} className="mt-5">
      <div role="tabpanel" aria-label={label}>
        <h2 className="flex items-center gap-2 text-balance font-sign text-[1.75rem] leading-tight">
          {label}
          {total > 0 && open === 0 && <Phool className="h-6 w-6" />}
        </h2>
        <p className="mt-0.5 text-sm font-bold" style={{ color: status.color }}>{status.text}</p>

        <ul className="mt-2 divide-y divide-[#DCDFE4] border-b border-[#DCDFE4]">
          {list.map((t) => (
            <TaskRow
              key={t.id}
              task={t}
              event={eventOf(t)}
              stamp={t.id === justDone}
              onToggle={() => { setJustDone(t.done ? null : t.id); onToggle(t); }}
              onEdit={() => onEdit(t)}
              onOpenEvent={onOpenEvent}
            />
          ))}
          {list.length === 0 && (
            <li className="py-4 text-[15px]" style={{ color: MUTED }}>
              {only === null ? `Nothing on ${SIDE_LABEL[side].toLowerCase()}’s list for this stretch yet.`
                : only === '' ? 'No general tasks for this stretch.'
                : `No ${byId.get(only)?.title ?? 'event'} tasks for this stretch on ${SIDE_LABEL[side].toLowerCase()}’s list.`}
            </li>
          )}
        </ul>
        <AddTaskRow onAdd={(title) => onAdd(selected, title, only ?? '')} label={only ? `Add a ${byId.get(only)?.title ?? ''} task` : undefined} />
      </div>
      </Board>
    </div>
  );
}

const day = (t: number) => new Date(t);

// Events as a timetable: date, then what/when/where, then who hosts.
export function Events({
  events, tasks, onOpen, onAdd, top,
}: {
  events: ShownEvent[];
  tasks: Task[];
  onOpen: (e: ShownEvent) => void;
  onAdd: () => void;
  top: React.ReactNode; // the trip strip, or the shaadi window before there's a plan
}) {
  return (
    <div className="space-y-5">
      {top}
      <Board color="#D7263D">
        <h2 className="text-balance font-sign text-[1.75rem] leading-tight">Events</h2>
        <ol className="mt-2 divide-y divide-[#DCDFE4] border-y border-[#DCDFE4]">
          {sortEvents(events).map((e) => {
            const t = eventTime(e.date);
            const past = t !== null && t < Date.now();
            return (
              <li key={e.id}>
                <button onClick={() => onOpen(e)} data-event={e.title} className={`grid w-full grid-cols-[3.25rem_1fr] gap-3 py-3 text-left ${past ? 'opacity-55' : ''}`}>
                  <span className="flex flex-col items-center justify-center rounded-md border-2 border-ink bg-white py-1 leading-none">
                    {t !== null ? (
                      <>
                        <span className="font-sign text-2xl">{day(t).getDate()}</span>
                        <span className="text-[11px] font-bold uppercase">{day(t).toLocaleDateString('en-GB', { month: 'short' })}</span>
                      </>
                    ) : (
                      <span className="px-1 text-center text-[11px] font-bold leading-tight" style={{ color: MUTED }}>No date</span>
                    )}
                  </span>
                  <span className="min-w-0">
                    <span className="flex items-center justify-between gap-2">
                      <span className="text-[17px] font-extrabold">{e.title}</span>
                      <span className="shrink-0 rounded px-1.5 py-0.5 text-[11px] font-bold" style={{ backgroundColor: SIDE_COLOR[e.side], color: SIDE_ON[e.side] }}>
                        {SIDE_LABEL[e.side]}
                      </span>
                    </span>
                    <span className="block text-sm" style={{ color: MUTED }}>
                      {t !== null
                        ? `${day(t).toLocaleDateString('en-GB', { weekday: 'short' })} ${day(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}${e.venue ? `, ${e.venue}` : ''}`
                        : 'Tap to set the date and venue'}
                      {e.planned && <span className="ml-1.5 rounded bg-[#E7F1FA] px-1 text-[11px] font-bold text-mor">date plan</span>}
                    </span>
                    <span className="mt-1 flex items-start gap-1 text-[13px]" style={{ color: e.menu.length ? '#14213D' : MUTED }}>
                      <Icon name="dish" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span className="line-clamp-2">{e.menu.length ? e.menu.join(', ') : 'No menu yet'}</span>
                    </span>
                    {(() => {
                      const mine = tasks.filter((t) => t.eventId === e.id);
                      const done = mine.filter((t) => t.done).length;
                      return (
                        <span className="mt-0.5 flex items-center gap-1 text-[13px] font-bold" style={{ color: mine.length && done === mine.length ? '#15803D' : mine.length ? '#14213D' : MUTED }}>
                          <Icon name="tasks" className="h-3.5 w-3.5 shrink-0" />
                          {mine.length ? `${done} of ${mine.length} tasks done` : 'No tasks yet'}
                        </span>
                      );
                    })()}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
        <button onClick={onAdd} className="mt-1 flex items-center gap-2 py-3 text-[15px] font-bold text-mor">
          <Icon name="plus" className="h-4 w-4" /> Add an event
        </button>
      </Board>
    </div>
  );
}

// Three figures in one painted board, with a paid-off bar in the side's colour.
function Tally({ cells, bar, color }: { cells: { value: string; label: string }[]; bar?: number; color: string }) {
  return (
    <div className="rounded-lg bg-[#F3F4F1] px-3 py-3">
      <dl className="grid grid-cols-3 gap-2">
        {cells.map((c) => (
          <div key={c.label} className="min-w-0">
            <dt className="text-xs font-bold" style={{ color: MUTED }}>{c.label}</dt>
            <dd className="break-words text-lg font-extrabold leading-tight tabular-nums">{c.value}</dd>
          </div>
        ))}
      </dl>
      {bar !== undefined && (
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-[#E2E4E8]" role="progressbar" aria-valuenow={Math.round(bar)} aria-valuemin={0} aria-valuemax={100} aria-label="Paid of estimate">
          <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${bar}%`, backgroundColor: color }} />
        </div>
      )}
    </div>
  );
}

const EXPENSE_IDEAS = ['Venue', 'Catering', 'Decor', 'Photography', 'Outfits', 'Jewellery', 'Makeup', 'Invites', 'Mehndi', 'Transport'];

export function Budget({
  expenses, side, onEdit, onAdd,
}: {
  expenses: Expense[];
  side: Side;
  onEdit: (e: Expense) => void;
  onAdd: (title: string) => void;
}) {
  const mine = expenses.filter((e) => e.side === side);
  const { estimate, paid } = budgetTotals(expenses, side);
  const pct = estimate > 0 ? Math.min(100, (paid / estimate) * 100) : 0;
  const ideas = EXPENSE_IDEAS.filter((i) => !mine.some((e) => e.title.toLowerCase() === i.toLowerCase()));

  return (
    <div className="space-y-5">
      <Board color={SIDE_COLOR[side]}>
      <div className="space-y-4 pb-3">
      <h2 className="text-balance font-sign text-[1.75rem] leading-tight">{SIDE_LABEL[side]}&rsquo;s budget</h2>
      <Tally
        cells={[
          { value: rupeesShort(estimate), label: 'Estimated' },
          { value: rupeesShort(paid), label: 'Paid' },
          { value: rupeesShort(Math.max(0, estimate - paid)), label: 'Still to pay' },
        ]}
        bar={pct}
        color={SIDE_COLOR[side]}
      />

      {mine.length === 0 ? (
        <p className="text-[15px]" style={{ color: MUTED }}>Nothing budgeted here yet. Add costs as quotes come in, then log payments as you make them.</p>
      ) : (
        <ul className="divide-y divide-[#DCDFE4] border-y border-[#DCDFE4]">
          {mine.map((e) => (
            <li key={e.id}>
              <button onClick={() => onEdit(e)} className="flex w-full items-baseline gap-3 py-3 text-left">
                <span className="flex-1 text-base">{e.title}</span>
                <span className="text-sm tabular-nums" style={{ color: MUTED }}>
                  <span className="font-bold text-ink">{formatRupees(e.paid)}</span> of {formatRupees(e.estimate)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      </div>
      </Board>

      <div className="flex flex-wrap gap-1.5">
        <button onClick={() => onAdd('')} className="rounded-lg bg-truck px-4 py-2 text-sm font-bold text-white">Add expense</button>
        {ideas.slice(0, 6).map((i) => (
          <button key={i} onClick={() => onAdd(i)} className="rounded-lg border-2 border-[#C9CDD6] bg-white px-3 py-1.5 text-sm font-bold transition hover:border-ink">
            + {i}
          </button>
        ))}
      </div>
    </div>
  );
}

const NEXT_RSVP: Record<Rsvp, Rsvp> = { pending: 'yes', yes: 'no', no: 'pending' };
const RSVP_STYLE: Record<Rsvp, string> = {
  pending: 'border-[#C9CDD6] bg-white text-ink',
  yes: 'border-tota bg-tota text-white',
  no: 'border-[#C9CDD6] bg-[#E9EBEE] text-[#5A6275] line-through',
};

export function Guests({
  guests, side, onEdit, onAdd, onRsvp,
}: {
  guests: Guest[];
  side: Side;
  onEdit: (g: Guest) => void;
  onAdd: () => void;
  onRsvp: (g: Guest, rsvp: Rsvp) => void;
}) {
  const mine = guests.filter((g) => g.side === side);
  const { heads, confirmed, declined } = guestTotals(guests, side);

  return (
    <div className="space-y-5">
      <Board color={SIDE_COLOR[side]}>
      <div className="space-y-4 pb-3">
      <h2 className="text-balance font-sign text-[1.75rem] leading-tight">{SIDE_LABEL[side]}&rsquo;s guests</h2>
      <Tally
        cells={[
          { value: String(heads), label: 'Invited' },
          { value: String(confirmed), label: 'Coming' },
          { value: String(heads - confirmed - declined), label: 'Waiting to hear' },
        ]}
        color={SIDE_COLOR[side]}
      />

      {mine.length === 0 ? (
        <p className="text-[15px]" style={{ color: MUTED }}>No guests on this list yet. Add each family with how many are coming, then tap their status as RSVPs come in.</p>
      ) : (
        <ul className="divide-y divide-[#DCDFE4] border-y border-[#DCDFE4]">
          {mine.map((g) => (
            <li key={g.id} className="flex items-center gap-3 py-2.5">
              <button onClick={() => onEdit(g)} className="flex min-w-0 flex-1 items-baseline gap-2 text-left">
                <span className="truncate text-base">{g.name}</span>
                <span className="shrink-0 text-sm tabular-nums" style={{ color: MUTED }}>{g.heads} {g.heads === 1 ? 'person' : 'people'}</span>
              </button>
              <button
                onClick={() => onRsvp(g, NEXT_RSVP[g.rsvp])}
                aria-label={`RSVP for ${g.name}: ${RSVP_LABEL[g.rsvp]}. Tap to change`}
                className={`rounded-md border-2 px-2.5 py-1 text-xs font-bold transition ${RSVP_STYLE[g.rsvp]}`}
              >
                {RSVP_LABEL[g.rsvp]}
              </button>
            </li>
          ))}
        </ul>
      )}
      </div>
      </Board>

      <button onClick={onAdd} className="rounded-lg bg-truck px-4 py-2 text-sm font-bold text-white">Add guest</button>
    </div>
  );
}
