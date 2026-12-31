// A friend's computer only draws what passes its check. Every sport is played here the way it arrives there:
// if a part of a frame ever has another shape than at the start, that computer would stand still for the rest of the game.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fits, tidy } from '../js/sports/shell.js';
import { rng } from '../js/scene-util.js';
import { CATALOG } from '../js/catalog.js';

const people = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}`, color: '#ff5a36', connected: true, avatar: {}, handed: 'right' }));
const FILES = { basketball: ['basketball', 'createBasketball'], darts: ['darts', 'createDarts'], boxing: ['boxing', 'createBoxing'], karate: ['karate', 'createKarate'], sword: ['sword', 'createSword'], archery: ['archery', 'createArchery'], karts: ['kart', 'createKarts'], donkey: ['donkey', 'createDonkey'], fishing: ['outdoors', 'createOutdoors'], hunting: ['hunt', 'createHunt'], track: ['track', 'createTrack'], airhockey: ['airhockey', 'createAirHockey'], race: ['race', 'createRace'], snow: ['snow', 'createSnow'], wake: ['snow', 'createSnow'], tower: ['tower', 'createTower'], dash: ['dash', 'createDash'], party: ['party', 'createParty'], frisbee: ['frisbee', 'createFrisbee'] };
const shape = (source, key) => { const m = new RegExp(`\\b${key}: (\\{[^}]*\\})`).exec(source); return m ? Function(`return ${m[1]}`)() : {}; };

for (const def of CATALOG) {
  const source = def.file && readFileSync(new URL(`../js/sports/${def.file}.js`, import.meta.url), 'utf8');
  if (!source?.includes('createShell({')) continue;
  test(`a friend's screen accepts all of ${def.name}`, async () => {
    const [file, make] = FILES[def.id] ?? assert.fail(`add ${def.id} here`), create = (await import(`../js/sports/${file}-core.js`))[make];
    const at = source.indexOf('createShell({'), loose = shape(source.slice(at), 'loose'), rows = shape(source.slice(at), 'rows');
    for (const mode of def.modes) for (const n of [1, 2, 5]) {
      const r = rng(n + 7), g = create({ mode: mode.id, players: people(n), random: r, ...(def.id === 'basketball' && { jump: true }) }), far = create({ mode: mode.id, players: people(n), random: rng(1) });
      const own = { ...far.frame(), best: -1, fresh: 0 }, turned = {}, seen = new Set();
      for (let i = 0; i < 2400 && g.phase !== 'over'; i++) {
        if (i % 9 === 0) for (const p of g.players) for (const msg of [{ t: 'button', id: 'done', down: true }, { t: 'leap' }, { t: 'slide', on: r() < 0.9, x: r() * 2 - 1, y: r() * 2 - 1 }, { t: 'aim', x: r() - 0.5, y: r() - 0.5 }, { t: ['shoot', 'throw', 'swing', 'punch', 'cut', 'cast', 'release', 'disc'][Math.floor(r() * 8)], power: 0.4 + r() * 0.6, angle: 0, faceDeg: 0, side: 1 }]) { try { g.input(p.id, msg, 0); } catch { /* not for this sport */ } }
        g.update(1 / 20);
        const s = tidy(JSON.parse(JSON.stringify({ ...g.frame(), best: -1, fresh: 0 }))); seen.add(s.ph);
        if (!fits(s, own, loose, rows)) for (const k of Object.keys(own)) if (!fits({ ...s }, { [k]: own[k] }, loose, rows)) turned[k] = `${s.ph}: ${JSON.stringify(own[k])?.slice(0, 60)} became ${JSON.stringify(s[k])?.slice(0, 60)}`;
      }
      assert.deepEqual(turned, {}, `${def.id} ${mode.id} with ${n}`);
      assert.ok(seen.size, 'something happened');
    }
  });
}

test('a friend\'s screen: karts glide, but places, laps and items stay whole numbers', async () => {
  const { createKarts } = await import('../js/sports/kart-core.js'), { createShell } = await import('../js/sports/shell.js');
  const source = readFileSync(new URL('../js/sports/karts.js', import.meta.url), 'utf8'), rows = shape(source, 'rows'); assert.ok(source.includes('whole: true'));
  const base = { id: 'karts', plain: ['t', 'left', 'k'], lists: ['things'], rows, whole: true, toast() {}, react() {}, hud: () => ({}), phoneState: () => ({}), send() {} };
  const g = createKarts({ mode: 'park', players: people(2), random: rng(3) }), h = createKarts({ mode: 'park', players: people(2) }); let shown;
  const host = createShell({ ...base, g, view: { render() {}, event() {} } }), far = createShell({ ...base, g: h, watching: true, view: { event() {}, render(f) { shown = f; } } }), phases = new Set();
  for (const p of g.players) g.input(p.id, { t: 'button', id: 'done', down: true });
  let glides = 0;
  for (let i = 0; i < 24000 && shown?.ph !== 'over'; i++) {
    host.update(1 / 60); if (i % 3 === 0) far.applySnapshot(JSON.parse(JSON.stringify(host.snapshot()))); far.update(1 / 60); phases.add(shown.ph);
    for (const k of shown.k) { for (const j of [7, 8, 11, 12, 13, 14, 15, 16]) assert.ok(j === 11 || Number.isInteger(k[j]), `number ${j} is ${k[j]}`); if (!Number.isInteger(k[0])) glides++; }
  }
  assert.ok(phases.has('grid') && phases.has('race') && phases.has('over'), [...phases].join()); assert.ok(glides > 1000);
});
