// A pack's program: a day-by-day timeline of its lessons and sessions, with a set of
// "ground" exercises you choose to open each day with. The pack gives the plan; your start
// date, your chosen ground exercises and the days you've done live in state.wb.prog[packId],
// so they are backed up. Format: see "Programs" in docs/packs.md.
import { dayDiff, localDate } from './store.js';

const str = (x) => typeof x === 'string' && x.trim().length > 0;

// raw: the pack's "program"; fix: maps a raw lesson id to the namespaced one (or null if unknown).
export function normaliseProgram(raw, fix) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.days) || !raw.days.length) return null;
  const ids = (xs) => (Array.isArray(xs) ? xs.map(fix).filter(Boolean) : []);
  const g = raw.ground && typeof raw.ground === 'object' ? raw.ground : null;
  const groundLessons = g ? ids(g.lessons) : [];
  const days = raw.days.map((d, i) => ({
    n: i + 1,
    title: str(d.title) ? d.title : `Day ${i + 1}`,
    note: str(d.note) ? d.note : '',
    week: Number.isFinite(d.week) ? d.week : Math.floor(i / 7) + 1,
    lessons: ids(d.lessons),
    ground: d.ground !== false && groundLessons.length > 0,
    rest: !!d.rest,
  }));
  const weeks = Array.isArray(raw.weeks) ? raw.weeks.map((w) => ({ name: str(w?.name) ? w.name : '', note: str(w?.note) ? w.note : '' })) : [];
  return {
    title: str(raw.title) ? raw.title : 'Program',
    intro: str(raw.intro) ? raw.intro : '',
    days, weeks,
    ground: groundLessons.length ? {
      label: str(g.label) ? g.label : 'Ground',
      hint: str(g.hint) ? g.hint : '',
      lessons: groundLessons,
      defaults: (() => { const d = ids(g.defaults).filter((x) => groundLessons.includes(x)); return d.length ? d : groundLessons.slice(0, 1); })(),
      max: Number.isFinite(g.max) && g.max > 0 ? g.max : 0,
    } : null,
  };
}

export const progOf = (wb, packId) => ({ start: null, ground: null, days: {}, ...((wb.prog || {})[packId] || {}) });

// The ground exercises in use: your choice if you made one (and it still exists), or the pack's defaults.
export function chosenGround(program, prog) {
  if (!program?.ground) return [];
  const mine = Array.isArray(prog.ground) ? prog.ground.filter((x) => program.ground.lessons.includes(x)) : null;
  return mine && mine.length ? mine : program.ground.defaults;
}

// Toggle one ground exercise. Keeps at least one, and at most "max" when the pack sets it.
export function toggleGround(program, current, id) {
  const has = current.includes(id);
  if (has) return current.length > 1 ? current.filter((x) => x !== id) : current;
  const next = [...current, id];
  const max = program.ground?.max || 0;
  return max && next.length > max ? next.slice(next.length - max) : next;
}

// Which day of the program today is (1-based), clamped to the program; 0 before it starts.
export function dayNumber(program, prog, today = localDate()) {
  if (!program || !prog.start) return 0;
  const d = dayDiff(prog.start, today) + 1;
  if (d < 1) return 0;
  return Math.min(d, program.days.length);
}

// The day to show: the first day not yet done, up to and including today's day. If you
// fall behind, it waits for you rather than skipping ahead.
export function currentDay(program, prog, today = localDate()) {
  const n = dayNumber(program, prog, today);
  if (!n) return 0;
  for (let i = 1; i <= n; i++) if (!prog.days[i]) return i;
  return n;
}

// Ground lessons joined into one guided practice for the Player.
export function groundPractice(lessons, title = 'Ground') {
  const parts = lessons.filter((l) => l?.steps?.length);
  if (!parts.length) return null;
  const steps = parts.flatMap((l) => (parts.length > 1 ? [`${l.title}.`, ...l.steps] : l.steps));
  return { id: 'ground', title, steps, stepSecs: Math.max(...parts.map((l) => l.stepSecs || 20)), mins: parts.reduce((n, l) => n + (l.mins || 0), 0) };
}
