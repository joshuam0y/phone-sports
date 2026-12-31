// Every way to play every sport starts and runs, on the big screen and on a friend's computer. The 3D pictures are replaced by stand-ins.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

// Answers every call and every property with itself.
const empty = `
const any = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? function* () { for (let i = 0; i < 8; i++) yield any; } : k === 'then' ? undefined : any), apply: () => any, construct: () => any, set: () => true });
`;
const any = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? function* () { for (let i = 0; i < 8; i++) yield any; } : k === 'then' ? undefined : any), apply: () => any, construct: () => any, set: () => true });
const saved = globalThis.document;
before(() => { globalThis.document = any; }); // the scoreboard in baseball is HTML
after(() => { if (saved === undefined) delete globalThis.document; else globalThis.document = saved; });
before(() => registerHooks({
  resolve(s, c, next) {
    const scene = c.parentURL?.includes('/js/sports/') && /-scene\.js$/.test(s), stage = /cup-stage\.js$/.test(s);
    if (!scene && !stage) return next(s, c);
    const names = { 'basketball-game-scene': 'createHoopsScene', 'airhockey-scene': 'createAirHockeyScene' }, file = s.split('/').at(-1).slice(0, -3);
    const name = names[file] ?? `create${file.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join('')}`;
    const code = stage ? 'export const withWaiting = (sport) => sport; export const withCup = (sport) => sport;' : `${empty}export const ${name} = () => (${file === 'kart-scene' ? '{ event() {}, render() {}, resize() {}, dispose() {} }' : 'any'});`;
    return { url: 'data:text/javascript,' + encodeURIComponent(code), shortCircuit: true };
  },
}));

const people = ['Josh', 'Mom', 'Dad'].map((name, i) => ({ id: `p${i}`, name, color: ['#e33', '#28e', '#ea0'][i], handed: 'right' }));
const { CATALOG } = await import('../js/catalog.js');
const { wordsHere } = await import('../js/whose.js');
const wire = (v) => JSON.parse(JSON.stringify(v));

for (const sport of CATALOG.filter((s) => s.file)) for (const { id: mode } of sport.modes) test(`${sport.name}, ${mode}: starts and runs for one, two and three people`, async () => {
  const { createSport } = await import(`../js/sports/${sport.file}.js`);
  for (const n of [1, 2, 3]) {
    const make = (more) => createSport({ options: {}, sportId: sport.id, mode, canvas: {}, players: people.slice(0, n).map((p) => ({ ...p })), started: 2, here: () => null, ...more });
    const host = make({}), far = make({ watching: true });
    for (let i = 0; i < 60; i++) { host.update(0.05); far.applySnapshot(wire(host.snapshot())); far.update(0.05); }
    assert.ok(host.hud()); assert.ok(far.hud());
    for (const p of people.slice(0, n)) host.phoneState(p.id);
    assert.equal(host.result(), null, 'not over before it began');
    host.dispose(); far.dispose();
  }
});

for (const sport of CATALOG.filter((s) => s.file)) test(`${sport.name}: a friend's screen never tells them what somebody at another computer has to do`, async () => {
  const { createSport } = await import(`../js/sports/${sport.file}.js`);
  for (const { id: mode } of sport.modes) {
    const at = new Set([1]), make = (more) => createSport({ options: {}, sportId: sport.id, mode, canvas: {}, players: people.slice(0, 2).map((p) => ({ ...p })), started: 2, here: () => null, ...more });
    const host = make({}), far = make({ watching: true, here: () => at });
    for (let i = 0; i < 160; i++) {
      host.update(0.1); far.applySnapshot(wire(host.snapshot())); far.update(0.1);
      const { prompt } = wordsHere(far.hud(), at);
      assert.ok(!/^Josh[:,]/.test(prompt), `${mode}: ${prompt}`);
    }
    host.dispose(); far.dispose();
  }
});
