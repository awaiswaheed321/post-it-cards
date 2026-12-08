// Date planner — which travel/wedding options go together, and the day-by-day
// timeline they produce. Pure logic (no React/Firebase); unit-tested.
//
// Trip shape: fly out of the US after work, ~24h door to door, Pakistan is
// ~10h ahead in early March, so an evening departure lands ~4am two days later.
// Coming back, flights leave Pakistan early morning and land in the US the
// same calendar day: back Sat 27 or Sun 28 Mar, at work Mon 29 Mar.

export type OptionId =
  | 'weekdayTravel' | 'weekendTravel' | 'midweekWedding' | 'weekendWedding' | 'honeymoon' | 'dawatein'
  | 'backSaturday' | 'backSunday';

export interface DateOption {
  id: OptionId;
  label: string;
  hint: string;   // what picking it means, in one line
  rule?: string;  // how it ties to the others
  group: 'travel' | 'wedding' | 'after' | 'home';
}

export const OPTIONS: DateOption[] = [
  { id: 'weekdayTravel', group: 'travel', label: 'Weekday travel', hint: 'Fly Wed 10 Mar after work, land Fri 12 · 12 workdays off', rule: 'Weekend wedding only' },
  { id: 'weekendTravel', group: 'travel', label: 'Weekend travel', hint: 'Fly Fri 12 Mar after work, land Sun 14 · 10 workdays off', rule: 'Either wedding' },
  { id: 'midweekWedding', group: 'wedding', label: 'Midweek wedding', hint: 'Mehndi Tue 16, Baraat Wed 17, Walima Thu 18', rule: 'Needs weekend travel' },
  { id: 'weekendWedding', group: 'wedding', label: 'Weekend wedding', hint: 'Fri–Sun: 12–14 Mar, or 19–21 Mar with weekend travel' },
  { id: 'honeymoon', group: 'after', label: '5-day honeymoon', hint: 'Straight after the Walima', rule: 'Always on' },
  { id: 'dawatein', group: 'after', label: 'Dawatein', hint: 'Family dinners on the days that are left', rule: 'Not with weekend travel + weekend wedding' },
  { id: 'backSaturday', group: 'home', label: 'Back on Saturday', hint: 'Fly early Sat 27 Mar, land in the US the same day · Sunday to rest', rule: 'Or Sunday' },
  { id: 'backSunday', group: 'home', label: 'Back on Sunday', hint: 'Fly early Sun 28 Mar, land the same day · work next morning', rule: 'Or Saturday' },
];

export const LABEL = Object.fromEntries(OPTIONS.map((o) => [o.id, o.label])) as Record<OptionId, string>;
const IDS = OPTIONS.map((o) => o.id);

// ---- Rules -----------------------------------------------------------------

const LOCKED: OptionId[] = ['honeymoon'];
const EXCLUSIVE: [OptionId, OptionId][] = [
  ['weekdayTravel', 'weekendTravel'],
  ['midweekWedding', 'weekendWedding'],
  ['backSaturday', 'backSunday'],
];
const REQUIRES: [OptionId, OptionId][] = [ // [needs, needed]
  ['weekdayTravel', 'weekendWedding'],
  ['midweekWedding', 'weekendTravel'], // weekday travel only fits a weekend wedding
];
const NOT_ALL: OptionId[] = ['weekendTravel', 'weekendWedding', 'dawatein'];

export type Picks = ReadonlySet<OptionId>;

// Every rule a set of picks breaks (empty = a valid plan).
export function violations(p: Picks): string[] {
  const out: string[] = [];
  for (const l of LOCKED) if (!p.has(l)) out.push(`${LABEL[l]} must stay on`);
  for (const [a, b] of EXCLUSIVE) if (p.has(a) && p.has(b)) out.push(`${LABEL[a]} and ${LABEL[b]} can't go together`);
  for (const [a, b] of REQUIRES) if (p.has(a) && !p.has(b)) out.push(`${LABEL[a]} needs ${LABEL[b]}`);
  if (NOT_ALL.every((id) => p.has(id))) out.push(`${NOT_ALL.map((i) => LABEL[i]).join(' + ')} don't fit together`);
  return out;
}

export interface Resolution {
  picks: Set<OptionId>;
  turnedOn: OptionId[];   // switched on by the rules, not by the click
  turnedOff: OptionId[];  // switched off by the rules
  note: string;           // one line saying what happened
  failed: boolean;        // rules couldn't settle: the previous picks were kept
}

export const MAX_PASSES = 12;

// Apply one rule pass. `pinned` is the option the person just clicked, held at
// its new state; the rules move everything else around it.
type Step = (p: Set<OptionId>, before: Picks, pinned: OptionId) => boolean;
function pass(p: Set<OptionId>, before: Picks, pinned: OptionId): boolean {
  let changed = false;
  const on = (id: OptionId) => { if (!p.has(id)) { p.add(id); changed = true; } };
  const off = (id: OptionId) => { if (id !== pinned && p.has(id)) { p.delete(id); changed = true; } };

  for (const l of LOCKED) on(l);
  for (const [a, b] of EXCLUSIVE) {
    if (!(p.has(a) && p.has(b))) continue;
    // Keep the one just clicked; otherwise keep the newcomer (it was pulled
    // in by the click), and drop the one that was there before.
    if (a === pinned) off(b);
    else if (b === pinned) off(a);
    else off(before.has(a) ? a : b);
  }
  for (const [a, b] of REQUIRES) {
    if (!p.has(a) || p.has(b)) continue;
    // The needed one was just switched off (by hand or by the rules): drop
    // what needs it. Otherwise bring the needed one in.
    if (b === pinned || before.has(b)) off(a);
    else on(b);
  }
  if (NOT_ALL.every((id) => p.has(id))) {
    off(pinned === 'dawatein' ? 'weekendWedding' : 'dawatein');
  }
  return changed;
}

// Toggle one option and let the rules settle. Never loops forever: it stops
// after MAX_PASSES, and anything that doesn't settle to a valid plan (or
// throws) keeps the picks you had.
// `step` is the rule pass; tests swap it to prove the guards hold.
export function toggle(current: Picks, id: OptionId, step: Step = pass): Resolution {
  const keep = (note: string, failed = false): Resolution =>
    ({ picks: new Set(current), turnedOn: [], turnedOff: [], note, failed });
  try {
    if (LOCKED.includes(id) && current.has(id)) return keep(`${LABEL[id]} is always part of the plan`);
    const p = new Set(current);
    const wantOn = !p.has(id);
    if (wantOn) p.add(id); else p.delete(id);

    let settled = false;
    for (let i = 0; i < MAX_PASSES; i++) {
      if (!step(p, current, id)) { settled = true; break; }
    }
    if (!settled || violations(p).length) {
      return keep(`Those choices don't fit together, so nothing changed`, true);
    }
    const turnedOn = IDS.filter((o) => o !== id && p.has(o) && !current.has(o));
    const turnedOff = IDS.filter((o) => o !== id && !p.has(o) && current.has(o));
    const bits = [
      turnedOn.length ? `also picked ${turnedOn.map((o) => LABEL[o]).join(', ')}` : '',
      turnedOff.length ? `cleared ${turnedOff.map((o) => LABEL[o]).join(', ')}` : '',
    ].filter(Boolean);
    const note = `${wantOn ? 'Picked' : 'Cleared'} ${LABEL[id]}${bits.length ? `: ${bits.join('; ')}` : ''}`;
    return { picks: p, turnedOn, turnedOff, note, failed: false };
  } catch (err) {
    console.error('date rules failed', err);
    return keep(`Something went wrong, so nothing changed`, true);
  }
}

// Saved picks from the database are untrusted: keep known ids, then make sure
// the set obeys the rules (an invalid save falls back to just the honeymoon).
export function normalize(raw: unknown): Set<OptionId> {
  const p = new Set<OptionId>(Array.isArray(raw) ? raw.filter((x): x is OptionId => IDS.includes(x as OptionId)) : []);
  for (const l of LOCKED) p.add(l);
  return violations(p).length ? new Set(LOCKED) : p;
}

import type { PlanSlot } from './wedding-logic';

// The day ('YYYY-MM-DD') each planned event falls on: Nikkah with the Baraat,
// Mayun the evening before the Mehndi. Empty until a wedding is placed.
export function planDays(t: Timeline): Partial<Record<PlanSlot, string>> {
  const find = (k: DayKind) => t.days.find((d) => d.kind === k)?.day;
  const iso = (d: number) => `${YEAR}-${String(MONTH + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const mehndi = find('mehndi');
  const baraat = find('baraat');
  const walima = find('walima');
  if (mehndi === undefined || baraat === undefined || walima === undefined) return {};
  return { mayun: iso(mehndi - 1), mehndi: iso(mehndi), nikkah: iso(baraat), baraat: iso(baraat), walima: iso(walima) };
}

// ---- Timeline --------------------------------------------------------------

export const YEAR = 2027;
export const MONTH = 2; // March, 0-based
export const FIRST_DAY = 10;
export const LAST_DAY = 28;
export const EID_DAY = 10; // expected, moon permitting

export type DayKind = 'rest' | 'work' | 'flyOut' | 'air' | 'prep' | 'mehndi' | 'baraat' | 'walima' | 'honeymoon' | 'dawat' | 'family' | 'flyHome' | 'open';

export interface Day { day: number; kind: DayKind; title: string; detail: string }
export interface Segment { from: number; to: number; kind: DayKind; title: string; detail: string }

export interface Timeline {
  days: Day[];             // FIRST_DAY..LAST_DAY
  segments: Segment[];
  leave: number | null;    // workdays off
  flyOut: number | null;
  land: number | null;
  flyHome: number | null;  // the day you leave Pakistan (and land in the US)
  dawatDays: number;
  missing: string[];       // what still needs picking
}

export const date = (d: number) => new Date(YEAR, MONTH, d);
export const weekday = (d: number) => date(d).getDay(); // 0 Sun … 6 Sat
const isWorkday = (d: number) => weekday(d) >= 1 && weekday(d) <= 5;
export const dayName = (d: number, style: 'short' | 'long' = 'short') =>
  date(d).toLocaleDateString('en-GB', { weekday: style });

const TRAVEL = {
  weekdayTravel: { out: 10, land: 12 },
  weekendTravel: { out: 12, land: 14 },
} as const;
const WEDDING = {
  // [travel][wedding] → Mehndi day (Baraat and Walima follow)
  weekdayTravel: { weekendWedding: 12 },
  weekendTravel: { weekendWedding: 19, midweekWedding: 16 },
} as const;
const HONEYMOON_DAYS = 5;
const RETURN_TO_WORK = 29;

export function buildTimeline(p: Picks): Timeline {
  const travel = p.has('weekdayTravel') ? 'weekdayTravel' : p.has('weekendTravel') ? 'weekendTravel' : null;
  const wedding = p.has('weekendWedding') ? 'weekendWedding' : p.has('midweekWedding') ? 'midweekWedding' : null;
  const missing: string[] = [];
  const days: Day[] = [];
  for (let d = FIRST_DAY; d <= LAST_DAY; d++) days.push({ day: d, kind: 'open', title: 'Not planned yet', detail: '' });
  const set = (d: number, kind: DayKind, title: string, detail = '') => {
    const x = days[d - FIRST_DAY];
    if (x) Object.assign(x, { kind, title, detail });
  };

  const flyHome = p.has('backSaturday') ? 27 : p.has('backSunday') ? 28 : null;
  if (!travel) {
    missing.push('how you travel');
    if (!wedding) missing.push('the wedding');
    if (flyHome === null) missing.push('when you fly back');
    return { days, segments: merge(days), leave: null, flyOut: null, land: null, flyHome, dawatDays: 0, missing };
  }
  // Last full day in Pakistan; until a return day is picked, plan up to the 27th.
  const lastHere = (flyHome ?? LAST_DAY) - 1;

  const { out, land } = TRAVEL[travel];
  for (let d = FIRST_DAY; d < out; d++) set(d, 'work', 'At work in the US');
  set(out, 'flyOut', 'Fly out after work', '~24h door to door');
  for (let d = out + 1; d < land; d++) set(d, 'air', 'In the air', 'Pakistan is ~10h ahead');
  set(land, 'prep', 'Land around 4am', 'Rest and wedding prep');
  const atWork = `back at work ${dayName(RETURN_TO_WORK, 'long')} ${RETURN_TO_WORK} Mar`;
  if (flyHome !== null) {
    set(flyHome, 'flyHome', 'Fly home', `Early flight, land in the US the same day; ${atWork}`);
    for (let d = flyHome + 1; d <= LAST_DAY; d++) set(d, 'rest', 'Home in the US', 'A day to rest before work');
  }

  const table = WEDDING[travel] as Partial<Record<'weekendWedding' | 'midweekWedding', number>>;
  const mehndi = wedding ? table[wedding] : undefined;
  let freeFrom = land + 1;
  if (mehndi === undefined) {
    missing.push(wedding ? `a wedding that fits ${LABEL[travel].toLowerCase()}` : 'the wedding');
  } else {
    for (let d = land + 1; d < mehndi; d++) set(d, 'prep', 'Wedding prep', 'Fittings, final bookings, family');
    const landed = mehndi === land;
    set(mehndi, 'mehndi', 'Mehndi', landed ? 'Land around 4am, Mehndi that evening' : '');
    set(mehndi + 1, 'baraat', 'Baraat', 'Nikah and rukhsati');
    set(mehndi + 2, 'walima', 'Walima');
    const hmEnd = Math.min(mehndi + 2 + HONEYMOON_DAYS, lastHere);
    for (let d = mehndi + 3; d <= hmEnd; d++) set(d, 'honeymoon', 'Honeymoon', `${HONEYMOON_DAYS} days, just the two of you`);
    freeFrom = hmEnd + 1;
  }
  if (mehndi !== undefined) {
    for (let d = freeFrom; d <= lastHere; d++) {
      if (p.has('dawatein')) set(d, 'dawat', 'Dawatein', 'Dinners with both families');
      else set(d, 'family', 'Family time', d === lastHere ? 'Pack and goodbyes' : 'Free days');
    }
  }
  if (flyHome === null) missing.push('when you fly back');

  let leave = 0;
  for (let d = out + 1; d < RETURN_TO_WORK; d++) if (isWorkday(d)) leave++;
  const dawatDays = days.filter((d) => d.kind === 'dawat').length;
  return { days, segments: merge(days), leave, flyOut: out, land, flyHome, dawatDays, missing };
}

// Consecutive days with the same plan become one stretch.
function merge(days: Day[]): Segment[] {
  const out: Segment[] = [];
  for (const d of days) {
    const last = out[out.length - 1];
    if (last && last.kind === d.kind && last.title === d.title && last.detail === d.detail && last.to === d.day - 1) last.to = d.day;
    else out.push({ from: d.day, to: d.day, kind: d.kind, title: d.title, detail: d.detail });
  }
  return out;
}
