import { describe, it, expect, vi } from 'vitest';
import {
  OPTIONS, MAX_PASSES, toggle, planDays, violations, normalize, buildTimeline, type OptionId,
} from '../lib/date-plan';

const S = (...ids: OptionId[]) => new Set<OptionId>(['honeymoon', ...ids]);
const sorted = (p: Iterable<OptionId>) => [...p].sort();
const IDS = OPTIONS.map((o) => o.id);

describe('toggle — the rules', () => {
  it('weekday travel brings in the weekend wedding', () => {
    const r = toggle(S(), 'weekdayTravel');
    expect(sorted(r.picks)).toEqual(sorted(S('weekdayTravel', 'weekendWedding')));
    expect(r.turnedOn).toEqual(['weekendWedding']);
  });
  it('weekday and weekend travel clear each other', () => {
    expect(sorted(toggle(S('weekdayTravel', 'weekendWedding'), 'weekendTravel').picks))
      .toEqual(sorted(S('weekendTravel', 'weekendWedding')));
    expect(toggle(S('weekendTravel'), 'weekdayTravel').turnedOff).toEqual(['weekendTravel']);
  });
  it('weekend travel allows either wedding', () => {
    expect(violations(S('weekendTravel', 'midweekWedding'))).toEqual([]);
    expect(violations(S('weekendTravel', 'weekendWedding'))).toEqual([]);
  });
  it('picking the midweek wedding under weekday travel switches to weekend travel', () => {
    const r = toggle(S('weekdayTravel', 'weekendWedding'), 'midweekWedding');
    expect(sorted(r.picks)).toEqual(sorted(S('weekendTravel', 'midweekWedding')));
  });
  it('switching to weekday travel swaps a midweek wedding for a weekend one', () => {
    const r = toggle(S('weekendTravel', 'midweekWedding', 'dawatein'), 'weekdayTravel');
    expect(sorted(r.picks)).toEqual(sorted(S('weekdayTravel', 'weekendWedding', 'dawatein')));
  });
  it('clearing the weekend wedding drops weekday travel, which needs it', () => {
    expect(sorted(toggle(S('weekdayTravel', 'weekendWedding'), 'weekendWedding').picks)).toEqual(sorted(S()));
  });
  it('the honeymoon cannot be cleared', () => {
    const r = toggle(S('weekendTravel'), 'honeymoon');
    expect(r.picks.has('honeymoon')).toBe(true);
    expect(r.failed).toBe(false);
    expect(r.note).toMatch(/always/);
  });
  it('dawatein picked under weekend travel + weekend wedding clears the weekend wedding', () => {
    const r = toggle(S('weekendTravel', 'weekendWedding'), 'dawatein');
    expect(sorted(r.picks)).toEqual(sorted(S('weekendTravel', 'dawatein')));
    expect(r.turnedOff).toEqual(['weekendWedding']);
  });
  it('making weekend travel + weekend wedding clears dawatein', () => {
    expect(sorted(toggle(S('weekendTravel', 'dawatein'), 'weekendWedding').picks)).toEqual(sorted(S('weekendTravel', 'weekendWedding')));
    expect(sorted(toggle(S('weekdayTravel', 'weekendWedding', 'dawatein'), 'weekendTravel').picks))
      .toEqual(sorted(S('weekendTravel', 'weekendWedding')));
  });
  it('back on Saturday and back on Sunday clear each other', () => {
    const r = toggle(S('backSaturday'), 'backSunday');
    expect(sorted(r.picks)).toEqual(sorted(S('backSunday')));
    expect(r.turnedOff).toEqual(['backSaturday']);
  });
  it('dawatein are fine with every other plan', () => {
    expect(violations(S('weekdayTravel', 'weekendWedding', 'dawatein'))).toEqual([]);
    expect(violations(S('weekendTravel', 'midweekWedding', 'dawatein'))).toEqual([]);
  });

  it('from every valid plan, every click lands on a valid plan and changes the clicked box', () => {
    let checked = 0;
    for (let mask = 0; mask < 1 << IDS.length; mask++) {
      const start = new Set(IDS.filter((_, i) => mask & (1 << i)));
      if (violations(start).length) continue;
      for (const id of IDS) {
        const r = toggle(start, id);
        expect(violations(r.picks)).toEqual([]);
        expect(r.failed).toBe(false);
        if (id !== 'honeymoon') expect(r.picks.has(id)).toBe(!start.has(id));
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(30);
  });

  it('gives up after MAX_PASSES on rules that never settle, keeping the old picks', () => {
    let passes = 0;
    const flipFlop = (p: Set<OptionId>) => { passes++; if (p.has('dawatein')) p.delete('dawatein'); else p.add('dawatein'); return true; };
    const r = toggle(S('weekendTravel'), 'midweekWedding', flipFlop);
    expect(passes).toBe(MAX_PASSES);
    expect(r.failed).toBe(true);
    expect(sorted(r.picks)).toEqual(sorted(S('weekendTravel')));
  });
  it('keeps the old picks when a rule throws', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const r = toggle(S('weekendTravel'), 'midweekWedding', () => { throw new Error('boom'); });
    expect(r.failed).toBe(true);
    expect(sorted(r.picks)).toEqual(sorted(S('weekendTravel')));
    spy.mockRestore();
  });
  it('keeps the old picks when rules settle on a plan that breaks them', () => {
    const r = toggle(S(), 'weekdayTravel', () => false); // no rules run: weekday travel without its wedding
    expect(r.failed).toBe(true);
    expect(sorted(r.picks)).toEqual(sorted(S()));
  });
});

describe('normalize', () => {
  it('keeps known ids and always adds the honeymoon', () => {
    expect(sorted(normalize(['weekendTravel', 'nope', 3]))).toEqual(sorted(S('weekendTravel')));
  });
  it('falls back to just the honeymoon when a saved plan breaks the rules', () => {
    expect(sorted(normalize(['weekdayTravel', 'weekendTravel']))).toEqual(['honeymoon']);
    expect(sorted(normalize('garbage'))).toEqual(['honeymoon']);
  });
});

describe('buildTimeline', () => {
  const kinds = (ids: OptionId[]) => {
    const t = buildTimeline(S(...ids));
    return Object.fromEntries(t.days.map((d) => [d.day, d.kind]));
  };

  it('weekday travel + weekend wedding: 12 workdays, wedding 12–14, honeymoon 15–19, dawatein to 27', () => {
    const t = buildTimeline(S('weekdayTravel', 'weekendWedding', 'dawatein', 'backSunday'));
    expect(t.leave).toBe(12);
    const k = kinds(['weekdayTravel', 'weekendWedding', 'dawatein', 'backSunday']);
    expect([k[10], k[11], k[12], k[13], k[14]]).toEqual(['flyOut', 'air', 'mehndi', 'baraat', 'walima']);
    expect([15, 16, 17, 18, 19].map((d) => k[d])).toEqual(Array(5).fill('honeymoon'));
    expect(k[20]).toBe('dawat');
    expect(k[27]).toBe('dawat');
    expect(k[28]).toBe('flyHome');
    expect(t.dawatDays).toBe(8);
    expect(t.missing).toEqual([]);
  });
  it('weekend travel + weekend wedding: 10 workdays, wedding 19–21, honeymoon 22–26, no room for dawatein', () => {
    const t = buildTimeline(S('weekendTravel', 'weekendWedding', 'backSunday'));
    expect(t.leave).toBe(10);
    const k = kinds(['weekendTravel', 'weekendWedding', 'backSunday']);
    expect([k[10], k[11], k[12], k[13], k[14]]).toEqual(['work', 'work', 'flyOut', 'air', 'prep']);
    expect([k[19], k[20], k[21]]).toEqual(['mehndi', 'baraat', 'walima']);
    expect([22, 23, 24, 25, 26].map((d) => k[d])).toEqual(Array(5).fill('honeymoon'));
    expect(k[27]).toBe('family');
  });
  it('weekend travel + midweek wedding: wedding 16–18, honeymoon 19–23, dawatein 24–27', () => {
    const k = kinds(['weekendTravel', 'midweekWedding', 'dawatein', 'backSunday']);
    expect([k[15], k[16], k[17], k[18]]).toEqual(['prep', 'mehndi', 'baraat', 'walima']);
    expect([19, 20, 21, 22, 23].map((d) => k[d])).toEqual(Array(5).fill('honeymoon'));
    expect([24, 25, 26, 27].map((d) => k[d])).toEqual(Array(4).fill('dawat'));
  });
  it('back on Saturday: fly early Sat 27, Sunday at home, same leave', () => {
    const t = buildTimeline(S('weekendTravel', 'weekendWedding', 'backSaturday'));
    const k = Object.fromEntries(t.days.map((d) => [d.day, d.kind]));
    expect([22, 23, 24, 25, 26].map((d) => k[d])).toEqual(Array(5).fill('honeymoon'));
    expect([k[27], k[28]]).toEqual(['flyHome', 'rest']);
    expect(t.flyHome).toBe(27);
    expect(t.leave).toBe(10);
  });
  it('back on Saturday shortens the dawatein by a day', () => {
    expect(buildTimeline(S('weekdayTravel', 'weekendWedding', 'dawatein', 'backSaturday')).dawatDays).toBe(7);
    expect(buildTimeline(S('weekdayTravel', 'weekendWedding', 'dawatein', 'backSunday')).dawatDays).toBe(8);
  });
  it('without dawatein the spare days are family time', () => {
    expect(kinds(['weekdayTravel', 'weekendWedding'])[22]).toBe('family');
  });
  it('says what is still missing', () => {
    expect(buildTimeline(S()).missing).toEqual(['how you travel', 'the wedding', 'when you fly back']);
    expect(buildTimeline(S('weekendTravel')).missing).toEqual(['the wedding', 'when you fly back']);
    expect(buildTimeline(S('weekendTravel', 'midweekWedding', 'backSunday')).missing).toEqual([]);
  });
  it('merges runs of the same plan into one stretch', () => {
    const segs = buildTimeline(S('weekdayTravel', 'weekendWedding', 'dawatein', 'backSunday')).segments;
    expect(segs.find((s) => s.kind === 'honeymoon')).toMatchObject({ from: 15, to: 19 });
    expect(segs.find((s) => s.kind === 'dawat')).toMatchObject({ from: 20, to: 27 });
  });
});

describe('planDays', () => {
  it('places Mayun the day before Mehndi and Nikkah with the Baraat', () => {
    expect(planDays(buildTimeline(S('weekendTravel', 'midweekWedding', 'backSunday')))).toEqual({
      mayun: '2027-03-15', mehndi: '2027-03-16', nikkah: '2027-03-17', baraat: '2027-03-17', walima: '2027-03-18',
    });
  });
  it('is empty until a wedding is placed', () => {
    expect(planDays(buildTimeline(S('weekendTravel')))).toEqual({});
  });
});
