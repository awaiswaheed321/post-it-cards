'use client';

import { useEffect, useMemo, useState } from 'react';
import type { AuthUser } from '@/lib/types';
import { addPlanItem, deletePlanItem, seedPlanOnce, subscribePlan, updatePlanItem } from '@/lib/wedding';
import {
  SIDES, currentPhase, dayTime, eventTime, nextEvent, ofKind, progress, sortEvents, weddingDate,
  type PlanData, type PlanItem, type Side, type Target, type WeddingEvent,
} from '@/lib/wedding-logic';
import { WeddingSheet, SIDE_COLOR, SIDE_LABEL } from './WeddingSheet';
import { Budget, Checklist, Guests } from './WeddingLists';

type Tab = 'checklist' | 'budget' | 'guests';
const TABS: { key: Tab; label: string }[] = [
  { key: 'checklist', label: 'Checklist' },
  { key: 'budget', label: 'Budget' },
  { key: 'guests', label: 'Guests' },
];

const SIDE_KEY = 'wedding:side';

function formatWhen(t: number): string {
  const d = new Date(t);
  return `${d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}, ${d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
}

const shortDay = (t: number) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const longDay = (t: number) => new Date(t).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

// "13 – 31 Mar 2027", "28 Feb – 6 Mar 2027", "20 Dec 2026 – 3 Jan 2027".
function rangeLabel(from: number, to: number): string {
  const a = new Date(from);
  const b = new Date(to);
  const end = b.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  if (a.getFullYear() !== b.getFullYear()) return `${a.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })} – ${end}`;
  if (a.getMonth() !== b.getMonth()) return `${a.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} – ${end}`;
  return `${a.getDate()} – ${end}`;
}

function useNow(): number | null {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);
  return now;
}

function BigNumber({ value, unit }: { value: number; unit: string }) {
  return (
    <div className="flex items-baseline justify-center gap-3">
      <span className="font-serif text-[5.5rem] leading-none tabular-nums text-cream sm:text-[6.5rem]">{value}</span>
      <span className="font-serif text-2xl text-cream/70">{unit}</span>
    </div>
  );
}

function Countdown({
  now, events, target, onPickDate, onEditTarget,
}: {
  now: number | null;
  events: WeddingEvent[];
  target: Target | null;
  onPickDate: () => void;
  onEditTarget: () => void;
}) {
  if (now === null) return <div className="h-28" />;

  const next = nextEvent(events, now);
  const anyDated = events.some((e) => eventTime(e.date) !== null);

  // No exact dates yet: count toward the tentative target instead.
  const likely = target ? dayTime(target.likely) ?? dayTime(target.from) : null;
  if (!anyDated && target && likely !== null && likely > now) {
    const from = dayTime(target.from);
    const to = dayTime(target.to);
    const days = Math.ceil((likely - now) / 86_400_000);
    return (
      <div className="py-2 text-center">
        <BigNumber value={days} unit={days === 1 ? 'day' : 'days'} />
        <p className="mt-1 font-body text-sm text-cream/70">
          until the shaadi, if it&rsquo;s <span className="font-bold text-marigold">{longDay(likely)}</span>
        </p>
        <button onClick={onEditTarget} className="mt-1.5 font-body text-xs leading-relaxed text-cream/45 hover:text-cream/70">
          <span className="underline decoration-cream/20 underline-offset-4">
            Aiming for {from !== null && to !== null ? rangeLabel(from, to) : 'a date'}
          </span>
          {target.note && <span className="block">{target.note}</span>}
        </button>
      </div>
    );
  }

  if (!next) {
    return (
      <div className="py-4 text-center">
        <p className="font-serif text-3xl leading-tight text-cream">{anyDated ? 'Shaadi Mubarak!' : 'When’s the big day?'}</p>
        {!anyDated && (
          <button onClick={target ? onPickDate : onEditTarget} className="mt-3 font-body text-sm font-bold text-marigold underline underline-offset-4">
            {target ? 'Set a date on your first event to start the countdown' : 'Set a target date to start the countdown'}
          </button>
        )}
      </div>
    );
  }

  const ms = eventTime(next.date)! - now;
  const days = Math.floor(ms / 86_400_000);
  const hours = Math.floor((ms % 86_400_000) / 3_600_000);
  const minutes = Math.floor((ms % 3_600_000) / 60_000);

  return (
    <div className="py-2 text-center">
      <BigNumber
        value={days > 0 ? days : hours}
        unit={days > 0 ? (days === 1 ? 'day' : 'days') : (hours === 1 ? 'hour' : 'hours')}
      />
      <p className="mt-1 font-body text-sm text-cream/70">
        {days > 0 && hours > 0 ? `and ${hours} hr ${minutes} min ` : `and ${minutes} min `}
        until the <span className="font-bold" style={{ color: SIDE_COLOR[next.side] }}>{next.title}</span>
      </p>
      <p className="mt-0.5 font-body text-xs text-cream/45">
        {formatWhen(eventTime(next.date)!)}{next.venue ? `, ${next.venue}` : ''}
      </p>
    </div>
  );
}

function EventStrip({ events, onEdit, onAdd }: { events: WeddingEvent[]; onEdit: (e: WeddingEvent) => void; onAdd: () => void }) {
  return (
    <div className="-mx-4 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
      <ol className="flex gap-2">
        {sortEvents(events).map((e) => {
          const t = eventTime(e.date);
          const past = t !== null && t < Date.now();
          return (
            <li key={e.id} className="shrink-0">
              <button
                onClick={() => onEdit(e)}
                className={`w-[6.5rem] rounded-2xl border border-cream/10 bg-black/20 px-3 py-2.5 text-left transition hover:border-cream/25 ${past ? 'opacity-45' : ''}`}
                style={{ borderTopColor: SIDE_COLOR[e.side], borderTopWidth: 3 }}
              >
                <div className="truncate font-serif text-base text-cream">{e.title}</div>
                <div className="mt-0.5 font-body text-[11px] font-bold text-cream/50">
                  {t !== null ? new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : 'Add date'}
                </div>
              </button>
            </li>
          );
        })}
        <li className="shrink-0">
          <button onClick={onAdd} aria-label="Add event" className="grid h-full min-h-[3.75rem] w-12 place-items-center rounded-2xl border border-dashed border-cream/20 font-body text-lg text-cream/50 transition hover:text-cream">
            +
          </button>
        </li>
      </ol>
    </div>
  );
}

export function Wedding({ user, encKey, onClose }: { user: AuthUser; encKey: CryptoKey; onClose: () => void }) {
  const [items, setItems] = useState<PlanItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [side, setSide] = useState<Side>('together');
  const [tab, setTab] = useState<Tab>('checklist');
  const [sheet, setSheet] = useState<PlanData | PlanItem | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    try {
      const saved = localStorage.getItem(SIDE_KEY) as Side | null;
      if (saved && SIDES.includes(saved)) setSide(saved);
    } catch { /* storage unavailable — keep default */ }
  }, []);
  const pickSide = (s: Side) => {
    setSide(s);
    try { localStorage.setItem(SIDE_KEY, s); } catch { /* ignore */ }
  };

  useEffect(() => {
    // First open ever writes the starter checklist; every later open is a no-op.
    void seedPlanOnce(user.uid, encKey).catch((err) => console.error('seed failed', err));
    return subscribePlan(encKey, (next) => { setItems(next); setLoading(false); });
  }, [user.uid, encKey]);

  // Esc closes the sheet first, then the planner.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (sheet) setSheet(null);
      else onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [sheet, onClose]);

  const tasks = useMemo(() => ofKind(items, 'task'), [items]);
  const expenses = useMemo(() => ofKind(items, 'expense'), [items]);
  const guests = useMemo(() => ofKind(items, 'guest'), [items]);
  const events = useMemo(() => ofKind(items, 'event'), [items]);
  const target = useMemo(() => ofKind(items, 'target')[0] ?? null, [items]);
  const now = useNow();
  const wedding = weddingDate(events, target);
  const phaseNow = now !== null && wedding !== null ? currentPhase(now, wedding) : null;
  const editTarget = () => setSheet(target ?? {
    kind: 'target', side: 'together', from: '', to: '', likely: '', note: '', order: Date.now(),
  });

  const fail = (what: string) => (err: unknown) => {
    console.error(err);
    setError(`Couldn't ${what}. Check your connection and try again.`);
  };

  const add = (data: PlanData) => addPlanItem(user.uid, data, encKey);
  // Optimistic: show the change now; the live subscription confirms it.
  const update = async (item: PlanItem) => {
    const before = items.find((i) => i.id === item.id);
    setItems((prev) => prev.map((i) => (i.id === item.id ? item : i)));
    try {
      await updatePlanItem(item, encKey);
    } catch (err) {
      if (before) setItems((prev) => prev.map((i) => (i.id === item.id ? before : i)));
      throw err;
    }
  };
  const save = (item: PlanData | PlanItem) => ('id' in item ? update(item) : add(item));
  const order = () => Date.now();

  return (
    <main className="wedding mx-auto flex min-h-[100dvh] w-full max-w-md flex-col gap-6 px-4 pb-16 pt-6 sm:pt-8">
      <header className="flex items-center justify-between gap-2">
        <button onClick={onClose} className="chip px-3 py-1.5 font-body text-xs font-bold text-cream/80 transition hover:bg-white/10 hover:text-cream">
          ← Notes
        </button>
        <h1 className="font-serif text-2xl text-cream">Our shaadi</h1>
        <span className="w-[4.5rem]" aria-hidden />
      </header>

      {error && (
        <button onClick={() => setError('')} className="rounded-2xl border border-rani/40 bg-rani/10 px-4 py-2 text-left font-body text-xs font-bold text-rani" role="alert">
          {error} <span className="text-rani/60">(dismiss)</span>
        </button>
      )}

      {loading ? (
        <div className="grid flex-1 place-items-center font-serif text-3xl text-cream/45">
          <span className="animate-sway">loading…</span>
        </div>
      ) : (
        <>
          <section aria-label="Countdown and events" className="space-y-4">
            <Countdown
              now={now}
              events={events}
              target={target}
              onPickDate={() => { const first = sortEvents(events)[0]; if (first) setSheet(first); }}
              onEditTarget={editTarget}
            />
            <EventStrip
              events={events}
              onEdit={setSheet}
              onAdd={() => setSheet({ kind: 'event', side: 'together', title: '', date: '', venue: '', order: order() })}
            />
          </section>

          <nav aria-label="Whose list" className="grid grid-cols-3 gap-2">
            {SIDES.map((s) => {
              const { done, total } = progress(tasks, s);
              const on = s === side;
              return (
                <button
                  key={s}
                  onClick={() => pickSide(s)}
                  aria-pressed={on}
                  className="rounded-2xl border px-2 py-2.5 text-center transition"
                  style={on
                    ? { backgroundColor: SIDE_COLOR[s], borderColor: SIDE_COLOR[s], color: '#2a1322' }
                    : { borderColor: 'rgba(251,233,220,0.14)', color: '#FBE9DC' }}
                >
                  <div className="font-serif text-lg leading-tight">{SIDE_LABEL[s]}</div>
                  <div className={`font-body text-[11px] font-bold tabular-nums ${on ? 'opacity-70' : 'opacity-50'}`}>
                    {done}/{total} done
                  </div>
                  <div className="mx-auto mt-1.5 h-1 w-3/4 overflow-hidden rounded-full" style={{ backgroundColor: on ? 'rgba(42,19,34,0.18)' : 'rgba(251,233,220,0.1)' }}>
                    <div className="h-full rounded-full" style={{ width: `${total ? (done / total) * 100 : 0}%`, backgroundColor: on ? '#2a1322' : SIDE_COLOR[s] }} />
                  </div>
                </button>
              );
            })}
          </nav>

          <div role="tablist" className="flex gap-5 border-b border-cream/10">
            {TABS.map((t) => (
              <button
                key={t.key}
                role="tab"
                aria-selected={t.key === tab}
                onClick={() => setTab(t.key)}
                className={`-mb-px border-b-2 pb-2 font-body text-sm font-bold transition ${t.key === tab ? 'text-cream' : 'border-transparent text-cream/45 hover:text-cream/75'}`}
                style={t.key === tab ? { borderColor: SIDE_COLOR[side] } : undefined}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div role="tabpanel">
            {tab === 'checklist' && (
              <Checklist
                tasks={tasks}
                side={side}
                phaseNow={phaseNow}
                onToggle={(t) => void update({ ...t, done: !t.done }).catch(fail('update that task'))}
                onEdit={setSheet}
                onAdd={(phase, title) => add({ kind: 'task', side, phase, title, done: false, order: order() }).catch(fail('add that task'))}
              />
            )}
            {tab === 'budget' && (
              <Budget
                expenses={expenses}
                side={side}
                onEdit={setSheet}
                onAdd={(title) => setSheet({ kind: 'expense', side, title, estimate: 0, paid: 0, order: order() })}
              />
            )}
            {tab === 'guests' && (
              <Guests
                guests={guests}
                side={side}
                onEdit={setSheet}
                onAdd={() => setSheet({ kind: 'guest', side, name: '', heads: 1, rsvp: 'pending', order: order() })}
                onRsvp={(g, rsvp) => void update({ ...g, rsvp }).catch(fail('update that RSVP'))}
              />
            )}
          </div>
        </>
      )}

      {sheet && (
        <WeddingSheet
          key={'id' in sheet ? sheet.id : 'new'}
          item={sheet}
          onSave={save}
          onDelete={'id' in sheet ? () => deletePlanItem((sheet as PlanItem).id) : undefined}
          onClose={() => setSheet(null)}
        />
      )}
    </main>
  );
}
