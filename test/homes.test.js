import test from 'node:test';
import assert from 'node:assert/strict';
import { homesFor, peopleHere, cleanHomes, loudness } from '../js/homes.js';

const net = (...a) => new Set(a);

test('the scanned code says which computer somebody sits at; a typed code goes by the Wi-Fi', () => {
  const screens = [{ key: 'aaa', net: net('1.1.1.1') }, { key: 'bbb', net: net('2.2.2.2') }, { key: 'ccc', net: net('1.1.1.1') }];
  const homes = homesFor([
    { id: 'josh', at: 'aaa', net: net('1.1.1.1') }, { id: 'dad', at: 'ccc', net: net('1.1.1.1') },
    { id: 'dennis', at: '', net: net('2.2.2.2') }, { id: 'old', at: 'zzz', net: net() },
  ], screens);
  assert.deepEqual(homes, { josh: ['aaa'], dad: ['ccc'], dennis: ['bbb'], old: [] });
});

test('a code that was sent on to a friend in another house does not put them at this computer', () => {
  const screens = [{ key: 'aaa', net: net('1.1.1.1') }, { key: 'bbb', net: net('2.2.2.2') }], josh = { id: 'josh', at: 'aaa', net: net('1.1.1.1') };
  const at = (ethan) => homesFor([josh, { id: 'ethan', at: 'aaa', ...ethan }], screens).ethan;
  assert.deepEqual(at({ net: net('2.2.2.2') }), ['bbb'], 'on the Wi-Fi of the other computer');
  assert.deepEqual(at({ net: net('9.9.9.9') }), ['aaa'], 'mobile data in the same room: what was scanned counts');
  assert.deepEqual(at({ net: net() }), ['aaa']);
  assert.deepEqual(at({ at: '', net: net('9.9.9.9') }), ['bbb'], 'mobile data and a typed code: the computer without anybody');
  assert.deepEqual(homesFor([{ id: 'josh', at: '', net: net() }], screens).josh, [], 'nobody is known: nothing to go by');
});

test('one picture per computer only when some people sit elsewhere', () => {
  const homes = { a: ['x'], b: ['y'], c: ['x'] };
  assert.deepEqual([...peopleHere(homes, 'x', ['a', 'b', 'c'])], ['a', 'c']);
  assert.equal(peopleHere(homes, 'x', ['a', 'c']), null, 'everybody is here: split the screen as always');
  assert.equal(peopleHere(homes, 'tv', ['a', 'b', 'c']), null, 'nobody is here: this screen shows everybody');
  assert.equal(peopleHere({}, 'x', ['a', 'b']), null);
});

test('what another computer says about places is cleaned', () => {
  assert.deepEqual(cleanHomes({ p0: ['abc', '<b>', 7], p9: ['abc'], p1: 'abc' }), { p0: ['abc'] });
  assert.deepEqual(cleanHomes(null), {});
});

test('in the park a voice is full close by, soft far away, and never quite gone', () => {
  const spots = { me: { x: 0, z: 0 }, near: { x: 3, z: 0 }, mid: { x: 15, z: 0 }, far: { x: 45, z: 20 }, dad: { x: 44, z: 20 } };
  assert.equal(loudness('near', ['me'], spots), 1);
  const mid = loudness('mid', ['me'], spots), far = loudness('far', ['me'], spots);
  assert.ok(mid < 1 && mid > far && far > 0.05, `${mid} ${far}`);
  assert.equal(loudness('far', ['me', 'dad'], spots), 1, 'whoever here is nearest counts');
  assert.equal(loudness('gone', ['me'], spots), 1, 'without a place everybody is heard');
});
