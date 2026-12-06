'use client';

import { useState } from 'react';
import {
  PHASES, budgetTotals, formatRupees, guestTotals, tasksByPhase,
  type Expense, type Guest, type Phase, type Rsvp, type Side, type Task,
} from '@/lib/wedding-logic';
import { RSVP_LABEL, SIDE_COLOR } from './WeddingSheet';

// Inline "add a task" row at the foot of each phase — type, press Enter.
function AddTaskRow({ onAdd }: { onAdd: (title: string) => Promise<void> }) {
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
      <button onClick={() => setOpen(true)} className="flex items-center gap-3 py-2 font-body text-sm font-bold text-cream/45 transition hover:text-cream/80">
        <span className="tick border-dashed text-xs">+</span>
        Add a task
      </button>
    );
  }
  return (
    <form onSubmit={add} className="flex items-center gap-2 py-1.5">
      <input
        autoFocus
        value={title}
        maxLength={200}
        onChange={(e) => setTitle(e.target.value)}
        onBlur={() => { if (!title.trim()) setOpen(false); }}
        onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); } }}
        placeholder="New task"
        aria-label="New task"
        className="field-soft min-w-0 flex-1 px-3 py-2 font-body text-sm"
      />
      <button type="submit" disabled={!title.trim() || busy} className="btn-candy px-4 py-2 text-xs">Add</button>
    </form>
  );
}

export function Checklist({
  tasks, side, phaseNow, onToggle, onEdit, onAdd,
}: {
  tasks: Task[];
  side: Side;
  phaseNow: Phase | null; // where today falls on the timeline (null: no date yet)
  onToggle: (t: Task) => void;
  onEdit: (t: Task) => void;
  onAdd: (phase: Phase, title: string) => Promise<void>;
}) {
  const color = SIDE_COLOR[side];
  const nowIndex = phaseNow ? PHASES.findIndex((p) => p.key === phaseNow) : -1;
  return (
    <div className="space-y-9">
      {tasksByPhase(tasks, side).map((group, i) => {
        const open = group.tasks.filter((t) => !t.done).length;
        const status = i === nowIndex ? 'You are here'
          : i < nowIndex && open > 0 ? `Catch up: ${open} still open`
          : i < nowIndex ? 'All done'
          : null;
        return (
        <section key={group.phase} aria-label={group.label}>
          <div className="mb-4 text-center">
            <h3 className={`ribbon -rotate-1 text-lg ${i < nowIndex && open === 0 ? 'opacity-60' : ''}`}>{group.label}</h3>
            {status && (
              <p
                className="mt-1.5 font-body text-xs font-bold"
                style={{ color: i === nowIndex ? color : i < nowIndex && open > 0 ? '#F0709E' : 'rgba(251,233,220,0.45)' }}
              >
                {status}
              </p>
            )}
          </div>
          <ul className="divide-y divide-cream/[0.07]">
            {group.tasks.map((t) => (
              <li key={t.id} className="flex items-start gap-3 py-2.5">
                <button
                  onClick={() => onToggle(t)}
                  role="checkbox"
                  aria-checked={t.done}
                  aria-label={t.title}
                  className="tick mt-0.5"
                  style={t.done ? { backgroundColor: color, borderColor: color } : undefined}
                >
                  {t.done && (
                    <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" aria-hidden>
                      <path d="M3 8.5l3.2 3L13 4.5" fill="none" stroke="#2a1322" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                </button>
                <button
                  onClick={() => onEdit(t)}
                  className={`flex-1 text-left font-body text-[15px] leading-snug transition ${t.done ? 'text-cream/40 line-through decoration-cream/30' : 'text-cream/90 hover:text-cream'}`}
                >
                  {t.title}
                </button>
              </li>
            ))}
          </ul>
          <AddTaskRow onAdd={(title) => onAdd(group.phase, title)} />
        </section>
        );
      })}
    </div>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="min-w-0">
      <div className="break-words font-serif text-lg leading-tight tabular-nums text-cream sm:text-2xl">{value}</div>
      <div className="font-body text-xs font-bold text-cream/50">{label}</div>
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
    <div className="space-y-6">
      <div className="space-y-3">
        <div className="grid grid-cols-3 gap-3">
          <Stat value={formatRupees(estimate)} label="Estimated" />
          <Stat value={formatRupees(paid)} label="Paid" />
          <Stat value={formatRupees(Math.max(0, estimate - paid))} label="Still to pay" />
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-cream/10" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label="Paid of estimate">
          <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${pct}%`, backgroundColor: SIDE_COLOR[side] }} />
        </div>
      </div>

      {mine.length === 0 ? (
        <p className="font-body text-sm text-cream/60">Nothing budgeted here yet. Add costs as you get quotes, then log payments as you make them.</p>
      ) : (
        <ul className="divide-y divide-cream/[0.07]">
          {mine.map((e) => (
            <li key={e.id}>
              <button onClick={() => onEdit(e)} className="flex w-full items-baseline gap-3 py-3 text-left">
                <span className="flex-1 font-body text-[15px] text-cream/90">{e.title}</span>
                <span className="font-body text-sm tabular-nums text-cream/55">
                  {formatRupees(e.paid)} <span className="text-cream/30">of</span> {formatRupees(e.estimate)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap gap-1.5">
        <button onClick={() => onAdd('')} className="btn-candy px-4 py-1.5 text-xs">Add expense</button>
        {ideas.slice(0, 6).map((i) => (
          <button key={i} onClick={() => onAdd(i)} className="chip px-3 py-1.5 font-body text-xs font-bold text-cream/70 transition hover:text-cream">
            + {i}
          </button>
        ))}
      </div>
    </div>
  );
}

const NEXT_RSVP: Record<Rsvp, Rsvp> = { pending: 'yes', yes: 'no', no: 'pending' };
const RSVP_STYLE: Record<Rsvp, string> = {
  pending: 'border-cream/20 text-cream/60',
  yes: 'border-zamurd/60 bg-zamurd/15 text-zamurd',
  no: 'border-cream/10 text-cream/35 line-through',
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
    <div className="space-y-6">
      <div className="grid grid-cols-3 gap-3">
        <Stat value={String(heads)} label="Invited" />
        <Stat value={String(confirmed)} label="Coming" />
        <Stat value={String(heads - confirmed - declined)} label="Waiting to hear" />
      </div>

      {mine.length === 0 ? (
        <p className="font-body text-sm text-cream/60">No guests on this list yet. Add each family with how many people are coming, then tap their status as RSVPs come in.</p>
      ) : (
        <ul className="divide-y divide-cream/[0.07]">
          {mine.map((g) => (
            <li key={g.id} className="flex items-center gap-3 py-2.5">
              <button onClick={() => onEdit(g)} className="flex flex-1 items-baseline gap-2 text-left">
                <span className="font-body text-[15px] text-cream/90">{g.name}</span>
                <span className="font-body text-xs font-bold tabular-nums text-cream/40">{g.heads} {g.heads === 1 ? 'person' : 'people'}</span>
              </button>
              <button
                onClick={() => onRsvp(g, NEXT_RSVP[g.rsvp])}
                title="Tap to change RSVP"
                className={`rounded-full border px-2.5 py-1 font-body text-[11px] font-bold transition ${RSVP_STYLE[g.rsvp]}`}
              >
                {RSVP_LABEL[g.rsvp]}
              </button>
            </li>
          ))}
        </ul>
      )}

      <button onClick={onAdd} className="btn-candy px-4 py-1.5 text-xs">Add guest</button>
    </div>
  );
}
