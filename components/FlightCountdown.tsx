'use client';

import { useEffect, useState } from 'react';
import { flightView, splitDuration, localLabel } from '@/lib/flight';

function Unit({ value, label }: { value: number; label: string }) {
  return (
    <div className="flex flex-col items-center">
      <span className="font-display text-2xl font-bold tabular-nums text-cream sm:text-3xl">
        {String(value).padStart(2, '0')}
      </span>
      <span className="font-body text-[10px] font-bold uppercase tracking-wide text-cream/50">
        {label}
      </span>
    </div>
  );
}

// Countdown for Awais's DFW⇄LHE trip. Flows: takeoff → landing (outbound) →
// return takeoff → return landing, then disappears once he's home. Client-only,
// so it renders nothing until mounted (avoids a hydration mismatch).
export function FlightCountdown() {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  if (now === null) return null;

  const view = flightView(now);
  if (!view) return null;

  const { leg, target, headline, sub } = view;
  const { days, hours, minutes, seconds } = splitDuration(target - now);

  return (
    <div className="relative mx-auto w-full max-w-md">
      <div className="absolute -inset-3 rounded-[32px] bg-violet/40 opacity-40 blur-2xl" aria-hidden />
      <div className="relative rounded-3xl border border-cream/10 bg-black/25 px-5 py-4 backdrop-blur-sm">
        <div className="mb-3 flex items-center justify-between font-body text-xs font-bold text-cream/60">
          <span>{headline}</span>
          <span>{sub}</span>
        </div>

        <div className="flex items-center justify-center gap-3 sm:gap-5">
          {days > 0 && <Unit value={days} label="days" />}
          <Unit value={hours} label="hrs" />
          <Unit value={minutes} label="min" />
          <Unit value={seconds} label="sec" />
        </div>

        <div className="mt-3 flex flex-col gap-1 border-t border-cream/10 pt-3 font-body text-[11px] text-cream/55 sm:flex-row sm:items-center sm:justify-between">
          <span>🛫 {leg.takeoff.code} · {localLabel(leg.takeoff)}</span>
          <span>🛬 {leg.landing.code} · {localLabel(leg.landing)}</span>
        </div>
      </div>
    </div>
  );
}
