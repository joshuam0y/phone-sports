import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../js/sports/rally-core.js';
import { rng } from '../js/scene-util.js';

const make = (sportId, mode = 'versus', rules = null) => R.createMatch({
  sportId, mode, rules, random: rng(3),
  players: Array.from({ length: mode === 'doubles' ? 4 : 2 }, (_, i) => ({ id: 'h' + i, name: 'Player ' + i, connected: true })),
});

function point(m, team) {
  R.awardPoint(m, team);
  assert.equal(m.phase, 'point');
  if (m.winner !== null) return;
  const watcher = make(m.sportId, m.mode, m.rules);
  R.unpack(watcher, JSON.parse(JSON.stringify(R.pack(m))));
  assert.deepEqual(R.serveWords(watcher), R.serveWords(m));
  const said = R.serveWords(m, m.nextServer);
  assert.ok(said.why.length);
  for (let i = 0; i < 300 && m.phase === 'point'; i++) R.step(m, 1 / 60);
  assert.equal(m.phase, 'serve');
  assert.equal(m.nextServer, m.server, 'the announced server is the next server');
}

test('tennis keeps one server for the whole game and changes after each game', () => {
  for (const mode of ['versus', 'doubles']) {
    const m = make('tennis', mode, { games: 5 });
    for (let game = 0; game < 4; game++) {
      const server = game % m.players.length;
      for (const team of [1, 0, 1, 0, 1, 0, 1, 1]) {
        assert.equal(m.server, server);
        assert.equal(R.serveWords(m, server).title, 'Your serve: this whole game');
        point(m, team);
        if (m.games[0] + m.games[1] > game) break;
      }
      assert.equal(m.games[1], game + 1);
      assert.equal(m.server, (game + 1) % m.players.length);
      assert.match(R.serveWords(m).why, /New game/);
    }
  }
});

test('badminton and pickleball give the next serve to the side that won the rally', () => {
  for (const sport of ['badminton', 'pickleball']) for (const mode of ['versus', 'doubles']) {
    const m = make(sport, mode, { target: 99 });
    for (const team of [0, 1, 1, 0, 1, 0, 0, 1]) {
      R.awardPoint(m, team);
      assert.equal(m.players[m.nextServer].team, team);
      const words = R.serveWords(m);
      assert.match(words.why, sport === 'badminton' ? /wins the rally/ : /serving side/);
      for (let i = 0; i < 300 && m.phase === 'point'; i++) R.step(m, 1 / 60);
      assert.equal(m.server % 2, team);
      assert.equal(m.server, m.nextServer);
    }
  }
  const m = make('pickleball');
  point(m, 1);
  assert.match(R.serveWords(m).why, /serving side lost/);
  point(m, 1);
  assert.match(R.serveWords(m).why, /serving side won/);
});

test('table tennis changes serve every two points and every point when both sides are one from winning', () => {
  for (const mode of ['versus', 'doubles']) {
    const m = make('tabletennis', mode, { target: 11 });
    const seats = () => m.players.length;
    for (let i = 0; i < 20; i++) {
      assert.equal(m.server, Math.floor(i / 2) % seats());
      point(m, i % 2);
    }
    assert.deepEqual(m.score, [10, 10]);
    for (let i = 0; i < 4; i++) {
      const before = m.server;
      assert.match(R.serveWords(m).why, /10-10.*every point/);
      point(m, i % 2);
      assert.equal(m.server, (before + 1) % seats());
    }
  }
  const short = make('tabletennis');
  for (let i = 0; i < 12; i++) point(short, i % 2);
  assert.deepEqual(short.score, [6, 6]);
  const before = short.server;
  point(short, 0);
  assert.notEqual(short.server, before);
});

test('announcing the next server does not move players early', () => {
  for (const sportId of Object.keys(R.SPORT)) {
    const m = make(sportId, 'doubles');
    const before = JSON.stringify(m.players);
    R.awardPoint(m, 1);
    assert.equal(JSON.stringify(m.players), before);
  }
});

test('the phone gets the score alone, and who serves next as its own small line', async () => {
  const { readFileSync } = await import('node:fs');
  const game = readFileSync(new URL('../js/sports/rally.js', import.meta.url), 'utf8'), middle = readFileSync(new URL('../js/arcade.js', import.meta.url), 'utf8'), phone = readFileSync(new URL('../js/phone-arcade.js', import.meta.url), 'utf8');
  assert.match(game, /out\.note = serving\.why/); assert.doesNotMatch(game, /out\.status = out\.status \+/);
  assert.match(middle, /status, note, buttons/); assert.match(middle, /note && !replay && \{ note \}/); // the list of what goes to the phone
  assert.match(phone, /\$\('acNote'\), .*play\?\.note/);
});
