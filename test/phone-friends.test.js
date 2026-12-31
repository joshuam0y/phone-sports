import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { sportById, friendsPick, nameOf } from '../js/catalog.js';

test('the phone finishes drawing the menu alone and with friends', () => {
  const source = readFileSync(new URL('../js/phone-arcade.js', import.meta.url), 'utf8');
  const body = source.slice(source.indexOf('  function paintMenu() {'), source.indexOf('  // ---------- hands ----------'));
  for (const id of ['tennis', 'boxing', 'sword', 'golf', 'karts', 'donkey', 'fishing', 'hunting', 'track']) {
    for (const players of [1, 2]) {
      const sport = sportById(id);
      if (!sport) continue;
      const nodes = new Map();
      const $ = (name) => {
        if (!nodes.has(name)) nodes.set(name, { hidden: false, dataset: { sport: id }, style: {}, firstElementChild: {}, lastElementChild: {}, children: [], querySelector: () => ({}), replaceChildren() {} });
        return nodes.get(name);
      };
      const context = {
        $, sportById, friendsPick, nameOf, menu: { sport: id, mode: sport.modes[0].id },
        state: { phase: 'lobby', leading: true, players, leader: 'Josh' },
        paintTour: () => false, card: { hidden: false, dataset: { sport: id }, style: {}, lastElementChild: {}, querySelector: () => ({}) },
        sheet: {}, text: (v) => v ?? '', iconOf: () => '',
        setText: (node, value) => { node.textContent = value; },
      };
      vm.runInNewContext(body + '\npaintMenu();', context);
      if (players >= 2 && id !== 'karts') {
        const picks = ['golf', 'hunting', 'track', 'volleyball', 'sword', 'airhockey', 'basketball', 'baseball', 'frisbee', 'tennis', 'boxing'].includes(id); // these are chosen by the leader, the rest start in the standard mode
        assert.equal($('pickModes').hidden, !picks, id);
        assert.equal($('setModes').hidden, !picks, id);
      }
      assert.equal(typeof $('start').textContent, 'string', id + ' ' + players);
    }
  }
});
