// Several rooms at once, including rooms that share an IP, and a phone that comes back mid-game.
import test from 'node:test';
import assert from 'node:assert/strict';
import { homesFor, peopleHere } from '../js/homes.js';
import { relayHost, relayJoin } from '../js/relay.js';
import * as rules from '../js/rules.js';
import * as sit from '../js/sitout.js';

function fakeRelay() {
  const rooms = new Map();
  return class Socket {
    constructor(url) {
      this.url = url; this.readyState = 0; this.bufferedAmount = 0;
      const parsed = new URL(url), code = parsed.pathname.split('/').filter(Boolean).at(-1), about = parsed.searchParams.get('about');
      queueMicrotask(() => {
        this.readyState = 1; this.onopen?.();
        if (about === null) {
          const room = rooms.get(code) ?? { host: null, guests: new Map(), next: 1 };
          room.host = this; rooms.set(code, room); this.code = code; return;
        }
        const room = rooms.get(code);
        if (!room?.host) return this.end(4404);
        this.code = code; this.n = room.next++; room.guests.set(this.n, this);
        room.host.onmessage({ data: `+${this.n}|${about}` }); this.onmessage({ data: 'open' });
      });
    }
    send(text) {
      const room = rooms.get(this.code);
      if (this !== room?.host) return room.host.onmessage({ data: `${this.n}|${text}` });
      if (text === 'ping') return this.onmessage({ data: 'pong' });
      const [, bye, n, , body] = text.match(/^(-?)(\d+)(\|([\s\S]*))?$/);
      const guest = room.guests.get(+n);
      if (bye) guest?.end(4000); else guest?.onmessage({ data: body });
    }
    end(code) { if (this.readyState === 3) return; this.readyState = 3; const room = rooms.get(this.code); if (room?.guests.delete(this.n)) room.host?.onmessage({ data: `-${this.n}` }); this.onclose?.({ code }); }
    close() { this.end(1000); }
  };
}
const tick = () => new Promise((r) => setTimeout(r, 5));
const opts = (Socket) => ({ Socket, url: 'wss://relay.test/pocket/', key: 'a'.repeat(32) });

test('three rooms from the same IP keep their own phones, including two rooms on one Wi-Fi', async () => {
  const Socket = fakeRelay(), seen = { A: [], B: [], C: [] };
  const hosts = {
    A: relayHost('ROOMA1', (l) => l.on('data', (m) => seen.A.push(m.name)), opts(Socket)),
    B: relayHost('ROOMB2', (l) => l.on('data', (m) => seen.B.push(m.name)), opts(Socket)),
    C: relayHost('ROOMC3', (l) => l.on('data', (m) => seen.C.push(m.name)), opts(Socket)),
  };
  await tick();
  const phones = [
    ['ROOMA1', 'Ann'], ['ROOMA1', 'Bea'], ['ROOMA1', 'Cal'],
    ['ROOMB2', 'Dee'], ['ROOMC3', 'Eve'],
  ].map(([code, name]) => {
    const p = relayJoin(code, { role: 'phone', id: name, ip: '203.0.113.7' }, () => assert.fail(name), opts(Socket));
    p.on('open', () => p.send({ t: 'hello', name }));
    return p;
  });
  await tick(); await tick();
  assert.deepEqual(seen, { A: ['Ann', 'Bea', 'Cal'], B: ['Dee'], C: ['Eve'] });
  for (const p of phones) p.close();
  for (const h of Object.values(hosts)) h.close();
});

test('a phone that drops mid-game comes back in the same slot, and another room never gets it', () => {
  const rooms = {
    A: rules.createGame([]),
    B: rules.createGame([]),
  };
  for (const [id, name] of [['ann', 'Ann'], ['bea', 'Bea'], ['cal', 'Cal']]) sit.golfAdd(rooms.A, { id, name, color: '#fff' });
  sit.golfAdd(rooms.B, { id: 'dee', name: 'Dee', color: '#000' });
  sit.startGolfRound(rooms.A, 'lake');
  sit.startGolfRound(rooms.B, 'lake');
  const slot = rooms.A.players.findIndex((p) => p.id === 'bea');
  sit.golfConnect(rooms.A, 'bea', false);
  assert.equal(rooms.A.players[slot].connected, false);
  sit.golfAdd(rooms.A, { id: 'bea', name: 'Bea' });
  assert.equal(rooms.A.players.findIndex((p) => p.id === 'bea'), slot);
  assert.equal(rooms.A.players.filter((p) => p.id === 'bea').length, 1);
  assert.equal(rooms.A.players[slot].connected, true);
  assert.deepEqual(rooms.B.players.map((p) => p.id), ['dee']);
});

test('a host screen that comes back keeps its own people by the screen they joined, not by IP', () => {
  const wifi = new Set(['198.51.100.9']);
  const screens = [{ key: 'aaa', net: wifi }, { key: 'bbb', net: wifi }, { key: 'ccc', net: new Set(['203.0.113.4']) }];
  const players = [
    { id: 'ann', at: 'aaa', net: wifi }, { id: 'bea', at: 'aaa', net: wifi }, { id: 'cal', at: 'aaa', net: wifi },
    { id: 'dee', at: 'bbb', net: wifi }, { id: 'eve', at: 'ccc', net: new Set(['203.0.113.4']) },
  ];
  const homes = homesFor(players, screens, 'aaa');
  assert.deepEqual([...peopleHere(homes, 'aaa', players.map((p) => p.id))], ['ann', 'bea', 'cal']);
  assert.deepEqual([...peopleHere(homes, 'bbb', players.map((p) => p.id))], ['dee']);
  assert.deepEqual([...peopleHere(homes, 'ccc', players.map((p) => p.id))], ['eve']);
  const again = homesFor(players.map((p) => ({ ...p })), screens, 'aaa');
  assert.deepEqual(again, homes);
});
