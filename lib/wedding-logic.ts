// Wedding planner — types and pure logic (no Firebase/DOM; unit-tested).
//
// Every planner item is one Firestore doc holding an encrypted JSON payload.
// The payload's `kind` says what it is; `side` says whose list it belongs to.

export type Side = 'bride' | 'together' | 'groom';
export const SIDES: Side[] = ['bride', 'together', 'groom'];

export type Phase = '6-12m' | '3-5m' | '1-2m' | '1w' | 'day';
export const PHASES: { key: Phase; label: string }[] = [
  { key: '6-12m', label: '6–12 months before' },
  { key: '3-5m', label: '3–5 months before' },
  { key: '1-2m', label: '1–2 months before' },
  { key: '1w', label: '1 week before' },
  { key: 'day', label: 'Wedding day' },
];

export type Rsvp = 'pending' | 'yes' | 'no';

interface Base {
  side: Side;
  order: number; // sort key within its list (seed index, or Date.now() when added)
}

// `notes` is free text: reminders, who to call, what was agreed.
export interface TaskData extends Base { kind: 'task'; phase: Phase; title: string; done: boolean; notes: string }
export interface ExpenseData extends Base { kind: 'expense'; title: string; estimate: number; paid: number }
export interface GuestData extends Base { kind: 'guest'; name: string; heads: number; rsvp: Rsvp }
// `date` is a local "YYYY-MM-DDTHH:mm" string (or '' until picked).
// `menu` is the food served at the event, one dish per entry.
export interface EventData extends Base { kind: 'event'; title: string; date: string; venue: string; menu: string[] }
// The tentative wedding window, before exact event dates are fixed. One per plan.
// Dates are local "YYYY-MM-DD"; `likely` is your best guess inside the window.
export interface TargetData extends Base { kind: 'target'; from: string; to: string; likely: string; note: string }

// Which travel/wedding options you've picked (see lib/date-plan). One per plan.
export interface DatesData extends Base { kind: 'dates'; picks: string[] }

export type PlanData = TaskData | ExpenseData | GuestData | EventData | TargetData | DatesData;
export type PlanItem<T extends PlanData = PlanData> = T & { id: string };

export type Task = PlanItem<TaskData>;
export type Expense = PlanItem<ExpenseData>;
export type Guest = PlanItem<GuestData>;
export type WeddingEvent = PlanItem<EventData>;
export type Target = PlanItem<TargetData>;
export type DatePlan = PlanItem<DatesData>;

const byOrder = (a: { order: number }, b: { order: number }) => a.order - b.order;

export function ofKind<K extends PlanData['kind']>(
  items: PlanItem[],
  kind: K,
): PlanItem<Extract<PlanData, { kind: K }>>[] {
  return items
    .filter((i): i is PlanItem<Extract<PlanData, { kind: K }>> => i.kind === kind)
    .sort(byOrder);
}

export function tasksByPhase(tasks: Task[], side: Side): { phase: Phase; label: string; tasks: Task[] }[] {
  return PHASES.map(({ key, label }) => ({
    phase: key,
    label,
    tasks: tasks.filter((t) => t.side === side && t.phase === key).sort(byOrder),
  }));
}

export function progress(tasks: Task[], side: Side): { done: number; total: number } {
  const mine = tasks.filter((t) => t.side === side);
  return { done: mine.filter((t) => t.done).length, total: mine.length };
}

export function budgetTotals(expenses: Expense[], side: Side): { estimate: number; paid: number } {
  return expenses
    .filter((e) => e.side === side)
    .reduce((acc, e) => ({ estimate: acc.estimate + e.estimate, paid: acc.paid + e.paid }), { estimate: 0, paid: 0 });
}

export function guestTotals(guests: Guest[], side: Side): { heads: number; confirmed: number; declined: number } {
  return guests
    .filter((g) => g.side === side)
    .reduce(
      (acc, g) => ({
        heads: acc.heads + g.heads,
        confirmed: acc.confirmed + (g.rsvp === 'yes' ? g.heads : 0),
        declined: acc.declined + (g.rsvp === 'no' ? g.heads : 0),
      }),
      { heads: 0, confirmed: 0, declined: 0 },
    );
}

// Local "YYYY-MM-DDTHH:mm" → epoch ms (null when empty or unparseable).
export function eventTime(date: string): number | null {
  if (!date) return null;
  const t = new Date(date).getTime();
  return Number.isNaN(t) ? null : t;
}

// Events in date order; undated ones keep their seed order at the end.
export function sortEvents(events: WeddingEvent[]): WeddingEvent[] {
  return [...events].sort((a, b) => {
    const ta = eventTime(a.date);
    const tb = eventTime(b.date);
    if (ta !== null && tb !== null) return ta - tb;
    if (ta !== null) return -1;
    if (tb !== null) return 1;
    return a.order - b.order;
  });
}

// The soonest event that hasn't started yet.
export function nextEvent(events: WeddingEvent[], now: number): WeddingEvent | null {
  return sortEvents(events).find((e) => {
    const t = eventTime(e.date);
    return t !== null && t > now;
  }) ?? null;
}

// Local "YYYY-MM-DD" → epoch ms at local midnight (null when empty/invalid).
export function dayTime(day: string): number | null {
  return /^\d{4}-\d{2}-\d{2}$/.test(day) ? eventTime(`${day}T00:00`) : null;
}

// The date the plan counts toward: the first dated event if there is one,
// otherwise the target's likely day, otherwise the start of the target window.
export function weddingDate(events: WeddingEvent[], target: Target | null): number | null {
  const firstEvent = sortEvents(events).map((e) => eventTime(e.date)).find((t) => t !== null);
  if (firstEvent != null) return firstEvent;
  if (!target) return null;
  return dayTime(target.likely) ?? dayTime(target.from);
}

// Which checklist phase "now" falls in, given the wedding date.
export function currentPhase(now: number, wedding: number): Phase {
  const days = (wedding - now) / 86_400_000;
  if (days > 150) return '6-12m';
  if (days > 60) return '3-5m';
  if (days > 7) return '1-2m';
  if (days > 1) return '1w';
  return 'day';
}

// Parse untrusted decrypted JSON back into a payload; anything malformed is dropped.
export function parsePlanData(json: string): PlanData | null {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return null;
  }
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (!SIDES.includes(r.side as Side) || typeof r.order !== 'number') return null;
  // Fields added later (task notes, event menu) default when an older doc lacks them.
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
  const str = (v: unknown) => (typeof v === 'string' ? v : '');
  const base = { side: r.side as Side, order: r.order };
  switch (r.kind) {
    case 'task':
      if (!PHASES.some((p) => p.key === r.phase)) return null;
      return { ...base, kind: 'task', phase: r.phase as Phase, title: str(r.title), done: r.done === true, notes: str(r.notes) };
    case 'expense':
      return { ...base, kind: 'expense', title: str(r.title), estimate: num(r.estimate), paid: num(r.paid) };
    case 'guest':
      return {
        ...base, kind: 'guest', name: str(r.name), heads: Math.max(1, num(r.heads)),
        rsvp: r.rsvp === 'yes' || r.rsvp === 'no' ? r.rsvp : 'pending',
      };
    case 'event':
      return {
        ...base, kind: 'event', title: str(r.title), date: str(r.date), venue: str(r.venue),
        menu: Array.isArray(r.menu) ? r.menu.filter((d): d is string => typeof d === 'string' && d.trim() !== '') : [],
      };
    case 'target':
      return { ...base, kind: 'target', from: str(r.from), to: str(r.to), likely: str(r.likely), note: str(r.note) };
    case 'dates':
      return { ...base, kind: 'dates', picks: Array.isArray(r.picks) ? r.picks.filter((x): x is string => typeof x === 'string') : [] };
    default:
      return null;
  }
}

export function formatRupees(n: number): string {
  return `Rs ${Math.round(n).toLocaleString('en-PK')}`;
}

// Short form for totals, the way amounts are said: "Rs 12 lakh", "Rs 1.25 crore".
export function rupeesShort(n: number): string {
  const trim = (x: number) => String(Number(x.toFixed(2)));
  if (n >= 10_000_000) return `Rs ${trim(n / 10_000_000)} crore`;
  if (n >= 100_000) return `Rs ${trim(n / 100_000)} lakh`;
  return formatRupees(n);
}
