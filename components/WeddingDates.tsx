'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  OPTIONS, EID_DAY, buildTimeline, dayName, toggle,
  type DayKind, type OptionId, type Resolution,
} from '@/lib/date-plan';
import { Board, Icon, Phool } from './WeddingArt';

const MUTED = '#5A6275';

// Each kind of day gets its own paint; text colour is picked to read on it.
const PAINT: Record<DayKind, { bg: string; ink: string; short: string; border?: string }> = {
  work: { bg: '#E2E4E8', ink: '#14213D', short: 'Work' },
  rest: { bg: '#E2E4E8', ink: '#14213D', short: 'Home' },
  flyOut: { bg: '#0B6FB8', ink: '#FFFFFF', short: 'Fly' },
  air: { bg: '#CFE3F3', ink: '#14213D', short: 'In air' },
  prep: { bg: '#FCE7A6', ink: '#14213D', short: 'Prep' },
  mehndi: { bg: '#1FA34A', ink: '#FFFFFF', short: 'Mehndi' },
  baraat: { bg: '#D7263D', ink: '#FFFFFF', short: 'Baraat' },
  walima: { bg: '#6B3FA0', ink: '#FFFFFF', short: 'Walima' },
  honeymoon: { bg: '#F6B800', ink: '#14213D', short: 'Honey­moon' },
  dawat: { bg: '#F28C28', ink: '#14213D', short: 'Dawat' },
  family: { bg: '#FFFFFF', ink: '#14213D', short: 'Free', border: '#14213D' },
  flyHome: { bg: '#0B6FB8', ink: '#FFFFFF', short: 'Fly' },
  open: { bg: '#F3F4F1', ink: '#5A6275', short: '', border: '#C9CDD6' },
};

const GROUPS: { key: 'travel' | 'wedding' | 'after' | 'home'; label: string }[] = [
  { key: 'travel', label: 'Getting there' },
  { key: 'wedding', label: 'The wedding' },
  { key: 'after', label: 'After the wedding' },
  { key: 'home', label: 'Coming back' },
];

const key = (p: ReadonlySet<OptionId>) => [...p].sort().join(',');

export function Dates({ picks, onSave }: { picks: Set<OptionId>; onSave: (next: Set<OptionId>) => void }) {
  // Local copy so a click shows at once; a change from the other phone replaces it.
  const [local, setLocal] = useState(picks);
  const savedKey = key(picks);
  useEffect(() => { setLocal(picks); }, [savedKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const [last, setLast] = useState<Resolution | null>(null);
  const [flash, setFlash] = useState<{ ids: OptionId[]; n: number }>({ ids: [], n: 0 });
  const busy = useRef(false); // one click settles before the next is taken

  const click = (id: OptionId) => {
    if (busy.current) return;
    busy.current = true;
    try {
      const r = toggle(local, id);
      setLast(r);
      if (!r.failed && key(r.picks) !== key(local)) {
        setLocal(r.picks);
        onSave(r.picks);
      }
      setFlash((f) => ({ ids: [...r.turnedOn, ...r.turnedOff], n: f.n + 1 }));
    } finally {
      busy.current = false;
    }
  };

  const plan = useMemo(() => buildTimeline(local), [local]);

  return (
    <div className="space-y-5">
      <Board color="#D7263D">
        <h2 className="text-balance font-sign text-[1.75rem] leading-tight">Pick our dates</h2>
        <p className="mt-0.5 text-sm" style={{ color: MUTED }}>Tick what works. Choices that go together update each other.</p>

        {GROUPS.map((g) => (
          <fieldset key={g.key} className="mt-3">
            <legend className="text-sm font-extrabold">{g.label}</legend>
            <ul className="mt-1 divide-y divide-[#DCDFE4] border-y border-[#DCDFE4]">
              {OPTIONS.filter((o) => o.group === g.key).map((o) => {
                const on = local.has(o.id);
                const locked = o.id === 'honeymoon';
                const lit = flash.ids.includes(o.id);
                return (
                  <li key={o.id}>
                    <button
                      // remount on each click so the flash replays
                      key={lit ? `f${flash.n}` : 'still'}
                      type="button"
                      role="checkbox"
                      aria-checked={on}
                      aria-disabled={locked || undefined}
                      onClick={() => click(o.id)}
                      data-option={o.id}
                      className={`flex w-full items-start gap-3 rounded-md py-3 text-left ${lit ? 'tk-flash' : ''}`}
                    >
                      <span
                        className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-[5px] border-[2.5px] transition-colors"
                        style={on ? { backgroundColor: locked ? '#14213D' : '#1FA34A', borderColor: locked ? '#14213D' : '#1FA34A' } : { borderColor: '#14213D', backgroundColor: '#fff' }}
                        aria-hidden
                      >
                        {on && (locked
                          ? <Icon name="lock" className="h-3.5 w-3.5 text-white" />
                          : <svg viewBox="0 0 16 16" className="h-4 w-4"><path d="M3 8.5l3.2 3L13 4.5" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-baseline justify-between gap-x-2">
                          <span className="text-base font-extrabold">{o.label}</span>
                          {o.rule && <span className="text-xs font-bold" style={{ color: MUTED }}>{o.rule}</span>}
                        </span>
                        <span className="block text-sm leading-snug" style={{ color: MUTED }}>{o.hint}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </fieldset>
        ))}

        <p
          aria-live="polite"
          className="my-3 rounded-lg px-3 py-2 text-sm font-bold"
          style={last?.failed ? { backgroundColor: '#FDE7EA', color: '#B81E33' } : { backgroundColor: '#F3F4F1', color: last ? '#14213D' : MUTED }}
        >
          {last ? last.note : 'Tap an option to start.'}
        </p>
      </Board>

      <Ticket plan={plan} />
      <Calendar plan={plan} />
    </div>
  );
}

// The trip as a painted boarding pass: out, land, home, and leave used.
function Ticket({ plan }: { plan: ReturnType<typeof buildTimeline> }) {
  const stop = (label: string, d: number | null, sub: string) => (
    <div className="min-w-0">
      <span className="block text-xs font-bold text-white/80">{label}</span>
      <span className="block font-sign text-2xl leading-tight">{d === null ? '—' : `${dayName(d)} ${d}`}</span>
      <span className="block text-xs text-white/80">{sub}</span>
    </div>
  );
  return (
    <section aria-label="Trip summary" className="relative overflow-hidden rounded-xl border-[3px] border-haldi bg-ink text-white shadow-[inset_0_0_0_3px_#14213D,inset_0_0_0_5px_rgba(246,184,0,0.45)]">
      <div className="tk-stripes h-1.5" aria-hidden />
      <div className="grid grid-cols-[1fr_auto] items-center gap-3 px-4 pb-3 pt-2">
        <div>
          <p className="text-sm font-bold text-haldi">USA → Pakistan → USA · March 2027</p>
          <div className="mt-1 grid grid-cols-3 gap-2">
            {stop('Fly out', plan.flyOut, 'after work')}
            {stop('Land', plan.land, 'around 4am')}
            {stop('Back in US', plan.flyHome, 'work Mon 29')}
          </div>
        </div>
        {/* the tear-off stub */}
        <div className="flex flex-col items-center border-l-2 border-dashed border-white/40 pl-3 text-center">
          <span className="font-sign text-[3rem] leading-[0.9] tabular-nums text-haldi">{plan.leave ?? '?'}</span>
          <span className="text-xs font-bold leading-tight">workdays<br />off</span>
        </div>
      </div>
      <Phool className="absolute -right-2 -top-2 h-7 w-7 opacity-90" petal="#E0306F" centre="#F6B800" />
    </section>
  );
}

// Three painted weeks (Mon 8 – Sun 28 Mar), then the same plan as stretches.
function Calendar({ plan }: { plan: ReturnType<typeof buildTimeline> }) {
  const byDay = new Map(plan.days.map((d) => [d.day, d]));
  const cells = Array.from({ length: 21 }, (_, i) => 8 + i); // Mon 8 … Sun 28
  const heads = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  return (
    <Board color="#1FA34A">
      <h2 className="text-balance font-sign text-[1.75rem] leading-tight">Our March</h2>
      {plan.missing.length > 0 ? (
        <p className="mt-0.5 text-sm font-bold text-truckdeep">Still to pick: {plan.missing.join(' and ')}</p>
      ) : (
        <p className="mt-0.5 text-sm font-bold text-[#15803D]">
          The whole trip is planned{plan.dawatDays ? `, with ${plan.dawatDays} days for dawatein` : ''}
        </p>
      )}

      <div className="mt-3 grid grid-cols-7 gap-1" role="grid" aria-label="March 2027">
        {heads.map((h) => <span key={h} className="pb-0.5 text-center text-[11px] font-bold" style={{ color: MUTED }} role="columnheader">{h}</span>)}
        {cells.map((d) => {
          const day = byDay.get(d);
          if (!day) {
            return <span key={d} className="grid h-14 place-items-start rounded-md p-1 text-xs font-bold text-[#A3A9B6]" role="gridcell">{d}</span>;
          }
          const paint = PAINT[day.kind];
          return (
            <span
              key={d}
              role="gridcell"
              data-day={d}
              data-kind={day.kind}
              title={`${dayName(d)} ${d} Mar: ${day.title}${day.detail ? ` (${day.detail})` : ''}`}
              className="relative flex h-14 flex-col justify-between overflow-hidden rounded-md p-1 transition-colors duration-500"
              style={{ backgroundColor: paint.bg, color: paint.ink, border: paint.border ? `1.5px ${day.kind === 'open' ? 'dashed' : 'solid'} ${paint.border}` : '1.5px solid transparent' }}
            >
              <span className="text-xs font-extrabold leading-none tabular-nums">{d}</span>
              <span className="hyphens-manual break-words text-[10px] font-bold leading-[1.05]">{paint.short}</span>
              {d === EID_DAY && <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-haldi ring-2 ring-ink" aria-label="Eid" />}
            </span>
          );
        })}
      </div>
      <p className="mt-1.5 flex items-center gap-1.5 text-xs" style={{ color: MUTED }}>
        <span className="h-2 w-2 rounded-full bg-haldi ring-2 ring-ink" aria-hidden /> Eid expected around Wed {EID_DAY} Mar, moon permitting
      </p>

      <ol className="mt-4 border-t border-[#DCDFE4] pb-2 pt-3">
        {plan.segments.map((s, i) => {
          const paint = PAINT[s.kind];
          const n = s.to - s.from + 1;
          const last = i === plan.segments.length - 1;
          return (
            <li key={`${s.from}-${s.kind}`} className="grid grid-cols-[4rem_1.25rem_1fr] gap-x-2">
              <span className="pt-0.5 text-right leading-tight">
                <span className={`block whitespace-nowrap font-sign tabular-nums ${s.from === s.to ? 'text-xl' : 'text-lg'}`}>{s.from === s.to ? s.from : `${s.from}–${s.to}`}</span>
                <span className="block whitespace-nowrap text-[11px] font-bold" style={{ color: MUTED }}>{s.from === s.to ? dayName(s.from) : `${dayName(s.from)}–${dayName(s.to)}`}</span>
              </span>
              {/* the road: a painted stop per stretch, joined by a line */}
              <span className="relative flex justify-center" aria-hidden>
                {!last && <span className="absolute bottom-0 top-3 w-[3px] bg-ink/80" />}
                <span className="relative mt-1.5 h-4 w-4 rounded-full border-[3px] border-ink" style={{ backgroundColor: paint.bg }} />
              </span>
              <span className={`min-w-0 ${last ? '' : 'pb-4'}`}>
                <span className="flex items-baseline justify-between gap-2">
                  <span className="text-base font-extrabold">{s.title}</span>
                  {n > 1 && <span className="shrink-0 text-xs font-bold tabular-nums" style={{ color: MUTED }}>{n} days</span>}
                </span>
                {s.detail && <span className="block text-sm leading-snug" style={{ color: MUTED }}>{s.detail}</span>}
              </span>
            </li>
          );
        })}
      </ol>
    </Board>
  );
}

// A one-line trip summary for the Events tab; tapping it opens the Dates tab.
export function TripStrip({ picks, onOpen }: { picks: Set<OptionId>; onOpen: () => void }) {
  const plan = buildTimeline(picks);
  const bit = (label: string, d: number | null) => (
    <span className="min-w-0">
      <span className="block text-[11px] font-bold text-white/75">{label}</span>
      <span className="block whitespace-nowrap text-[15px] font-extrabold">{d === null ? '—' : `${dayName(d)} ${d}`}</span>
    </span>
  );
  return (
    <button onClick={onOpen} aria-label="Trip plan. Open the Dates tab" className="block w-full overflow-hidden rounded-xl border-[3px] border-haldi bg-ink text-left text-white">
      <span className="tk-stripes block h-1" aria-hidden />
      <span className="grid grid-cols-[1fr_1fr_1fr_auto] items-center gap-2 px-3 py-2">
        {bit('Fly out', plan.flyOut)}
        {bit('Land', plan.land)}
        {bit('Back in US', plan.flyHome)}
        <span className="flex items-center gap-1 border-l-2 border-dashed border-white/40 pl-2 text-haldi">
          <span className="font-sign text-2xl leading-none tabular-nums">{plan.leave ?? '?'}</span>
          <span className="text-[11px] font-bold leading-tight text-white">days<br />off</span>
        </span>
      </span>
      {plan.missing.length > 0 && (
        <span className="block bg-truckdeep px-3 py-1 text-xs font-bold">Still to pick on the Dates tab: {plan.missing.join(', ')}</span>
      )}
    </button>
  );
}
