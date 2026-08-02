// Flight countdown logic — pure and testable (no React, no Date.now()).

export type Point = { iso: string; code: string; tz: string };
export type Leg = { takeoff: Point; landing: Point };

// Instants stored in UTC. Dallas = CDT (UTC-5), Lahore = PKT (UTC+5) in September.
export const OUTBOUND: Leg = {
  // Sep 4, 2026 · 11:45 PM Dallas → Sep 6, 2026 · 9:45 AM Lahore
  takeoff: { iso: '2026-09-05T04:45:00Z', code: 'DFW', tz: 'America/Chicago' },
  landing: { iso: '2026-09-06T04:45:00Z', code: 'LHE', tz: 'Asia/Karachi' },
};
export const RETURN: Leg = {
  // Sep 26, 2026 · 3:10 AM Lahore → Sep 26, 2026 · 3:40 PM Dallas
  takeoff: { iso: '2026-09-25T22:10:00Z', code: 'LHE', tz: 'Asia/Karachi' },
  landing: { iso: '2026-09-26T20:40:00Z', code: 'DFW', tz: 'America/Chicago' },
};

export const msOf = (iso: string) => new Date(iso).getTime();

export interface FlightView {
  leg: Leg;
  target: number; // instant we're counting down to (ms)
  headline: string;
  sub: string;
}

// Given "now", return what to display — or null once the trip is fully over.
export function flightView(now: number, outbound: Leg = OUTBOUND, ret: Leg = RETURN): FlightView | null {
  const outTakeoff = msOf(outbound.takeoff.iso);
  const outLanding = msOf(outbound.landing.iso);
  const retTakeoff = msOf(ret.takeoff.iso);
  const retLanding = msOf(ret.landing.iso);

  if (now >= retLanding) return null; // home for good → counter disappears
  if (now < outTakeoff) return { leg: outbound, target: outTakeoff, headline: "✈️ Awais's flight", sub: 'takes off in' };
  if (now < outLanding) return { leg: outbound, target: outLanding, headline: '✈️ in the air', sub: 'lands in' };
  if (now < retTakeoff) return { leg: ret, target: retTakeoff, headline: '🏠 heading home', sub: 'flies out in' };
  return { leg: ret, target: retLanding, headline: '✈️ on the way home', sub: 'lands in' };
}

export function splitDuration(msLeft: number) {
  const c = Math.max(0, msLeft);
  return {
    days: Math.floor(c / 86_400_000),
    hours: Math.floor((c % 86_400_000) / 3_600_000),
    minutes: Math.floor((c % 3_600_000) / 60_000),
    seconds: Math.floor((c % 60_000) / 1_000),
  };
}

export const US_TZ = 'America/Chicago'; // Dallas
export const PK_TZ = 'Asia/Karachi'; // Lahore

export function formatInstant(iso: string, tz: string): string {
  return new Date(iso).toLocaleString('en-US', {
    timeZone: tz,
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function localLabel(p: Point): string {
  return formatInstant(p.iso, p.tz);
}
