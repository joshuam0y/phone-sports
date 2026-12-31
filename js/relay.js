// The backup route. When a phone can't reach the big screen directly (guest wifi, some routers, some Android phones, mobile data),
// their messages go through a small relay at joshuamoy.com instead. Slower by a blink, but it works wherever web pages do.
// Each link here looks like a PeerJS data connection, so net.js treats both kinds the same.
export const RELAY = 'wss://joshuamoy.com/relay/pocket/';
const KEEP_MS = 30000;
const NO_HOST = 4404;

class Link {
  #on = {};
  constructor(metadata, write, bye, waiting) {
    Object.assign(this, { metadata, serialization: 'json', open: false, relayed: true, dataChannel: { get bufferedAmount() { return waiting(); } } });
    this.write = write;
    this.bye = bye;
  }
  on(type, fn) { (this.#on[type] ??= []).push(fn); }
  emit(type, value) { for (const fn of this.#on[type] ?? []) fn(value); }
  send(msg) { if (this.open) this.write(JSON.stringify(msg)); }
  opened() { if (!this.open && !this.ended) { this.open = true; this.emit('open'); } }
  got(text) { let msg; try { msg = JSON.parse(text); } catch { return; } this.emit('data', msg); }
  /** The other end is gone. */
  gone() { if (this.ended) return; this.ended = true; this.open = false; this.emit('close'); }
  close() { if (this.ended) return; this.bye(); this.gone(); }
}

/** The big screen waits here for phones that can't come the direct way. */
export function relayHost(code, onLink, { Socket = globalThis.WebSocket, url = RELAY, key = newKey(), onWord = () => {} } = {}) {
  let ws, timer, keep, closed = false, fails = 0;
  const links = new Map();
  const drop = () => { clearInterval(keep); for (const l of [...links.values()]) l.gone(); links.clear(); };
  const start = () => {
    if (closed || !Socket) return;
    let mine;
    try { mine = ws = new Socket(`${url}${code}?host=${key}`); } catch { return; }
    mine.onopen = () => { onWord(null); keep = setInterval(() => { if (mine.readyState === 1) mine.send('ping'); }, KEEP_MS); };
    mine.onmessage = ({ data }) => {
      fails = 0;
      const [, sign, n, body] = String(data).match(/^([+-]?)(\d+)(?:\|([\s\S]*))?$/) ?? [];
      if (!n) { onWord(String(data)); return; } // from the relay itself, about open rooms; an older one never says anything
      if (sign === '+') {
        let about = {};
        try { about = JSON.parse(body) ?? {}; } catch { /* nothing known about it */ }
        const say = (text) => { if (mine.readyState === 1) mine.send(text); };
        const link = new Link(about, (text) => say(`${n}|${text}`), () => { links.delete(n); say(`-${n}`); }, () => mine.bufferedAmount);
        links.set(n, link);
        onLink(link);
        link.opened();
      } else if (sign === '-') { const link = links.get(n); links.delete(n); link?.gone(); } else links.get(n)?.got(body ?? '');
    };
    mine.onclose = () => {
      if (mine !== ws) return;
      drop();
      if (!closed) timer = setTimeout(start, Math.min(30000, 1000 * 2 ** fails++));
    };
    mine.onerror = () => {}; // a close follows
  };
  start();
  return { say(text) { if (ws?.readyState === 1) ws.send(text); }, close() { closed = true; clearTimeout(timer); drop(); try { ws?.close(); } catch { /* never opened */ } } };
}

/** A phone's way in; code may also be `open/{id}`, an open room whose code nobody is told. `onFail` hears 'not-found' when no big screen is waiting under this code, otherwise 'relay'. */
export function relayJoin(code, metadata, onFail, { Socket = globalThis.WebSocket, url = RELAY } = {}) {
  let ws;
  const link = new Link(metadata, (text) => { if (ws.readyState === 1) ws.send(text); }, () => ws?.close(), () => ws?.bufferedAmount ?? 0);
  try { ws = new Socket(`${url}${code}?about=${encodeURIComponent(JSON.stringify(metadata))}`); } catch { setTimeout(() => onFail('relay')); return link; }
  ws.onmessage = ({ data }) => { if (data === 'open') link.opened(); else link.got(data); };
  ws.onclose = ({ code: why } = {}) => { const was = link.open, over = link.ended; link.gone(); if (!was && !over) onFail(why === NO_HOST ? 'not-found' : 'relay'); };
  ws.onerror = () => {};
  return link;
}

// The same tab keeps its key over a reload, so it can take its own room back at once.
function newKey() {
  let key = null;
  try { key = sessionStorage.getItem('pocket-relay-key'); } catch { /* private mode */ }
  if (/^[a-z0-9]{32}$/.test(key ?? '')) return key;
  key = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
  try { sessionStorage.setItem('pocket-relay-key', key); } catch { /* keep it in memory */ }
  return key;
}
