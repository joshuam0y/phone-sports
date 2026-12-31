// Which computer does everybody sit at? With friends in other houses each computer shows and plays its own people. Pure: no DOM.
import { sameHome } from './voice.js';

const FULL = 5, FAR = 30, LEAST = 0.12; // metres in the park; far away you are still heard a little

/** players: [{id, at, net}], screens: [{key, net}]. `at` is the computer whose code was scanned, `net` a Set of addresses (homesOf).
 * A scanned code says it, unless it was sent on to another house: then the phone is on the Wi-Fi of another computer and not of that one.
 * After typing the code, the Wi-Fi tells; a phone on mobile data belongs to the one computer where nobody sits yet.
 * Returns { id: [keys] }, [] when nothing is known. */
export function homesFor(players, screens) {
  const out = Object.fromEntries(players.map(({ id, at, net }) => {
    const scanned = at && screens.find((s) => s.key === at), near = screens.filter((s) => sameHome(net, s.net)).map((s) => s.key);
    const sentOn = scanned && scanned.net.size && near.length && !near.includes(scanned.key);
    return [id, scanned && !sentOn ? [scanned.key] : near];
  }));
  const lost = players.filter((p) => !out[p.id].length), empty = screens.filter((s) => !Object.values(out).some((keys) => keys.includes(s.key)));
  if (empty.length === 1 && lost.length < players.length) for (const p of lost) out[p.id] = [empty[0].key];
  return out;
}

/** The people at this computer, or null when there is nothing to tell apart: everybody is here, or nobody is. */
export function peopleHere(homes, key, ids) {
  const here = ids.filter((id) => homes?.[id]?.includes(key));
  return here.length && here.length < ids.length ? new Set(here) : null;
}

/** From another computer: only short names of computers get through. */
export function cleanHomes(raw) {
  return Object.fromEntries(Object.entries(raw && typeof raw === 'object' ? raw : {}).slice(0, 8)
    .filter(([id, keys]) => /^p[0-7]$/.test(id) && Array.isArray(keys)).map(([id, keys]) => [id, keys.filter((k) => /^[a-z0-9]{3}$/.test(k)).slice(0, 8)]));
}

/** How loud somebody in the park is for the people at this computer: whoever of them is nearest counts. spots: { id: {x, z} } */
export function loudness(id, listeners, spots) {
  const from = spots?.[id], ears = [...listeners].map((l) => spots?.[l]).filter(Boolean);
  if (!from || !ears.length) return 1;
  const d = Math.min(...ears.map((e) => Math.hypot(e.x - from.x, e.z - from.z))), k = Math.max(0, Math.min(1, (FAR - d) / (FAR - FULL)));
  return LEAST + (1 - LEAST) * k * k;
}
