// Somebody new in every sport that lets them in, on two computers: the big screen, and a friend's computer that only gets its pictures.
// The real sport files, without their 3D scenes.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

// Answers every call and every property with itself.
const empty = `
const any = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? function* () {} : k === 'then' ? undefined : any), apply: () => any, construct: () => any, set: () => true });
`;
const any = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? function* () {} : k === 'then' ? undefined : any), apply: () => any, construct: () => any, set: () => true });
const saved = globalThis.document;
before(() => { globalThis.document = any; }); // the scoreboard in baseball is HTML
after(() => { if (saved === undefined) delete globalThis.document; else globalThis.document = saved; });
before(() => registerHooks({
  resolve(s, c, next) {
    const scene = c.parentURL?.includes('/js/sports/') && /-scene\.js$/.test(s), stage = /cup-stage\.js$/.test(s);
    if (!scene && !stage) return next(s, c);
    const names = { 'basketball-game-scene': 'createHoopsScene' }, file = s.split('/').at(-1).slice(0, -3);
    const name = names[file] ?? `create${file.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join('')}`;
    const code = stage ? 'export const withWaiting = (sport) => sport; export const withCup = (sport) => sport;' : `${empty}export const ${name} = () => any;`;
    return { url: 'data:text/javascript,' + encodeURIComponent(code), shortCircuit: true };
  },
}));

const people = ['Josh', 'Mom', 'Dad'].map((name, i) => ({ id: `p${i}`, name, color: ['#e33', '#28e', '#ea0'][i], handed: 'right' }));
const wire = (v) => JSON.parse(JSON.stringify(v));
const list = [['darts', 'party'], ['darts', '301'], ['archery', 'six'], ['bowling', 'full'], ['bowling', 'short'], ['baseball', 'derby'], ['donkey', undefined], ['hunt', 'points'], ['hunt', 'team'],
  ['outdoors', 'fish'], ['frisbee', 'rings'], ['frisbee', 'course'], ['basketball', 'racks'], ['sword', 'slice'], ['sword', 'crowd']];

for (const [file, mode] of list) test(`${file} ${mode ?? ''}: a friend's computer shows the new one with the same scores`, async () => {
  const { createSport, SPORTS } = await import(`../js/sports/${file}.js`), sportId = SPORTS[0].id;
  const make = (players, more) => createSport({ options: {}, sportId, mode: mode ?? SPORTS[0].modes[0].id, canvas: {}, players: players.map((p) => ({ ...p })), started: 2, here: () => null, ...more });
  let host = make(people.slice(0, 2)), far = make(people.slice(0, 2), { watching: true }), t = 0, r = false;
  const step = () => { host.update(0.05); far.applySnapshot(wire(host.snapshot())); far.update(0.05); t += 0.05; };
  while ((r = host.join({ ...people[2] })) === false && t < 600) step();
  assert.equal(r, true, `let in within ${t} s`);
  host = make(people, { game: host.game }); far = make(people, { watching: true });
  for (let i = 0; i < 40; i++) step();
  for (let i = 0; i < 10; i++) { far.applySnapshot(wire(host.snapshot())); far.update(0.05); }
  const names = (s) => s.hud().scores.map((q) => [q.name, q.text]);
  assert.deepEqual(names(far), names(host)); assert.ok(names(far).some(([name]) => name === 'Dad'), JSON.stringify(names(far)));
  assert.equal(far.hud().title, host.hud().title);
});
