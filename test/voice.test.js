import test from 'node:test';
import assert from 'node:assert/strict';
import { STUN, TURN, iceServers, peerOptions } from '../js/ice.js';
import { createVoice, micAllowed, micRefused, turnOff, pressTalk, releaseTalk, musicLevel, VOICE_DUCK, DENIED, createTalkers, homesOf, sameHome } from '../js/voice.js';

test('STUN comes first, and the relay follows only when one is set up', () => {
  assert.deepEqual(iceServers(), [...STUN, ...TURN]);
  assert.ok(STUN.length > 0);
  assert.ok(STUN.every((s) => [].concat(s.urls).every((u) => u.startsWith('stun:'))));
  const relay = { urls: ['turn:relay.example:3478', 'turns:relay.example:443'], username: 'u', credential: 'p' };
  const list = iceServers(STUN, [relay]);
  assert.deepEqual(list.slice(0, STUN.length), STUN);
  assert.deepEqual(list.at(-1), relay);
});

test('a relay entry without a login, or that is not a relay, is left out', () => {
  const bad = [{ urls: 'turn:relay.example:3478' }, { urls: 'stun:stun.example:3478', username: 'u', credential: 'p' }, null];
  assert.deepEqual(iceServers(STUN, bad), STUN);
  assert.deepEqual(iceServers(STUN, 'nonsense'), STUN);
});

test('the connection settings carry the ice servers', () => {
  assert.deepEqual(peerOptions().config.iceServers, iceServers());
});

test('voice chat is off by default, and holding does nothing while it is off', () => {
  const s = createVoice();
  assert.equal(s.on, false);
  assert.equal(s.talking, false);
  assert.equal(pressTalk(s).talking, false);
});

test('voice chat turns on only once the microphone is allowed', () => {
  const on = micAllowed(createVoice());
  assert.equal(on.on, true);
  const refused = micRefused(createVoice());
  assert.equal(refused.on, false);
  assert.equal(refused.problem, DENIED);
  assert.equal(turnOff(on).on, false);
});

test('hold to talk starts on press and stops on release', () => {
  const on = micAllowed(createVoice());
  const held = pressTalk(on);
  assert.equal(held.talking, true);
  assert.equal(pressTalk(held), held);
  const released = releaseTalk(held);
  assert.equal(released.talking, false);
  assert.equal(released.on, true);
  assert.equal(turnOff(held).talking, false);
});

test('the music gets quieter while anyone is talking, and normal again after', () => {
  assert.equal(musicLevel(0), 1);
  assert.equal(musicLevel(1), VOICE_DUCK);
  assert.equal(musicLevel(3), VOICE_DUCK);
  assert.ok(VOICE_DUCK > 0 && VOICE_DUCK < 1);
  const t = createTalkers();
  t.set('a', true); t.set('b', true);
  assert.equal(musicLevel(t.size), VOICE_DUCK);
  t.set('a', false);
  assert.equal(t.size, 1);
  t.set('b', false);
  assert.equal(musicLevel(t.size), 1);
});

test('two devices on one Wi-Fi are known by their address on the internet, so nobody hears their own voice', () => {
  const line = (ip, type) => `a=candidate:1 1 udp 1677729535 ${ip} 54321 typ ${type} raddr 0.0.0.0 rport 0\r\n`;
  const phone = homesOf(`v=0\r\n${line('192.168.1.5', 'host')}${line('x-1.local', 'host')}${line('203.0.113.7', 'srflx')}`);
  assert.deepEqual([...phone], ['203.0.113.7']);
  assert.ok(sameHome(phone, homesOf(line('203.0.113.7', 'srflx'))));
  assert.ok(!sameHome(phone, homesOf(line('198.51.100.9', 'srflx'))));
  assert.ok(!sameHome(homesOf(line('192.168.1.5', 'host')), homesOf(line('192.168.1.5', 'host'))), 'every house has a 192.168.1.5');
  assert.ok(!sameHome(homesOf(line('203.0.113.7', 'relay')), phone), 'a relay is nobody’s house');
  assert.ok(sameHome(homesOf(line('2001:db8:1:2:aaaa::1', 'host')), homesOf(line('2001:0db8:1:2:bbbb:0:0:9', 'srflx'))));
  assert.equal(homesOf(undefined).size, 0);
});
