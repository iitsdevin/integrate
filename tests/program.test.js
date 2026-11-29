import { describe, it, expect } from 'vitest';
import { normaliseProgram, chosenGround, toggleGround, dayNumber, currentDay, groundPractice } from '../src/lib/program.js';

const ids = new Set(['g1', 'g2', 'g3', 's1', 'l1']);
const fix = (x) => (ids.has(x) ? 'pk-t:' + x : null);
const P = normaliseProgram({
  ground: { lessons: ['g1', 'g2', 'g3', 'gone'], defaults: ['g2'], max: 2 },
  days: Array.from({ length: 10 }, (_, i) => ({ title: `D${i + 1}`, lessons: i % 2 ? ['s1', 'missing'] : ['l1'] })),
}, fix);

describe('program', () => {
  it('namespaces lessons and drops unknown ones', () => {
    expect(P.ground.lessons).toEqual(['pk-t:g1', 'pk-t:g2', 'pk-t:g3']);
    expect(P.days[1].lessons).toEqual(['pk-t:s1']);
    expect(P.days[8].week).toBe(2);
  });
  it('uses the pack defaults until you choose, and keeps at least one and at most max', () => {
    expect(chosenGround(P, { ground: null })).toEqual(['pk-t:g2']);
    expect(chosenGround(P, { ground: ['pk-t:g1', 'pk-t:old'] })).toEqual(['pk-t:g1']);
    const one = ['pk-t:g1'];
    expect(toggleGround(P, one, 'pk-t:g1')).toBe(one);
    expect(toggleGround(P, ['pk-t:g1', 'pk-t:g2'], 'pk-t:g3')).toEqual(['pk-t:g2', 'pk-t:g3']);
  });
  it('counts days from the start date and waits for days not done', () => {
    const prog = { start: '2026-12-01', days: { 1: 'x', 2: 'x' } };
    expect(dayNumber(P, prog, '2026-11-30')).toBe(0);
    expect(dayNumber(P, prog, '2026-12-05')).toBe(5);
    expect(dayNumber(P, prog, '2027-03-01')).toBe(10);
    expect(currentDay(P, prog, '2026-12-05')).toBe(3);
    expect(currentDay(P, { ...prog, days: { 1: 1, 2: 1, 3: 1, 4: 1, 5: 1 } }, '2026-12-05')).toBe(5);
  });
  it('joins ground exercises into one guided practice', () => {
    const g = groundPractice([{ title: 'Feet', steps: ['a', 'b'], mins: 2 }, { title: 'Breath', steps: ['c'], mins: 3, stepSecs: 30 }]);
    expect(g.steps).toEqual(['Feet.', 'a', 'b', 'Breath.', 'c']);
    expect([g.mins, g.stepSecs]).toEqual([5, 30]);
  });
});
