// Peer-to-peer connections. PeerJS's public broker only introduces the devices;
// game messages then travel directly between them. If a strict network blocks the direct route,
// the messages go through the relay in relay.js instead (or a TURN server, if one is set up in ice.js).
import { peerOptions } from './ice.js';
import { homesOf } from './voice.js';
import { relayHost, relayJoin } from './relay.js';
import { createFrames, createFrameReader } from './frames.js';
import { playout } from './playout.js';
import { createNearPhone, createNearScreen } from './near.js';

const PREFIX = 'swinggolf-v1-';
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no look-alikes
const ICE = peerOptions(); // STUN first, plus a relay if one is set up in ice.js
const MAX_QUEUE = 20;
const PING_MS = 2000;
const DEAD_MS = 9000;
const CONNECT_MS = 15000;
const DIRECT_MS = 3500;  // how long the direct way gets before the relay is tried as well
const RELAY_FAST_MS = 30; // the relay need not carry every little movement

export function randomCode(length = 6) {
  const bytes = crypto.getRandomValues(new Uint32Array(length));
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join('');
}

export function cleanCode(raw) {
  return String(raw ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
}

// Keeps a data connection honest: WebRTC can take a long time to notice a phone that went to sleep.
function watchLink(conn, onDead, extra = {}) {
  let last = performance.now();
  let ended = false;
  const end = () => {
    if (ended) return;
    ended = true;
    clearInterval(timer);
    try { conn.close(); } catch { /* already gone */ }
    onDead();
  };
  const timer = setInterval(() => {
    if (performance.now() - last > DEAD_MS) return end();
    if (conn.open) conn.send({ t: 'ping', ...extra });
  }, PING_MS);
  conn.on('close', end);
  conn.on('error', (err) => { if (err?.type !== 'message-too-big') end(); });
  return { seen() { last = performance.now(); }, end };
}

// What a phone may send over it: everything where only the newest value matters.
const FAST = new Set(['pose', 'arm', 'steer', 'aim', 'slide', 'line', 'run']);
// Arm movements, steering and pointing go over a second channel that never waits for a lost packet: only the newest matters.
// Both ends open it with the same number, so nothing has to be negotiated.
function fastChannel(conn, onData) {
  try {
    const channel = conn.peerConnection.createDataChannel('fast', { negotiated: true, id: 50, ordered: false, maxRetransmits: 0 });
    if (onData) {
      let newest = -1;
      channel.onmessage = ({ data }) => {
        try {
          const msg = JSON.parse(data);
          if (!isMessage(msg) || !(msg.n > newest)) return;
          newest = msg.n;
          onData(msg);
        } catch { /* not ours */ }
      };
    }
    return channel;
  } catch { return null; }
}

const isMessage = (m) => m && typeof m === 'object' && typeof m.t === 'string';

/** onWord(text): from the relay itself, null when the line to it is there (open-room.js). */
export function host({ code = randomCode(), onOpen, onPhone, onWatcher, onError, onCall, onWord }) {
  let peer;
  let closed = false;
  let retry;
  let clashes = 0;
  let named = false; // the broker has accepted our code at least once
  let relay, relayCode; // the backup route waits under the same code
  const openRelay = () => { if (closed || relayCode === code) return; relay?.close(); relayCode = code; relay = relayHost(code, accept, { onWord }); };

  const start = () => {
    named = false;
    peer = new Peer(PREFIX + code, ICE);
    peer.on('open', () => { named = true; openRelay(); onOpen?.(code); });
    peer.on('connection', accept);
    if (onCall) peer.on('call', (call) => { try { onCall(call); } catch { try { call.close(); } catch { /* ignore */ } } });
    peer.on('disconnected', () => {
      // Lost the broker, not the players. Get back on it so new phones can join.
      clearTimeout(retry);
      if (!closed) retry = setTimeout(() => { if (!peer.destroyed) peer.reconnect(); }, 2000);
    });
    peer.on('error', (err) => {
      if (closed) return;
      if (err.type === 'unavailable-id' && named) return; // only the broker link is affected; keep the players
      if (err.type === 'unavailable-id') {
        // After a reload the broker may hold our name for a few seconds. Wait for it,
        // because connected phones are trying to come back to this same code.
        peer.destroy();
        if (++clashes > 6) { code = randomCode(); clashes = 0; }
        clearTimeout(retry);
        retry = setTimeout(start, 1500);
        return;
      }
      if (err.type !== 'peer-unavailable') onError?.(err);
      if (peer.destroyed) {
        clearTimeout(retry);
        retry = setTimeout(start, 3000);
      }
    });
  };

  const accept = (conn) => {
    const role = conn.metadata?.role, stranger = conn.relayed === true && conn.metadata?.stranger === true; // only the relay can say that
    if (conn.serialization !== 'json') return conn.close();
    conn.on('open', () => {
      const listeners = [];
      const closers = [];
      const queued = [];
      const fast = role === 'watcher' ? fastChannel(conn) : fastChannel(conn, (msg) => {
        if (!FAST.has(msg.t)) return;
        link.seen();
        listeners.forEach((fn) => fn(msg));
      });
      const link = watchLink(conn, () => closers.forEach((fn) => fn()), { fast: Boolean(fast) });
      if (fast) conn.send({ t: 'ping', fast: true, all: true });
      const client = {
        id: null, stranger, pass: stranger ? String(conn.metadata?.pass ?? '').slice(0, 40) : '',
        peerId: role === 'watcher' && !conn.relayed ? conn.peer : null, // where a friend's computer can be called; one on the relay tells it (t: 'peer')
        screen: String(conn.metadata?.screen ?? '').slice(0, 4),
        home() { return homesOf(conn.peerConnection?.remoteDescription?.sdp); }, // which Wi-Fi it is on
        own() { return homesOf(conn.peerConnection?.localDescription?.sdp); },   // and which one we are on
        send(msg) { if (conn.open) conn.send(msg); },
        /** Pictures for a friend's computer (frames.js). */
        frames: role === 'watcher' ? createFrames({
          sure: (msg) => { if (conn.open) conn.send(msg); }, relayed: Boolean(conn.relayed),
          fast(text) { if (fast?.readyState !== 'open') return false; fast.send(text); return true; },
          waiting: () => (conn.dataChannel?.bufferedAmount ?? 0) + (fast?.bufferedAmount ?? 0),
        }) : null,
        on(fn) { listeners.push(fn); queued.splice(0).forEach((m) => fn(m)); },
        onClose(fn) { closers.push(fn); },
        close() { link.end(); },
      };
      conn.on('data', (msg) => {
        link.seen();
        if (!isMessage(msg) || msg.t === 'ping') return;
        if (role === 'watcher' && msg.t === 'peer') { if (!stranger && /^[\w-]{8,64}$/.test(msg.id ?? '')) { client.peerId = msg.id; client.onPeer?.(); } return; }
        if (role === 'watcher' && msg.t === 'seen') { client.frames.seen(msg, performance.now()); return; }
        if (listeners.length) listeners.forEach((fn) => fn(msg));
        else if (role !== 'watcher' && queued.length < MAX_QUEUE) queued.push(msg);
      });
      if (role === 'watcher') return onWatcher?.(client);
      client.id = typeof conn.metadata?.id === 'string' ? conn.metadata.id.slice(0, 64) : '';
      if (!client.id) return client.close();
      onPhone?.(client);
    });
  };

  start();
  return { call: (id, stream, options) => (id && peer.open ? peer.call(id, stream, options) : null), say(text) { relay?.say(text); }, close() { closed = true; clearTimeout(retry); relay?.close(); peer.destroy(); } };
}

/** open: the id of an open room instead of a code. Then everything goes through the relay, so nobody learns where the other one is. */
function join(rawCode, metadata, { open = '', onOpen, onMessage, onClose, onCall, onNear, onSelf }) {
  const code = open ? `open/${open}` : cleanCode(rawCode);
  const peer = new Peer(ICE);
  let conn;    // the way that opened first; until then nothing is sent
  let direct;  // the straight way
  let around;  // the way through the relay
  let link;
  let fast;
  let fastWorks = false; // the other end has said it is listening
  let takesAll = false; // and that it takes steering and pointing there too; an older big screen does not
  let count = 0;
  let done = false;
  const reader = metadata.role === 'watcher' ? createFrameReader({ say: (msg) => { if (conn?.open) conn.send(msg); } }) : null;
  const picture = (msg) => {
    const now = performance.now(), whole = reader.take(msg, now, playout.behind);
    if (!whole) return;
    if (whole.t === 'snap' && Number.isFinite(whole.at)) playout.hear(whole.at, now);
    onMessage?.(whole);
  };
  const beside = metadata.role === 'phone' ? createNearPhone((id, options) => (peer.open ? peer.connect(id, options) : null)) : null; // the friend's computer this phone stands at
  const nearby = metadata.role === 'watcher' && onNear ? createNearScreen(onNear) : null;
  if (nearby) peer.on('connection', (c) => { if (done || !nearby.accept(c)) c.on('open', () => c.close()); });
  const sentAt = {};
  const failed = open ? { direct: 'relay' } : {}; // why each way did not work out
  const finish = (reason) => {
    if (done) return;
    done = true;
    clearTimeout(timer);
    clearTimeout(detour);
    link?.end();
    for (const way of [direct, around]) if (way && way !== conn) { try { way.close(); } catch { /* never opened */ } }
    beside?.close(); nearby?.close();
    peer.destroy();
    onClose?.(reason);
  };
  const timer = setTimeout(() => finish('timeout'), CONNECT_MS);
  // One way failing is no reason to give up while the other may still work.
  const fail = (way, reason) => {
    if (done || conn) return;
    failed[way] = reason;
    goAround();
    if (failed.direct && failed.around) finish([failed.direct, failed.around].includes('not-found') ? 'not-found' : failed.direct);
  };
  // Voices do not go through the relay, but the host's computer can still try to call this one.
  const tellPeer = () => { if (!open && metadata.role === 'watcher' && conn?.relayed && conn.open && peer.open) conn.send({ t: 'peer', id: peer.id }); };
  const use = (way) => {
    if (done || conn) { if (way !== conn) way.close(); return; }
    conn = way;
    clearTimeout(timer);
    clearTimeout(detour);
    if (!open) remember(way === around);
    const spare = way === around ? direct : around;
    try { spare?.close(); } catch { /* never opened */ }
    link = watchLink(conn, () => finish('lost'));
    if (way === direct) fast = fastChannel(conn, reader && ((msg) => { if (!done && msg.t === 'f') { link.seen(); picture(msg); } }));
    if (reader) { playout.reset(); reader.hello(); }
    tellPeer();
    onOpen?.();
  };
  const listen = (way) => {
    way.on('open', () => use(way));
    way.on('data', (msg) => {
      if (way !== conn) return;
      link?.seen();
      if (msg?.t === 'ping' && msg.fast === true) { fastWorks = true; if (msg.all === true) takesAll = true; }
      if (!isMessage(msg) || msg.t === 'ping') return;
      if (reader && ['snap', 'f', 'part'].includes(msg.t)) picture(msg); else onMessage?.(msg);
    });
  };
  function goAround() {
    clearTimeout(detour);
    if (done || conn || around) return;
    around = relayJoin(code, metadata, (reason) => fail('around', reason));
    listen(around);
  }
  // A phone that needed the relay last time does not wait for it again.
  const detour = setTimeout(goAround, open || neededRelay() ? 0 : DIRECT_MS);
  if (onCall) peer.on('call', (call) => { if (call.peer === PREFIX + code) onCall(call); else call.close(); }); // only from the room we are in
  peer.on('open', () => {
    tellPeer(); onSelf?.(peer.id);
    if (open || done || conn || direct) return;
    direct = peer.connect(PREFIX + code, { reliable: true, metadata, serialization: 'json' });
    if (direct) listen(direct);
  });
  peer.on('error', (err) => {
    // Once the players are linked, trouble with the broker does not matter.
    if (open || conn?.open) return;
    fail('direct', err.type === 'peer-unavailable' ? 'not-found' : err.type || 'error');
  });
  return {
    get peer() { return peer; },
    near: (id, as) => beside?.to(id, as),
    nearby: (as) => Boolean(nearby?.has(as)),
    send(msg) { beside?.tell(msg); if (conn?.open) conn.send(msg); },
    sendFast(msg) { beside?.tell(msg); quick(msg); },
    close() { finish('closed'); },
  };
  function quick(msg) {
    const sure = () => { if (conn?.open) conn.send(msg); };
    if (conn?.relayed) {
      const now = performance.now();
      if (conn.dataChannel.bufferedAmount > 0 || now - (sentAt[msg.t] ?? -Infinity) < RELAY_FAST_MS) return;
      sentAt[msg.t] = now;
      return sure();
    }
    if (!fastWorks || fast?.readyState !== 'open' || (!takesAll && msg.t !== 'pose' && msg.t !== 'arm')) return sure();
    if (fast.bufferedAmount === 0) fast.send(JSON.stringify({ ...msg, n: ++count }));
  }
}

const ROUTE = 'pocket-needs-relay';
const neededRelay = () => { try { return sessionStorage.getItem(ROUTE) === '1'; } catch { return false; } };
const remember = (yes) => { try { sessionStorage.setItem(ROUTE, yes ? '1' : '0'); } catch { /* private mode */ } };

export function joinAsPhone(code, { name, id, avatar, handed, color, at = '', pass = '', ...callbacks }) {
  let session;
  session = join(code, { role: 'phone', id, ...(callbacks.open && { pass }) }, {
    ...callbacks,
    onOpen() { // always async, so `session` is assigned by now
      session.send({ t: 'hello', name, id, avatar, handed, color, at });
      callbacks.onOpen?.();
    },
  });
  session.hostId = callbacks.open ? '' : PREFIX + cleanCode(code);
  session.playerId = id;
  return session;
}

export function joinAsWatcher(code, { screen, pass = '', ...callbacks }) {
  return join(code, { role: 'watcher', screen, ...(callbacks.open && { pass }) }, callbacks);
}
