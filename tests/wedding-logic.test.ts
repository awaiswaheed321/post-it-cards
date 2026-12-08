import { describe, it, expect } from 'vitest';
import {
  tasksByPhase, progress, rupeesShort, weddingDate, eventSlot, applyPlanDates, eventTasks, currentPhase, budgetTotals, guestTotals, sortEvents, nextEvent, parsePlanData, ofKind,
  type Task, type Target, type Expense, type Guest, type WeddingEvent, type PlanItem,
} from '../lib/wedding-logic';
import { seedItems } from '../lib/wedding-seed';

const task = (id: string, over: Partial<Task> = {}): Task => ({
  id, kind: 'task', side: 'together', phase: '6-12m', title: id, done: false, notes: '', eventId: '', order: 0, ...over,
});
const event = (id: string, date: string, order = 0): WeddingEvent => ({
  id, kind: 'event', side: 'together', title: id, date, venue: '', menu: [], dateFromPlan: true, order,
});

describe('tasksByPhase', () => {
  it('groups one side’s tasks into every phase, in order', () => {
    const tasks = [
      task('b', { order: 2 }), task('a', { order: 1 }),
      task('x', { side: 'bride' }), task('d', { phase: 'day' }),
    ];
    const groups = tasksByPhase(tasks, 'together');
    expect(groups.map((g) => g.phase)).toEqual(['6-12m', '3-5m', '1-2m', '1w', 'day']);
    expect(groups[0].tasks.map((t) => t.id)).toEqual(['a', 'b']);
    expect(groups[4].tasks.map((t) => t.id)).toEqual(['d']);
  });
});

describe('progress', () => {
  it('counts done tasks for one side only', () => {
    const tasks = [task('1', { done: true }), task('2'), task('3', { side: 'groom', done: true })];
    expect(progress(tasks, 'together')).toEqual({ done: 1, total: 2 });
    expect(progress(tasks, 'bride')).toEqual({ done: 0, total: 0 });
  });
});

describe('budgetTotals', () => {
  it('sums estimate and paid per side', () => {
    const e = (side: Expense['side'], estimate: number, paid: number): Expense =>
      ({ id: `${side}${estimate}`, kind: 'expense', side, title: '', estimate, paid, order: 0 });
    expect(budgetTotals([e('bride', 100, 40), e('bride', 50, 50), e('groom', 999, 0)], 'bride'))
      .toEqual({ estimate: 150, paid: 90 });
  });
});

describe('guestTotals', () => {
  it('sums heads, confirmed and declined per side', () => {
    const g = (heads: number, rsvp: Guest['rsvp']): Guest =>
      ({ id: `${heads}${rsvp}`, kind: 'guest', side: 'groom', name: '', heads, rsvp, order: 0 });
    expect(guestTotals([g(4, 'yes'), g(2, 'no'), g(3, 'pending')], 'groom'))
      .toEqual({ heads: 9, confirmed: 4, declined: 2 });
  });
});

describe('events', () => {
  const events = [event('undated', '', 0), event('late', '2027-03-10T19:00'), event('early', '2027-03-01T19:00')];
  it('sorts dated events first, by date', () => {
    expect(sortEvents(events).map((e) => e.id)).toEqual(['early', 'late', 'undated']);
  });
  it('picks the soonest event still ahead', () => {
    expect(nextEvent(events, new Date('2027-03-05T00:00').getTime())?.id).toBe('late');
    expect(nextEvent(events, new Date('2027-04-01T00:00').getTime())).toBeNull();
  });
});

describe('weddingDate + currentPhase', () => {
  const target: Target = {
    id: 't', kind: 'target', side: 'together', order: 0,
    from: '2027-03-13', to: '2027-03-31', likely: '2027-03-20', note: '',
  };
  it('prefers the first dated event, then the likely day, then the window start', () => {
    expect(weddingDate([event('n', '2027-03-14T18:00')], target)).toBe(new Date('2027-03-14T18:00').getTime());
    expect(weddingDate([event('u', '')], target)).toBe(new Date('2027-03-20T00:00').getTime());
    expect(weddingDate([], { ...target, likely: '' })).toBe(new Date('2027-03-13T00:00').getTime());
    expect(weddingDate([], null)).toBeNull();
  });
  it('maps time-to-go onto the checklist phases', () => {
    const w = new Date('2027-03-13T00:00').getTime();
    const daysBefore = (d: number) => w - d * 86_400_000;
    expect(currentPhase(daysBefore(300), w)).toBe('6-12m');
    expect(currentPhase(daysBefore(98), w)).toBe('3-5m');
    expect(currentPhase(daysBefore(45), w)).toBe('1-2m');
    expect(currentPhase(daysBefore(5), w)).toBe('1w');
    expect(currentPhase(daysBefore(0), w)).toBe('day');
  });
});

describe('parsePlanData', () => {
  it('round-trips a valid task', () => {
    const t = { kind: 'task', side: 'bride', phase: '1w', title: 'pack', done: true, notes: 'ask Ammi', eventId: 'e9', order: 3 };
    expect(parsePlanData(JSON.stringify(t))).toEqual(t);
  });
  it('gives docs saved before notes/menu existed empty defaults', () => {
    expect(parsePlanData(JSON.stringify({ kind: 'task', side: 'groom', phase: 'day', title: 'rings', done: false, order: 1 })))
      .toMatchObject({ notes: '' });
    expect(parsePlanData(JSON.stringify({ kind: 'event', side: 'groom', title: 'Walima', date: '', venue: '', order: 5 })))
      .toMatchObject({ menu: [] });
  });
  it('keeps an event menu, dropping blanks and non-strings', () => {
    const e = parsePlanData(JSON.stringify({ kind: 'event', side: 'bride', title: 'Baraat', date: '', venue: '', order: 0, menu: ['Mutton korma', '', 3, 'Kheer'] }));
    expect(e).toMatchObject({ menu: ['Mutton korma', 'Kheer'] });
  });
  it('keeps a date plan’s picks, dropping non-strings', () => {
    expect(parsePlanData(JSON.stringify({ kind: 'dates', side: 'together', order: 0, picks: ['honeymoon', 7, 'dawatein'] })))
      .toEqual({ kind: 'dates', side: 'together', order: 0, picks: ['honeymoon', 'dawatein'] });
    expect(parsePlanData(JSON.stringify({ kind: 'dates', side: 'together', order: 0 }))).toMatchObject({ picks: [] });
  });
  it('rejects garbage, unknown kinds, sides and phases', () => {
    expect(parsePlanData('not json')).toBeNull();
    expect(parsePlanData(JSON.stringify({ kind: 'nope', side: 'bride', order: 0 }))).toBeNull();
    expect(parsePlanData(JSON.stringify({ kind: 'task', side: 'aunty', phase: '1w', order: 0 }))).toBeNull();
    expect(parsePlanData(JSON.stringify({ kind: 'task', side: 'bride', phase: 'never', order: 0 }))).toBeNull();
  });
  it('coerces bad numbers and rsvp to safe defaults', () => {
    expect(parsePlanData(JSON.stringify({ kind: 'guest', side: 'groom', order: 0, name: 'Khala', heads: 'x', rsvp: '?' })))
      .toEqual({ kind: 'guest', side: 'groom', order: 0, name: 'Khala', heads: 1, rsvp: 'pending' });
  });
});

describe('seedItems', () => {
  it('seeds tasks for all three sides and the six events, all valid', () => {
    const items = seedItems().map((d, i) => ({ ...d, id: String(i) })) as PlanItem[];
    for (const d of seedItems()) expect(parsePlanData(JSON.stringify(d))).toEqual(d);
    const tasks = ofKind(items, 'task');
    for (const side of ['bride', 'together', 'groom'] as const) expect(progress(tasks, side).total).toBeGreaterThan(0);
    expect(ofKind(items, 'event').map((e) => e.title)).toEqual(['Dholki', 'Mayun', 'Mehndi', 'Nikkah', 'Baraat', 'Walima']);
    expect(ofKind(items, 'target')).toHaveLength(1);
  });
});

describe('rupeesShort', () => {
  it('says totals in lakh and crore', () => {
    expect(rupeesShort(1_200_000)).toBe('Rs 12 lakh');
    expect(rupeesShort(12_500_000)).toBe('Rs 1.25 crore');
    expect(rupeesShort(350_000)).toBe('Rs 3.5 lakh');
    expect(rupeesShort(45_000)).toBe('Rs 45,000');
  });
});

describe('events and the date plan', () => {
  const days = { mayun: '2027-03-18', mehndi: '2027-03-19', nikkah: '2027-03-20', baraat: '2027-03-20', walima: '2027-03-21' };
  it('recognises planned events by title, in common spellings', () => {
    expect(['Mayun', 'Maiyun', 'Mayoon', 'Mehndi', 'Mehendi night', 'Nikkah', 'Nikah', 'Baraat', 'Barat', 'Walima', 'Valima', 'Dholki'].map(eventSlot))
      .toEqual(['mayun', 'mayun', 'mayun', 'mehndi', 'mehndi', 'nikkah', 'nikkah', 'baraat', 'baraat', 'walima', 'walima', null]);
  });
  it('gives linked events their planned day, keeping their own time', () => {
    const shown = applyPlanDates([event('Mehndi', ''), event('Baraat', '2027-03-13T20:30'), event('Dholki', '2027-03-01T18:00')], days);
    expect(shown.map((e) => [e.date, e.planned])).toEqual([
      ['2027-03-19T19:00', true], ['2027-03-20T20:30', true], ['2027-03-01T18:00', false],
    ]);
  });
  it('leaves an event alone when its day is set by hand, or there is no plan', () => {
    expect(applyPlanDates([{ ...event('Walima', '2027-04-02T19:00'), dateFromPlan: false }], days)[0])
      .toMatchObject({ date: '2027-04-02T19:00', planned: false });
    expect(applyPlanDates([event('Walima', '')], {})[0]).toMatchObject({ date: '', planned: false });
  });
  it('counts toward the Baraat before any earlier event', () => {
    const shown = applyPlanDates([event('Mayun', ''), event('Baraat', '')], days);
    expect(weddingDate(shown, null)).toBe(new Date('2027-03-20T19:00').getTime());
  });
  it('lists an event’s tasks by phase', () => {
    const ts = [task('late', { eventId: 'e1', phase: '1w' }), task('early', { eventId: 'e1', phase: '6-12m' }), task('other', { eventId: 'e2' }), task('general')];
    expect(eventTasks(ts, 'e1').map((t) => t.id)).toEqual(['early', 'late']);
  });
  it('defaults older docs: no event on tasks, plan dates on events', () => {
    expect(parsePlanData(JSON.stringify({ kind: 'task', side: 'groom', phase: 'day', title: 'rings', done: false, order: 1 }))).toMatchObject({ eventId: '' });
    expect(parsePlanData(JSON.stringify({ kind: 'event', side: 'groom', title: 'Walima', date: '', venue: '', order: 5 }))).toMatchObject({ dateFromPlan: true });
    expect(parsePlanData(JSON.stringify({ kind: 'event', side: 'groom', title: 'Walima', date: '', venue: '', order: 5, dateFromPlan: false }))).toMatchObject({ dateFromPlan: false });
  });
});
