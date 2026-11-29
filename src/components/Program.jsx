import { useState } from 'react';
import { localDate, shortDate } from '../lib/store.js';
import { setWb } from './WorkbookTools.jsx';
import { progOf, chosenGround, toggleGround, dayNumber, currentDay, groundPractice } from '../lib/program.js';
import { useAudioSlots } from '../lib/packAudio.js';
import { toast } from './bits.jsx';

const setProg = (packId, fn) => setWb((w) => ({ ...w, prog: { ...(w.prog || {}), [packId]: fn(progOf(w, packId)) } }));
const iso = (date) => new Date(date + 'T12:00:00').toISOString();

// A pack's program: today's day (your ground exercises, then the day's sessions and lessons),
// the whole timeline by week, and the picker for which ground exercises you do.
export default function Program({ book, wb, onOpen, onPlay }) {
  const program = book.program;
  const prog = progOf(wb, book.id);
  const byId = (id) => book.lessons.find((l) => l.id === id);
  const today = localDate();
  const now = dayNumber(program, prog, today);
  const cur = currentDay(program, prog, today);
  const [view, setView] = useState(null);
  const [restart, setRestart] = useState(false);
  const [startOn, setStartOn] = useState(today);
  const slots = useAudioSlots(book.id);
  const ground = chosenGround(program, prog);
  const doneDays = Object.keys(prog.days).length;
  const shown = view || cur || 1;
  const day = program.days[shown - 1];

  const begin = (date) => { setProg(book.id, (p) => ({ ...p, start: date, days: {} })); setView(null); toast(date === today ? 'Day 1 is today' : `Day 1 is ${shortDate(iso(date)).toLowerCase()}`); };

  const picker = program.ground && (
    <section className="stack" aria-labelledby="pgGroundH" style={{ gap: 8 }}>
      <h2 id="pgGroundH" className="mono caps" style={{ fontWeight: 400 }}>Your {program.ground.label.toLowerCase()} exercises</h2>
      <p className="soft" style={{ fontSize: '0.9375rem' }}>{program.ground.hint || 'Choose the ones you want to open each day with.'}{program.ground.max ? ` Up to ${program.ground.max}.` : ''}</p>
      <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
        {program.ground.lessons.map((id) => { const l = byId(id); if (!l) return null; const on = ground.includes(id); return (
          <button key={id} type="button" className="chip" style={{ padding: '0 10px', fontSize: '0.875rem' }} aria-pressed={on}
            onClick={() => { const next = toggleGround(program, ground, id); if (next === ground) { toast('Keep at least one'); return; } setProg(book.id, (p) => ({ ...p, ground: next })); }}>
            {l.title}{l.mins ? ` · ${l.mins}m` : ''}
          </button>
        ); })}
      </div>
      <p className="mono-s mute">Tap a name below to read it first.</p>
      <div className="list">
        {program.ground.lessons.filter((id) => ground.includes(id)).map((id) => { const l = byId(id); return l && (
          <button key={id} type="button" className="item" onClick={() => onOpen(id)}>
            <span className="n">●</span><span className="t">{l.title}</span><span className="m">{l.mins} MIN</span><span className="d">{l.short}</span>
          </button>
        ); })}
      </div>
    </section>
  );

  if (!prog.start) return (
    <div className="stack" style={{ gap: 20 }}>
      <section className="card card-lav stack" style={{ gap: 10 }}>
        <p className="mono-s caps">{program.title} · {program.days.length} days</p>
        {program.intro && <p style={{ lineHeight: 1.45 }}>{program.intro}</p>}
        <label className="mono-s caps" htmlFor="pgStart">Day 1</label>
        <input id="pgStart" type="date" className="field" value={startOn} onChange={(e) => setStartOn(e.target.value || today)} />
        <button type="button" className="btn btn-ink" onClick={() => begin(startOn)}>{startOn === today ? 'Start today' : 'Start on this day'}</button>
      </section>
      {picker}
      <Timeline program={program} prog={prog} now={0} shown={0} onPick={() => {}} disabled />
    </div>
  );

  const groundLessons = ground.map(byId).filter(Boolean);
  const finished = doneDays >= program.days.length;
  const dayDone = !!prog.days[shown];
  const week = program.weeks[day.week - 1];

  return (
    <div className="stack" style={{ gap: 20 }}>
      <section className="card card-lav stack" style={{ gap: 12 }} aria-label={`Day ${shown}`}>
        <p className="mono-s caps">
          Day {shown} of {program.days.length} · week {day.week}{week?.name ? ` · ${week.name}` : ''}
          {now === 0 ? ' · starts soon' : shown === now ? ' · today' : ''}
        </p>
        <h2 className="word" style={{ fontSize: 'clamp(1.8rem, 8vw, 2.4rem)', lineHeight: 1.05 }}>{day.title.toLowerCase()}</h2>
        {day.note && <p style={{ lineHeight: 1.45 }}>{day.note}</p>}
        {day.rest && !day.lessons.length && <p className="soft">A rest day. Listen to any session again if you like, or simply notice your belly a few times today.</p>}
        <ol className="list" style={{ margin: 0, padding: 0, listStyle: 'none' }}>
          {day.ground && groundLessons.length > 0 && (
            <li>
              <button type="button" className="item" onClick={() => { const g = groundPractice(groundLessons, program.ground.label); if (g) onPlay(g); else onOpen(groundLessons[0].id); }}>
                <span className="n">▶</span><span className="t">{program.ground.label}</span>
                <span className="m">{groundLessons.reduce((n, l) => n + (l.mins || 0), 0)} MIN</span>
                <span className="d">{groundLessons.map((l) => l.title).join(' · ')}</span>
              </button>
            </li>
          )}
          {day.lessons.map((id) => { const l = byId(id); return l && (
            <li key={id}>
              <button type="button" className="item" onClick={() => onOpen(id)}>
                <span className="n">{wb.done[id] ? '●' : l.audio ? '♪' : '→'}</span><span className="t">{l.title}</span>
                <span className="m">{l.audio ? 'LISTEN' : l.steps ? 'GUIDED' : 'READ'}</span>
                <span className="d">{[l.short, l.mins && `${l.mins} min`, l.audio && !slots.has(l.audio.slot) && 'add your audio'].filter(Boolean).join(' · ')}</span>
              </button>
            </li>
          ); })}
        </ol>
        <button type="button" className={'btn' + (dayDone ? '' : ' btn-ink')} disabled={!dayDone && shown > now} onClick={() => {
          setProg(book.id, (p) => { const d = { ...p.days }; if (dayDone) delete d[shown]; else d[shown] = new Date().toISOString(); return { ...p, days: d }; });
          if (!dayDone) { toast(shown === program.days.length ? 'Program complete. Well done.' : `Day ${shown} done`); setView(null); }
        }}>{dayDone ? `Day ${shown} done · undo` : shown > now ? (now ? `Opens on day ${shown}` : 'Opens on day 1') : `Mark day ${shown} done`}</button>
        {view && view !== cur && <button type="button" className="link-btn" style={{ alignSelf: 'flex-start' }} onClick={() => setView(null)}>Back to {cur ? `day ${cur}` : 'today'}</button>}
      </section>

      {finished && <p className="notice">You've done all {program.days.length} days. Keep using the sessions whenever your belly needs them, or start again from the top below.</p>}

      {picker}

      <Timeline program={program} prog={prog} now={now} shown={shown} onPick={(n) => { setView(n); window.scrollTo({ top: 0, behavior: 'smooth' }); }} />

      <section className="stack" style={{ gap: 8 }}>
        <p className="mono-s mute">Started {shortDate(iso(prog.start)).toLowerCase()} · {doneDays} of {program.days.length} days done</p>
        {!restart ? <button type="button" className="btn" onClick={() => { setRestart(true); setStartOn(today); }}>Change start date or restart</button> : (
          <div className="card stack" style={{ gap: 10 }}>
            <label className="mono-s caps" htmlFor="pgRe">New day 1</label>
            <input id="pgRe" type="date" className="field" value={startOn} onChange={(e) => setStartOn(e.target.value || today)} />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <button type="button" className="btn" onClick={() => setRestart(false)}>Cancel</button>
              <button type="button" className="btn btn-ink" onClick={() => {
                setProg(book.id, (p) => ({ ...p, start: startOn }));
                setRestart(false); setView(null); toast('Start date moved. Your done days are kept.');
              }}>Move start</button>
            </div>
            <button type="button" className="btn" onClick={() => { begin(startOn); setRestart(false); }}>Restart from day 1 (clears done days)</button>
          </div>
        )}
      </section>
    </div>
  );
}

function Timeline({ program, prog, now, shown, onPick, disabled }) {
  const weeks = [];
  for (const d of program.days) (weeks[d.week - 1] ||= []).push(d);
  return (
    <section className="stack" aria-labelledby="pgTlH" style={{ gap: 14 }}>
      <h2 id="pgTlH" className="mono caps" style={{ fontWeight: 400 }}>Timeline</h2>
      {weeks.map((ds, wi) => ds && (
        <div key={wi} className="stack" style={{ gap: 6 }}>
          <p className="mono-s caps">Week {wi + 1}{program.weeks[wi]?.name ? ` · ${program.weeks[wi].name}` : ''}</p>
          {program.weeks[wi]?.note && <p className="soft" style={{ fontSize: '0.875rem' }}>{program.weeks[wi].note}</p>}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 4 }}>
            {ds.map((d) => {
              const done = !!prog.days[d.n], isNow = d.n === now, sel = d.n === shown;
              return (
                <button key={d.n} type="button" disabled={disabled} onClick={() => onPick(d.n)}
                  aria-label={`Day ${d.n}, ${d.title}${done ? ', done' : isNow ? ', today' : ''}`} aria-current={isNow ? 'date' : undefined} title={d.title}
                  style={{ minHeight: 44, border: '2px solid var(--ink)', fontFamily: 'var(--mono)', fontSize: '0.75rem',
                    background: done ? 'var(--ink)' : sel ? 'var(--block2)' : 'transparent', color: done ? 'var(--ground)' : 'inherit',
                    boxShadow: isNow ? '3px 3px 0 var(--block1)' : 'none', opacity: d.rest && !done ? 0.6 : 1 }}>
                  {d.n}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </section>
  );
}
