'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { AuthUser } from '@/lib/types';
import { addPlanItem, deletePlanItem, seedPlanOnce, subscribePlan, updatePlanItem } from '@/lib/wedding';
import {
  SIDES, applyPlanDates, currentPhase, dayTime, eventSlot, eventTime, nextEvent, ofKind, plannedDay, progress, weddingDate,
  type PlanData, type PlanItem, type ShownEvent, type Side, type Target,
} from '@/lib/wedding-logic';
import { WeddingSheet, SIDE_COLOR, SIDE_LABEL, SIDE_ON, type PlanData as SheetData } from './WeddingSheet';
import { Budget, Checklist, Events, Guests } from './WeddingLists';
import { Dates, TripStrip } from './WeddingDates';
import { EventPage } from './WeddingEventPage';
import { buildTimeline, normalize, planDays, type OptionId } from '@/lib/date-plan';
import { Icon, Jhalar, Phool, type IconName } from './WeddingArt';

type Tab = 'tasks' | 'dates' | 'events' | 'budget' | 'guests';
const TABS: { key: Tab; label: string; icon: IconName }[] = [
  { key: 'tasks', label: 'Tasks', icon: 'tasks' },
  { key: 'dates', label: 'Dates', icon: 'plane' },
  { key: 'events', label: 'Events', icon: 'events' },
  { key: 'budget', label: 'Budget', icon: 'budget' },
  { key: 'guests', label: 'Guests', icon: 'guests' },
];

const SIDE_KEY = 'wedding:side';
const TAB_KEY = 'wedding:tab';

const time = (t: number) => new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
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

// The painted name board in the header: days to go, and to what.
function Plaque({
  now, events, target, onPickDate, onEditTarget,
}: {
  now: number | null;
  events: ShownEvent[];
  target: Target | null;
  onPickDate: (e: ShownEvent) => void;
  onEditTarget: () => void;
}) {
  let body: React.ReactNode = null;
  let onClick: (() => void) | undefined;

  if (now !== null) {
    // Count to the Baraat until its week, then to whichever event is next.
    const baraat = events.find((e) => eventSlot(e.title) === 'baraat' && (eventTime(e.date) ?? 0) - now > 7 * 86_400_000);
    const next = baraat ?? nextEvent(events, now);
    const anyDated = events.some((e) => eventTime(e.date) !== null);
    const likely = target ? dayTime(target.likely) ?? dayTime(target.from) : null;

    if (!anyDated && target && likely !== null && likely > now) {
      // No exact dates yet: count toward the tentative target instead.
      const from = dayTime(target.from);
      const to = dayTime(target.to);
      const days = Math.ceil((likely - now) / 86_400_000);
      onClick = onEditTarget;
      body = (
        <>
          <Count n={days} unit={days === 1 ? 'day' : 'days'} />
          <p className="mt-1 text-[17px] font-bold">until the shaadi, if it&rsquo;s {longDay(likely)}</p>
          <p className="text-sm text-white/85">
            Aiming for {from !== null && to !== null ? rangeLabel(from, to) : 'a date'}
            {target.note && <span className="block">{target.note}</span>}
          </p>
        </>
      );
    } else if (next) {
      const ms = eventTime(next.date)! - now;
      const days = Math.floor(ms / 86_400_000);
      const hours = Math.floor((ms % 86_400_000) / 3_600_000);
      const minutes = Math.floor((ms % 3_600_000) / 60_000);
      onClick = () => onPickDate(next);
      body = (
        <>
          {days > 0
            ? <Count n={days} unit={days === 1 ? 'day' : 'days'} />
            : <Count n={hours} unit={`hr ${minutes} min`} />}
          <p className="mt-1 text-[17px] font-bold">until the {next.title}</p>
          <p className="text-sm text-white/85">
            {longDay(eventTime(next.date)!)} at {time(eventTime(next.date)!)}{next.venue ? `, ${next.venue}` : ''}
          </p>
        </>
      );
    } else {
      onClick = onEditTarget;
      body = (
        <>
          <p className="font-sign text-4xl leading-tight text-haldi">{anyDated ? 'Shaadi Mubarak!' : 'When’s the big day?'}</p>
          {!anyDated && <p className="mt-1 text-sm font-bold underline underline-offset-4">Pick your dates, or set a target date, to start the countdown</p>}
        </>
      );
    }
  }

  const Board = onClick ? 'button' : 'div';
  return (
    <Board
      onClick={onClick}
      className="relative mt-3 block w-full rounded-xl border-[3px] border-haldi bg-truckdeep px-4 pb-3 pt-2 text-left text-white shadow-[inset_0_0_0_3px_#B81E33,inset_0_0_0_5px_rgba(246,184,0,0.45)]"
    >
      {/* rivets, as on a painted board */}
      <span className="absolute -left-[7px] top-1/2 h-3 w-3 -translate-y-1/2 rounded-full bg-haldi" aria-hidden />
      <span className="absolute -right-[7px] top-1/2 h-3 w-3 -translate-y-1/2 rounded-full bg-haldi" aria-hidden />
      <Phool className="absolute right-3 top-3 h-7 w-7" />
      <Phool className="absolute right-10 top-5 h-4 w-4" petal="#E0306F" centre="#F6B800" />
      <div className="min-h-[6.5rem]">{body}</div>
    </Board>
  );
}

function Count({ n, unit }: { n: number; unit: string }) {
  return (
    <p className="flex items-baseline gap-2">
      <span className="font-sign text-[4rem] leading-[0.95] tabular-nums text-haldi">{n}</span>
      <span className="text-lg font-extrabold">{unit}</span>
    </p>
  );
}

// Bride left, Together centre, Groom right; only the side you're on is painted.
function SideBoards({ side, onPick, sub }: { side: Side; onPick: (s: Side) => void; sub: (s: Side) => string }) {
  return (
    <div role="group" aria-label="Whose list" className="grid grid-cols-3 gap-2">
      {SIDES.map((s) => {
        const on = s === side;
        return (
          <button
            key={s}
            onClick={() => onPick(s)}
            aria-pressed={on}
            className="rounded-lg border-2 px-3 py-2 text-left transition"
            style={on
              ? { backgroundColor: SIDE_COLOR[s], borderColor: SIDE_COLOR[s], color: SIDE_ON[s] }
              : { backgroundColor: '#fff', borderColor: '#D5D8DE', color: '#14213D' }}
          >
            <span className="block text-[15px] font-extrabold leading-tight">{SIDE_LABEL[s]}</span>
            <span className="block text-xs font-semibold tabular-nums" style={{ opacity: on ? 0.9 : 0.75 }}>{sub(s)}</span>
          </button>
        );
      })}
    </div>
  );
}

export function Wedding({
  user, encKey, onClose, onLock, onSignOut,
}: {
  user: AuthUser;
  encKey: CryptoKey;
  onClose: () => void;
  onLock: () => void;
  onSignOut: () => void;
}) {
  const [items, setItems] = useState<PlanItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [side, setSide] = useState<Side>('together');
  const [tab, setTab] = useState<Tab>('tasks');
  const [openEventId, setOpenEventId] = useState<string | null>(null);
  const [sheet, setSheet] = useState<SheetData | PlanItem<SheetData> | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    try {
      const saved = localStorage.getItem(SIDE_KEY) as Side | null;
      if (saved && SIDES.includes(saved)) setSide(saved);
      const savedTab = localStorage.getItem(TAB_KEY) as Tab | null;
      if (savedTab && TABS.some((t) => t.key === savedTab)) setTab(savedTab);
    } catch { /* storage unavailable — keep defaults */ }
  }, []);
  const pickSide = (s: Side) => {
    setSide(s);
    try { localStorage.setItem(SIDE_KEY, s); } catch { /* ignore */ }
  };
  const pickTab = (t: Tab) => {
    setTab(t);
    setOpenEventId(null);
    window.scrollTo({ top: 0 });
    try { localStorage.setItem(TAB_KEY, t); } catch { /* ignore */ }
  };

  useEffect(() => {
    // First open ever writes the starter checklist; every later open is a no-op.
    void seedPlanOnce(user.uid, encKey).catch((err) => console.error('seed failed', err));
    return subscribePlan(encKey, (next) => { setItems(next); setLoading(false); });
  }, [user.uid, encKey]);

  // Paint the phone's status bar truck red while the planner is open.
  useEffect(() => {
    let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    const created = !meta;
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'theme-color';
      document.head.appendChild(meta);
    }
    const before = meta.content;
    meta.content = '#D7263D';
    return () => {
      if (created) meta.remove();
      else meta.content = before;
    };
  }, []);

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
  const datePlan = useMemo(() => ofKind(items, 'dates')[0] ?? null, [items]);
  const picks = useMemo(() => normalize(datePlan?.picks), [datePlan]);
  // The date plan dates Mehndi, Baraat, Walima (and Mayun, Nikkah) everywhere.
  const slots = useMemo(() => planDays(buildTimeline(picks)), [picks]);
  const shown = useMemo(() => applyPlanDates(events, slots), [events, slots]);
  const planned = Object.keys(slots).length > 0;
  const openEvent = (id: string) => { pickTab('events'); setOpenEventId(id); };
  const editEvent = (id: string) => { const raw = events.find((e) => e.id === id); if (raw) setSheet(raw); };
  const now = useNow();
  const wedding = weddingDate(shown, target);
  const phaseNow = now !== null && wedding !== null ? currentPhase(now, wedding) : null;
  const editTarget = () => setSheet(target ?? {
    kind: 'target', side: 'together', from: '', to: '', likely: '', note: '', order: Date.now(),
  });

  const fail = (what: string) => (err: unknown) => {
    console.error(err);
    setError(`Couldn't ${what}. Check your connection and try again.`);
  };

  const add = async (data: PlanData) => { await addPlanItem(user.uid, data, encKey); };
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
  // One shared date plan. The first save creates it; saves run one after
  // another so two quick taps can't create two plans.
  const datesId = useRef<string | null>(null);
  const datesQueue = useRef<Promise<void>>(Promise.resolve());
  const saveDates = (next: Set<OptionId>) => {
    const data = { kind: 'dates' as const, side: 'together' as const, order: 0, picks: [...next] };
    datesQueue.current = datesQueue.current.then(async () => {
      const id = datePlan?.id ?? datesId.current;
      if (id) await update({ ...data, id });
      else datesId.current = await addPlanItem(user.uid, data, encKey);
    }).catch(fail('save your dates'));
  };
  const save = (item: PlanData | PlanItem) => ('id' in item ? update(item) : add(item));
  const order = () => Date.now();

  const from = target ? dayTime(target.from) : null;
  const to = target ? dayTime(target.to) : null;
  const likely = target ? dayTime(target.likely) : null;

  return (
    // Sits above the notes app's fixed glow layer, which would otherwise tint the page.
    <div className="wedding tk-ground relative z-10 min-h-[100dvh]">
      <header className="bg-truck text-white">
        <div className="mx-auto w-full max-w-md px-4 pb-4 pt-[max(0.75rem,env(safe-area-inset-top))]">
          <div className="flex items-center justify-between">
            <button onClick={onClose} className="-ml-2 flex items-center gap-1 rounded-md px-2 py-1.5 text-sm font-bold text-white/90 hover:bg-white/10">
              <Icon name="back" className="h-4 w-4" /> Notes
            </button>
            <h1 className="font-sign text-2xl leading-none">Our shaadi</h1>
            <div className="flex items-center">
              <button onClick={onLock} aria-label="lock" title="Forget the phrase on this device" className="grid h-9 w-9 place-items-center rounded-md text-white/90 hover:bg-white/10">
                <Icon name="lock" />
              </button>
              <button onClick={onSignOut} aria-label="sign out" title="Sign out" className="-mr-2 grid h-9 w-9 place-items-center rounded-md text-white/90 hover:bg-white/10">
                <Icon name="signout" />
              </button>
            </div>
          </div>
          {loading ? (
            <div className="mt-3 h-[9.25rem] rounded-xl border-[3px] border-haldi/50 bg-truckdeep/70" aria-hidden />
          ) : (
            <Plaque
              now={now}
              events={shown}
              target={target}
              onPickDate={(e) => openEvent(e.id)}
              onEditTarget={editTarget}
            />
          )}
        </div>
      </header>
      <Jhalar />

      <main className="mx-auto w-full max-w-md px-4 pb-32 pt-4">
        {error && (
          <button onClick={() => setError('')} className="mb-4 w-full rounded-lg border-2 border-truck bg-white px-4 py-2 text-left text-sm font-bold text-truck" role="alert">
            {error} <span className="font-semibold text-[#5A6275]">(dismiss)</span>
          </button>
        )}

        {loading ? (
          <p className="py-16 text-center font-sign text-2xl text-[#5A6275]">Loading your plan…</p>
        ) : (
          <div className="space-y-6">
            {tab !== 'events' && tab !== 'dates' && (
              <SideBoards
                side={side}
                onPick={pickSide}
                sub={(s) => {
                  if (tab === 'tasks') { const { done, total } = progress(tasks, s); return `${done} of ${total} done`; }
                  if (tab === 'guests') return `${guests.filter((g) => g.side === s).reduce((n, g) => n + g.heads, 0)} invited`;
                  { const n = expenses.filter((e) => e.side === s).length; return `${n} ${n === 1 ? 'cost' : 'costs'}`; }
                }}
              />
            )}

            {tab === 'tasks' && (
              <Checklist
                tasks={tasks}
                events={shown}
                onOpenEvent={openEvent}
                side={side}
                phaseNow={phaseNow}
                onToggle={(t) => void update({ ...t, done: !t.done }).catch(fail('update that task'))}
                onEdit={setSheet}
                onAdd={(phase, title, eventId) => add({ kind: 'task', side, phase, title, done: false, notes: '', eventId, order: order() }).catch(fail('add that task'))}
              />
            )}
            {tab === 'dates' && <Dates picks={picks} onSave={saveDates} />}
            {tab === 'events' && openEventId && shown.some((e) => e.id === openEventId) && (() => {
              const ev = shown.find((e) => e.id === openEventId)!;
              return (
                <EventPage
                  event={ev}
                  tasks={tasks}
                  phaseNow={phaseNow}
                  onBack={() => setOpenEventId(null)}
                  onEdit={() => editEvent(ev.id)}
                  onToggle={(t) => void update({ ...t, done: !t.done }).catch(fail('update that task'))}
                  onEditTask={setSheet}
                  onAdd={(title, phase) => add({ kind: 'task', side: ev.side, phase, title, done: false, notes: '', eventId: ev.id, order: order() }).catch(fail('add that task'))}
                />
              );
            })()}
            {tab === 'events' && !(openEventId && shown.some((e) => e.id === openEventId)) && (
              <Events
                events={shown}
                tasks={tasks}
                onOpen={(e) => setOpenEventId(e.id)}
                onAdd={() => setSheet({ kind: 'event', side: 'together', title: '', date: '', venue: '', menu: [], dateFromPlan: true, order: order() })}
                top={planned || picks.size > 1 ? <TripStrip picks={picks} onOpen={() => pickTab('dates')} /> : (
                  <button onClick={editTarget} className="flex w-full items-center justify-between gap-3 rounded-lg border-2 border-dashed border-ink/40 bg-white px-4 py-3 text-left">
                    <span>
                      <span className="block text-sm font-bold text-[#5A6275]">Shaadi window</span>
                      <span className="block text-base font-extrabold">
                        {from !== null && to !== null ? rangeLabel(from, to) : 'Not set yet'}
                      </span>
                      {likely !== null && <span className="block text-sm">Most likely {longDay(likely)}</span>}
                      {target?.note && <span className="block text-sm" style={{ color: '#5A6275' }}>{target.note}</span>}
                    </span>
                    <span className="shrink-0 text-sm font-bold text-mor">Change</span>
                  </button>
                )}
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
        )}
      </main>

      <nav aria-label="Planner" className="fixed inset-x-0 bottom-0 z-40 bg-ink pb-[env(safe-area-inset-bottom)] text-white">
        <div className="tk-stripes h-1.5" aria-hidden />
        <div className="mx-auto grid max-w-md grid-cols-5">
          {TABS.map((t) => {
            const on = t.key === tab;
            return (
              <button
                key={t.key}
                onClick={() => pickTab(t.key)}
                aria-current={on ? 'page' : undefined}
                className={`flex flex-col items-center gap-0.5 pb-2.5 pt-2 text-xs font-bold transition ${on ? 'text-haldi' : 'text-white/80 hover:text-white'}`}
              >
                <span className={`mb-1 h-1 w-6 rounded-full ${on ? 'bg-haldi' : 'bg-transparent'}`} aria-hidden />
                <Icon name={t.icon} className="h-6 w-6" />
                {t.label}
              </button>
            );
          })}
        </div>
      </nav>

      {sheet && (
        <WeddingSheet
          key={'id' in sheet ? sheet.id : 'new'}
          item={sheet}
          events={shown}
          planDay={sheet.kind === 'event' ? plannedDay(sheet, slots) : null}
          onSave={save}
          onDelete={'id' in sheet ? () => deletePlanItem((sheet as PlanItem).id) : undefined}
          onClose={() => setSheet(null)}
        />
      )}
    </div>
  );
}
