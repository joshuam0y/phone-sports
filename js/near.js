// The short way for somebody who plays in a friend's room: their phone talks to the host's computer, far away, and what it did comes back as
// a picture. So the phone also tells the computer it stands next to, over the Wi-Fi at home. That computer decides nothing: it only shows
// its own people's steering and swings at once (see kart-near.js, fight-near.js and court-near.js). Without this link everything is as it always was.
const TELLS = new Set(['steer', 'button', 'box', 'guard', 'sword', 'blade', 'arm', 'racket', 'leap', 'bat', 'run']);
const AGAIN_MS = 5000, TRIES = 4, MOST = 8;
const alias = (v) => typeof v === 'string' && /^p[0-7]$/.test(v);

/** On the phone. to(id, as): the computer beside it and who we are in this room; null: none. */
export function createNearPhone(connect, { now = () => performance.now() } = {}) {
  let conn = null, want = null, tried = 0, at = -Infinity;
  const drop = () => { const c = conn; conn = null; try { c?.close(); } catch { /* never opened */ } };
  return {
    get open() { return Boolean(conn?.open); },
    to(id, as) {
      const next = typeof id === 'string' && /^[\w-]{8,64}$/.test(id) && alias(as) ? `${id}/${as}` : null;
      if (next !== want) { want = next; tried = 0; at = -Infinity; drop(); }
      if (!want || conn?.open || tried >= TRIES || now() - at < AGAIN_MS) return; // some networks keep their devices apart: then it stays the long way
      tried++; at = now(); drop();
      const c = conn = connect(id, { label: 'near', reliable: false, serialization: 'json', metadata: { role: 'near', as } });
      if (!c) return;
      const gone = () => { if (conn === c) conn = null; };
      c.on('open', () => { if (conn === c) tried = 0; }); c.on('close', gone); c.on('error', gone);
    },
    tell(msg) { if (conn?.open && TELLS.has(msg?.t) && (conn.dataChannel?.bufferedAmount ?? 0) < 2000) conn.send(msg); },
    close() { want = null; drop(); },
  };
}

/** On the friend's computer. accept(conn): true when it was a phone nearby. on(as, msg): what somebody here just did. */
export function createNearScreen(on) {
  const links = new Map(); // as -> {conn, seqs}
  return {
    has: (as) => Boolean(links.get(as)?.conn.open),
    accept(conn) {
      const as = conn.metadata?.as;
      if (conn.metadata?.role !== 'near' || !alias(as) || conn.serialization !== 'json' || (links.size >= MOST && !links.has(as))) return false;
      const link = { conn, seqs: [] }, was = links.get(as);
      links.set(as, link); if (was) try { was.conn.close(); } catch { /* gone already */ }
      const gone = () => { if (links.get(as) === link) links.delete(as); };
      conn.on('close', gone); conn.on('error', gone);
      conn.on('data', (msg) => {
        if (links.get(as) !== link || !msg || typeof msg !== 'object' || !TELLS.has(msg.t)) return;
        if (Number.isFinite(msg.seq)) { if (link.seqs.includes(msg.seq)) return; link.seqs.push(msg.seq); if (link.seqs.length > 12) link.seqs.shift(); } // a phone repeats a swing until the host has it
        on(as, msg);
      });
      return true;
    },
    close() { for (const l of [...links.values()]) try { l.conn.close(); } catch { /* gone already */ } links.clear(); },
  };
}
