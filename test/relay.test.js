import test from 'node:test';
import assert from 'node:assert/strict';
import { relayHost, relayJoin } from '../js/relay.js';

// A stand-in for the relay at joshuamoy.com, with the same lines.
function fakeRelay() {
  let host = null, next = 1;
  const guests = new Map();
  return class Socket {
    constructor(url) {
      this.url = url; this.readyState = 0; this.bufferedAmount = 0;
      const about = new URL(url).searchParams.get('about');
      queueMicrotask(() => {
        this.readyState = 1; this.onopen?.();
        if (about === null) { host = this; return; }
        if (!host) return this.end(4404);
        this.n = next++; guests.set(this.n, this);
        host.onmessage({ data: `+${this.n}|${about}` }); this.onmessage({ data: 'open' });
      });
    }
    send(text) {
      if (this !== host) return host.onmessage({ data: `${this.n}|${text}` });
      if (text === 'ping') return this.onmessage({ data: 'pong' });
      const [, bye, n, , body] = text.match(/^(-?)(\d+)(\|([\s\S]*))?$/);
      const guest = guests.get(+n);
      if (bye) guest?.end(4000); else guest?.onmessage({ data: body });
    }
    end(code) { if (this.readyState === 3) return; this.readyState = 3; if (guests.delete(this.n)) host?.onmessage({ data: `-${this.n}` }); this.onclose?.({ code }); }
    close() { this.end(1000); }
  };
}
const tick = () => new Promise((r) => setTimeout(r, 5));
const opts = (Socket) => ({ Socket, url: 'wss://relay.test/', key: 'a'.repeat(32) });

test('a phone and the big screen talk both ways through the relay', async () => {
  const Socket = fakeRelay(), atHost = [], atPhone = [], ends = [];
  let link;
  const host = relayHost('ABC123', (l) => { link = l; l.on('open', () => atHost.push('open')); l.on('data', (m) => atHost.push(m)); l.on('close', () => ends.push('host')); }, opts(Socket));
  await tick();
  const phone = relayJoin('ABC123', { role: 'phone', id: 'dad' }, () => assert.fail('should get in'), opts(Socket));
  phone.on('open', () => phone.send({ t: 'hello', name: 'Dad | 1' }));
  phone.on('data', (m) => atPhone.push(m));
  phone.on('close', () => ends.push('phone'));
  await tick();
  assert.deepEqual(link.metadata, { role: 'phone', id: 'dad' });
  assert.deepEqual(atHost, ['open', { t: 'hello', name: 'Dad | 1' }]);
  link.send({ t: 'you' });
  assert.deepEqual(atPhone, [{ t: 'you' }]);
  phone.close();
  await tick();
  assert.deepEqual(ends.sort(), ['host', 'phone']);
  host.close();
});

test('two phones do not hear each other, and hanging up on one keeps the other', async () => {
  const Socket = fakeRelay(), links = [], heard = [[], []];
  const host = relayHost('ABC123', (l) => links.push(l), opts(Socket));
  await tick();
  const phones = [0, 1].map((i) => { const p = relayJoin('ABC123', { id: i }, () => {}, opts(Socket)); p.on('data', (m) => heard[i].push(m)); return p; });
  await tick();
  links[0].send(1); links[1].send(2);
  links[0].close();
  await tick();
  links[1].send(3);
  assert.deepEqual(heard, [[1], [2, 3]]);
  assert.ok(!phones[0].open && phones[1].open);
  host.close();
});

test('no big screen under this code, or no relay at all, is said once', async () => {
  const said = [];
  relayJoin('NOBODY', {}, (r) => said.push(r), opts(fakeRelay()));
  relayJoin('NOBODY', {}, (r) => said.push(r), opts(class { constructor() { throw new Error('blocked'); } }));
  await tick();
  assert.deepEqual(said.sort(), ['not-found', 'relay']);
});
