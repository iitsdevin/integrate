// Audio you add to a private pack's sessions: your own recordings, or files you are licensed
// to keep. Each file is stored in this browser's IndexedDB under "<pack id>:<session id>",
// next to the pack itself. Like packs and books, they never leave the phone and are left
// out of backups. Removing a pack leaves its audio in place, so re-importing an updated
// pack keeps the files you added.
import { useEffect, useState } from 'react';

const DB = 'integrate-pack-audio', STORE = 'audio';
let dbp = null;
function db() {
  if (!dbp) dbp = new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'key' });
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  return dbp;
}
async function tx(mode, fn) {
  const d = await db();
  return new Promise((res, rej) => {
    const t = d.transaction(STORE, mode), s = t.objectStore(STORE);
    const req = fn(s);
    t.oncomplete = () => res(req?.result);
    t.onerror = () => rej(t.error);
  });
}

export const audioKey = (packId, slot) => `${packId}:${slot}`;
const listeners = new Set();
const changed = () => listeners.forEach((l) => l());

export const MAX_AUDIO = 200 * 1024 * 1024;
export async function putAudio(packId, slot, file) {
  if (!file) return;
  if (file.size > MAX_AUDIO) throw new Error('That file is over 200 MB. Try a smaller copy, such as an MP3 or M4A.');
  if (file.type && !file.type.startsWith('audio/') && !file.type.startsWith('video/')) throw new Error("That doesn't look like an audio file.");
  await tx('readwrite', (s) => s.put({ key: audioKey(packId, slot), packId, slot, name: file.name || '', type: file.type || 'audio/mpeg', size: file.size, blob: file, addedAt: new Date().toISOString() }));
  try { await navigator.storage?.persist?.(); } catch { /* fine */ }
  changed();
}
export async function getAudio(packId, slot) {
  try { return (await tx('readonly', (s) => s.get(audioKey(packId, slot)))) || null; } catch { return null; }
}
export async function removeAudio(packId, slot) {
  await tx('readwrite', (s) => s.delete(audioKey(packId, slot)));
  changed();
}
// Which sessions of a pack have a file, as a Set of slot ids.
export async function audioSlots(packId) {
  try {
    const keys = (await tx('readonly', (s) => s.getAllKeys())) || [];
    return new Set(keys.filter((k) => k.startsWith(packId + ':')).map((k) => k.slice(packId.length + 1)));
  } catch { return new Set(); }
}

// React: the stored record for one session, refreshed when any audio changes.
export function useAudio(packId, slot) {
  const [rec, setRec] = useState(undefined); // undefined while loading, null when none
  useEffect(() => {
    if (!packId || !slot || typeof indexedDB === 'undefined') { setRec(null); return undefined; }
    let live = true;
    const load = () => getAudio(packId, slot).then((r) => { if (live) setRec(r); });
    load();
    listeners.add(load);
    return () => { live = false; listeners.delete(load); };
  }, [packId, slot]);
  return rec;
}
export function useAudioSlots(packId) {
  const [slots, setSlots] = useState(() => new Set());
  useEffect(() => {
    if (!packId || typeof indexedDB === 'undefined') return undefined;
    let live = true;
    const load = () => audioSlots(packId).then((s) => { if (live) setSlots(s); });
    load();
    listeners.add(load);
    return () => { live = false; listeners.delete(load); };
  }, [packId]);
  return slots;
}
