import test from 'node:test';
import assert from 'node:assert/strict';
import { homesFor, peopleHere, cleanHomes, loudness, cleanAt } from '../js/homes.js';

test('the scanned screen says where somebody sits; a typed code belongs to the host, never to a network', () => {
  const screens = [{ key: 'aaa' }, { key: 'bbb' }, { key: 'ccc' }];
  const homes = homesFor([
    { id: 'josh', at: 'aaa' }, { id: 'dad', at: 'ccc' },
    { id: 'dennis', at: '' }, { id: 'old', at: 'zzz' },
  ], screens, 'aaa');
  assert.deepEqual(homes, { josh: ['aaa'], dad: ['ccc'], dennis: ['aaa'], old: ['aaa'] });
});

test('two computers on the same Wi-Fi never share a phone: only the screen that was joined counts', () => {
  const screens = [{ key: 'aaa', net: new Set(['1.1.1.1']) }, { key: 'bbb', net: new Set(['1.1.1.1']) }];
  const homes = homesFor([
    { id: 'ann', at: 'aaa', net: new Set(['1.1.1.1']) },
    { id: 'dee', at: 'bbb', net: new Set(['1.1.1.1']) },
    { id: 'eve', at: '', net: new Set(['9.9.9.9']) },
  ], screens, 'aaa');
  assert.deepEqual(homes, { ann: ['aaa'], dee: ['bbb'], eve: ['aaa'] });
  assert.deepEqual([...peopleHere(homes, 'aaa', ['ann', 'dee', 'eve'])], ['ann', 'eve']);
  assert.deepEqual([...peopleHere(homes, 'bbb', ['ann', 'dee', 'eve'])], ['dee']);
});

test('a forwarded QR still belongs to the computer whose code was scanned', () => {
  const screens = [{ key: 'aaa' }, { key: 'bbb' }];
  assert.deepEqual(homesFor([{ id: 'josh', at: 'aaa' }, { id: 'ethan', at: 'aaa' }], screens, 'aaa').ethan, ['aaa']);
});

test('one picture per computer only when some people sit elsewhere', () => {
  const homes = { a: ['x'], b: ['y'], c: ['x'] };
  assert.deepEqual([...peopleHere(homes, 'x', ['a', 'b', 'c'])], ['a', 'c']);
  assert.deepEqual([...peopleHere(homes, 'x', ['a', 'c'])], ['a', 'c'], 'everybody is here: still only these people');
  assert.deepEqual([...peopleHere(homes, 'tv', ['a', 'b', 'c'])], [], 'nobody is here: this screen shows nobody else');
  assert.equal(peopleHere({}, 'x', ['a', 'b']), null);
});

test('what another computer says about places is cleaned', () => {
  assert.deepEqual(cleanHomes({ p0: ['abc', '<b>', 7], p9: ['abc'], p1: 'abc' }), { p0: ['abc'] });
  assert.deepEqual(cleanHomes(null), {});
  assert.equal(cleanAt('ab'), '');
  assert.equal(cleanAt('ayf'), 'ayf');
});

test('in the park a voice is full close by, soft far away, and never quite gone', () => {
  const spots = { me: { x: 0, z: 0 }, near: { x: 3, z: 0 }, mid: { x: 15, z: 0 }, far: { x: 45, z: 20 }, dad: { x: 44, z: 20 } };
  assert.equal(loudness('near', ['me'], spots), 1);
  const mid = loudness('mid', ['me'], spots), far = loudness('far', ['me'], spots);
  assert.ok(mid < 1 && mid > far && far > 0.05, `${mid} ${far}`);
  assert.equal(loudness('far', ['me', 'dad'], spots), 1, 'whoever here is nearest counts');
  assert.equal(loudness('gone', ['me'], spots), 1, 'without a place everybody is heard');
});
