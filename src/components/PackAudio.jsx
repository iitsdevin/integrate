import { useEffect, useRef, useState } from 'react';
import { useAudio, putAudio, removeAudio } from '../lib/packAudio.js';
import { toast } from './bits.jsx';

const fmt = (s) => (Number.isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '–:––');

// One session's audio: add a file from the phone, play it (with the title on the lock
// screen), and mark the session done when it plays to the end.
export function AudioSession({ packId, packTitle, lesson, onEnded }) {
  const rec = useAudio(packId, lesson.audio.slot);
  const [url, setUrl] = useState(null);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [pos, setPos] = useState({ t: 0, d: NaN });
  const pick = useRef(null);
  const el = useRef(null);

  useEffect(() => {
    if (!rec?.blob) { setUrl(null); return undefined; }
    const u = URL.createObjectURL(rec.blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [rec]);

  const onPlay = () => {
    try {
      if ('mediaSession' in navigator && typeof MediaMetadata !== 'undefined') {
        navigator.mediaSession.metadata = new MediaMetadata({ title: lesson.title, artist: packTitle, album: lesson.audio.label });
      }
    } catch { /* not supported */ }
  };

  const add = async (f) => {
    if (!f) return;
    setBusy(true);
    try { await putAudio(packId, lesson.audio.slot, f); toast('Audio added. It stays on this phone.'); }
    catch (e) { toast(e.message || "Couldn't keep that file."); }
    finally { setBusy(false); }
  };

  return (
    <section className="card stack" aria-label={lesson.audio.label} style={{ gap: 10 }}>
      <p className="mono-s caps">{lesson.audio.label}{lesson.mins ? ` · about ${lesson.mins} min` : ''}</p>
      {rec === undefined && <p className="mono-s mute">Opening…</p>}
      {rec === null && <p className="soft" style={{ fontSize: '0.9375rem' }}>No audio here yet. Add your own recording of this session, or a file you're licensed to keep. It stays on this phone.</p>}
      {url && (
        <>
          <audio ref={el} src={url} controls preload="metadata" style={{ width: '100%' }}
            onPlay={onPlay}
            onLoadedMetadata={(e) => setPos({ t: e.currentTarget.currentTime, d: e.currentTarget.duration })}
            onTimeUpdate={(e) => setPos({ t: e.currentTarget.currentTime, d: e.currentTarget.duration })}
            onEnded={() => { onEnded?.(); }} />
          <p className="mono-s mute" style={{ overflowWrap: 'anywhere' }}>{rec.name || 'Your file'} · {fmt(pos.t)} / {fmt(pos.d)}</p>
        </>
      )}
      <div style={{ display: 'grid', gridTemplateColumns: rec ? '1fr 1fr' : '1fr', gap: 10 }}>
        <button type="button" className="btn" disabled={busy} onClick={() => pick.current?.click()}>{busy ? 'Saving…' : rec ? 'Replace audio' : 'Add audio file'}</button>
        {rec && <button type="button" className="btn" onClick={async () => {
          if (!confirm) { setConfirm(true); setTimeout(() => setConfirm(false), 4000); return; }
          await removeAudio(packId, lesson.audio.slot); setConfirm(false); toast('Audio removed');
        }}>{confirm ? 'Tap to confirm' : 'Remove audio'}</button>}
      </div>
      <input ref={pick} type="file" accept="audio/*,.mp3,.m4a,.aac,.wav,.ogg,.opus" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; add(f); }} />
    </section>
  );
}
