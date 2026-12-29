import test from 'node:test';
import assert from 'node:assert/strict';
import { createPartyPad } from '../js/phone-party.js';

function padWith(menu) {
  const nodes = new Map();
  const node = () => ({ hidden: false, textContent: '', dataset: {}, style: { setProperty() {} }, addEventListener() {} });
  const pad = node();
  const ring = node(); ring.firstElementChild = node();
  nodes.set('#ppRing', ring);
  pad.querySelector = (id) => { if (!nodes.has(id)) nodes.set(id, node()); return nodes.get(id); };
  const doc = globalThis.document;
  globalThis.document = { body: { append() {} } };
  let left = 0;
  try {
    const party = createPartyPad({ make: () => pad, sound: { tone() {} }, leave: () => { left++; }, menu });
    return { party, pad, click: () => pad.querySelector('#ppLeave').onclick(), left: () => left };
  } finally { globalThis.document = doc; }
}
const view = { icon: 'pin', big: 'Look!', small: '', color: '#3a2f7d' };

test('party games: the leader opens End game with one Menu tap, and Back returns to the game', () => {
  let opened = 0;
  const w = padWith(() => { opened++; return true; });
  w.party.paint(view, true);
  w.click();
  assert.equal(opened, 1);
  w.party.paint(null, true); // the menu covers the game
  assert.equal(w.party.open, false);
  w.party.paint(view, true);
  assert.equal(w.party.open, true);
  assert.equal(w.left(), 0);
});

test('party games: other players still reach the other controls', () => {
  const w = padWith(() => false);
  w.party.paint(view, true);
  w.click();
  assert.equal(w.party.open, false);
  assert.equal(w.left(), 1);
  w.party.back(); w.party.paint(view, true);
  assert.equal(w.party.open, true);
});
