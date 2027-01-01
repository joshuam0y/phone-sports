// Which computer does everybody sit at? Each phone belongs to the screen whose QR, invite or room link it joined. Pure: no DOM.

const FULL = 5, FAR = 30, LEAST = 0.12; // metres in the park; far away you are still heard a little
const KEY = /^[a-z0-9]{3}$/;

export const cleanAt = (v) => (KEY.test(v ?? '') ? v : '');

/** players: [{id, at}], screens: [{key}]. `at` is the computer whose code was scanned.
 * A missing or unknown `at` belongs to the host screen. Network, Wi-Fi and IP are never used.
 * Returns { id: [keys] }. */
export function homesFor(players, screens, hostKey = screens[0]?.key) {
  const known = new Set(screens.map((s) => s.key).filter((k) => KEY.test(k)));
  const host = KEY.test(hostKey ?? '') ? hostKey : screens[0]?.key;
  return Object.fromEntries(players.map(({ id, at }) => {
    const key = cleanAt(at);
    if (key && (known.has(key) || !known.size)) return [id, [key]];
    return [id, host ? [host] : []];
  }));
}

/** The people at this computer. Null when this room has only one screen, so everybody here is shown. */
export function peopleHere(homes, key, ids) {
  if (!homes || !Object.keys(homes).length) return null;
  return new Set(ids.filter((id) => homes[id]?.includes(key)));
}

/** From another computer: only short names of computers get through. */
export function cleanHomes(raw) {
  return Object.fromEntries(Object.entries(raw && typeof raw === 'object' ? raw : {}).slice(0, 8)
    .filter(([id, keys]) => /^p[0-7]$/.test(id) && Array.isArray(keys)).map(([id, keys]) => [id, keys.filter((k) => KEY.test(k)).slice(0, 8)]));
}

/** How loud somebody in the park is for the people at this computer: whoever of them is nearest counts. spots: { id: {x, z} } */
export function loudness(id, listeners, spots) {
  const from = spots?.[id], ears = [...listeners].map((l) => spots?.[l]).filter(Boolean);
  if (!from || !ears.length) return 1;
  const d = Math.min(...ears.map((e) => Math.hypot(e.x - from.x, e.z - from.z))), k = Math.max(0, Math.min(1, (FAR - d) / (FAR - FULL)));
  return LEAST + (1 - LEAST) * k * k;
}
