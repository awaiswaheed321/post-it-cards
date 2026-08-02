import { describe, it, expect } from 'vitest';
import {
  flightView, splitDuration, localLabel, formatInstant, msOf,
  US_TZ, PK_TZ, OUTBOUND, RETURN, type Leg,
} from '../lib/flight';

// Simple round-number test legs to fast-forward through every phase.
const OUT: Leg = {
  takeoff: { iso: '2030-01-10T00:00:00Z', code: 'AAA', tz: 'UTC' },
  landing: { iso: '2030-01-11T00:00:00Z', code: 'BBB', tz: 'UTC' },
};
const RET: Leg = {
  takeoff: { iso: '2030-01-20T00:00:00Z', code: 'BBB', tz: 'UTC' },
  landing: { iso: '2030-01-21T00:00:00Z', code: 'AAA', tz: 'UTC' },
};
const at = (iso: string) => msOf(iso);

describe('flightView — phase transitions', () => {
  it('well before outbound takeoff → counts to takeoff', () => {
    const v = flightView(at('2030-01-01T00:00:00Z'), OUT, RET);
    expect(v?.sub).toBe('takes off in');
    expect(v?.leg).toBe(OUT);
    expect(v?.target).toBe(at('2030-01-10T00:00:00Z'));
  });
  it('during outbound flight → counts to landing', () => {
    const v = flightView(at('2030-01-10T12:00:00Z'), OUT, RET);
    expect(v?.sub).toBe('lands in');
    expect(v?.leg).toBe(OUT);
    expect(v?.target).toBe(at('2030-01-11T00:00:00Z'));
  });
  it('after outbound landing, before return → counts to return takeoff', () => {
    const v = flightView(at('2030-01-15T00:00:00Z'), OUT, RET);
    expect(v?.sub).toBe('flies out in');
    expect(v?.leg).toBe(RET);
    expect(v?.target).toBe(at('2030-01-20T00:00:00Z'));
  });
  it('during return flight → counts to return landing', () => {
    const v = flightView(at('2030-01-20T12:00:00Z'), OUT, RET);
    expect(v?.sub).toBe('lands in');
    expect(v?.leg).toBe(RET);
    expect(v?.target).toBe(at('2030-01-21T00:00:00Z'));
  });
  it('after return landing → gone (null)', () => {
    expect(flightView(at('2030-02-01T00:00:00Z'), OUT, RET)).toBeNull();
  });
});

describe('flightView — exact boundaries', () => {
  it('at outbound takeoff instant → now flying', () => {
    expect(flightView(at('2030-01-10T00:00:00Z'), OUT, RET)?.sub).toBe('lands in');
  });
  it('at outbound landing instant → heading home', () => {
    expect(flightView(at('2030-01-11T00:00:00Z'), OUT, RET)?.sub).toBe('flies out in');
  });
  it('at return takeoff instant → flying home', () => {
    const v = flightView(at('2030-01-20T00:00:00Z'), OUT, RET);
    expect(v?.leg).toBe(RET);
    expect(v?.sub).toBe('lands in');
  });
  it('at return landing instant → gone', () => {
    expect(flightView(at('2030-01-21T00:00:00Z'), OUT, RET)).toBeNull();
  });
});

describe('splitDuration', () => {
  it('splits ms into d/h/m/s', () => {
    const total = ((2 * 24 + 3) * 3600 + 4 * 60 + 5) * 1000;
    expect(splitDuration(total)).toEqual({ days: 2, hours: 3, minutes: 4, seconds: 5 });
  });
  it('clamps negatives to zero', () => {
    expect(splitDuration(-9999)).toEqual({ days: 0, hours: 0, minutes: 0, seconds: 0 });
  });
});

describe('real itinerary converts to the right local times', () => {
  it('outbound: DFW Fri Sep 4 11:45 PM → LHE Sun Sep 6 9:45 AM', () => {
    const t = localLabel(OUTBOUND.takeoff);
    expect(t).toContain('Fri'); expect(t).toContain('Sep 4');
    expect(t).toContain('11:45'); expect(t).toContain('PM');
    const l = localLabel(OUTBOUND.landing);
    expect(l).toContain('Sun'); expect(l).toContain('Sep 6');
    expect(l).toContain('9:45'); expect(l).toContain('AM');
  });
  it('return: LHE Sat Sep 26 3:10 AM → DFW Sat Sep 26 3:40 PM', () => {
    const t = localLabel(RETURN.takeoff);
    expect(t).toContain('Sat'); expect(t).toContain('Sep 26');
    expect(t).toContain('3:10'); expect(t).toContain('AM');
    const l = localLabel(RETURN.landing);
    expect(l).toContain('Sat'); expect(l).toContain('Sep 26');
    expect(l).toContain('3:40'); expect(l).toContain('PM');
  });

});

describe('every flight point shows both US and PK time', () => {
  const cases = [
    { name: 'outbound takeoff (DFW)', iso: OUTBOUND.takeoff.iso, us: ['Fri', 'Sep 4', '11:45', 'PM'], pk: ['Sat', 'Sep 5', '9:45', 'AM'] },
    { name: 'outbound landing (LHE)', iso: OUTBOUND.landing.iso, us: ['Sat', 'Sep 5', '11:45', 'PM'], pk: ['Sun', 'Sep 6', '9:45', 'AM'] },
    { name: 'return takeoff (LHE)', iso: RETURN.takeoff.iso, us: ['Fri', 'Sep 25', '5:10', 'PM'], pk: ['Sat', 'Sep 26', '3:10', 'AM'] },
    { name: 'return landing (DFW)', iso: RETURN.landing.iso, us: ['Sat', 'Sep 26', '3:40', 'PM'], pk: ['Sun', 'Sep 27', '1:40', 'AM'] },
  ];
  for (const c of cases) {
    it(c.name, () => {
      const us = formatInstant(c.iso, US_TZ);
      const pk = formatInstant(c.iso, PK_TZ);
      for (const s of c.us) expect(us, `US: ${us}`).toContain(s);
      for (const s of c.pk) expect(pk, `PK: ${pk}`).toContain(s);
    });
  }
});
