// The awards at the end of a tournament: one for everybody, and every number is real.
import test from 'node:test';
import assert from 'node:assert/strict';
import { awardsFor, claims, gameLog, soloAward, valueOf } from '../js/awards.js';
import { cleanRecords, createRecords } from '../js/records.js';
import { actionFor, cleanView, createTour, helpFor, nextSport, scoreTour, standings, tourView } from '../js/tournament.js';

const people = (n, points = []) => Array.from({ length: n }, (_, i) => ({ id: 'id' + i, name: 'P' + i, color: '#ff5a36', avatar: {}, points: points[i] ?? 0 }));
const stats = (labels, ...rows) => ({ labels, rows: rows.map((values, i) => ({ id: 'id' + i, values })) });

test('values are read from what the tables show', () => {
  assert.deepEqual(['7 of 9', '0:42', '1:05.5', '410 ft', '75%', '12.5 kg', 'none', ''].map(valueOf), [7, 42, 65.5, 410, 75, 12.5, null, null]);
});

test('one award for everybody from one to eight, no title twice, the winner last', () => {
  for (let n = 2; n <= 8; n++) {
    const ps = people(n, [9, 8, 7, 5, 4, 3, 2, 0]), order = ps.map((p) => [p.id]);
    const list = awardsFor([gameLog('golf', order, null), gameLog('tennis', order, null), gameLog('karts', order, null)], ps);
    assert.deepEqual(list.map((a) => a.id), ps.map((p) => p.id).reverse());
    assert.equal(new Set(list.map((a) => a.title)).size, n);
    for (const a of list) { assert.ok(a.title && a.words, JSON.stringify(a)); assert.doesNotMatch(a.words, /undefined|NaN|null/); }
  }
  assert.equal(awardsFor([], people(3)).length, 3);
});

test('the numbers are the ones of the games, and only the one alone on top gets them', () => {
  const log = [
    gameLog('sword', [['id1'], ['id0'], ['id2']], stats(['Combos', 'Blocks', 'Hits taken'], ['2', '4', '9'], ['5', '4', '1'], ['0', '1', '3'])),
    gameLog('karts', [['id2'], ['id1'], ['id0']], stats(['Best lap'], ['0:51'], ['0:48'], ['0:44'])),
  ];
  const all = claims(log, people(3, [3, 5, 4])), of = (title) => all.filter((c) => c.title === title);
  assert.deepEqual(of('Best combo').map((c) => [c.id, c.words]), [['id1', '5 combos in Swordplay']]);
  assert.equal(of('Best wall').length, 0, 'a tie has no best');
  assert.deepEqual(of('Fastest lap').map((c) => [c.id, c.words]), [['id2', 'A lap in 0:44 in Karts']]);
  assert.ok(!all.some((c) => /taken|9/.test(c.words)), 'nobody hears about a bad number');
  assert.deepEqual(of('Most improved').map((c) => [c.id, c.words]), [['id2', 'From 3rd in Swordplay to 1st in Karts']]);
});

test('one of something is written as one', () => {
  const log = [gameLog('bowling', [['id0'], ['id1']], stats(['Strikes', 'Spares'], ['1', '0'], ['0', '2']))];
  assert.deepEqual(claims(log, people(2)).slice(0, 2).map((c) => c.words), ['1 strike in Bowling', '2 spares in Bowling']);
});

test('a new column of tomorrow is never used by accident', () => {
  assert.equal(claims([gameLog('golf', [], stats(['Times fallen over'], ['9'], ['1']))], people(2)).length, 0);
});

test('last in everything still gets something true and kind', () => {
  const ps = people(3, [9, 6, 0]), order = [['id0'], ['id1'], ['id2']];
  const [last] = awardsFor([gameLog('golf', order, null), gameLog('darts', order, null), gameLog('bowling', order, null)], ps);
  assert.equal(last.id, 'id2'); assert.equal(last.words, 'Played all 3 games'); assert.doesNotMatch(last.title + last.words, /last|worst|3rd/i);
  assert.equal(soloAward([{}, {}, {}], ps[0], 2)[0].words, '3 games played, 2 session bests');
});

test('a tournament that is voted on game by game, and its awards on another computer', () => {
  const ps = people(2), tour = createTour({ sports: [], total: 3, players: ps }), view = () => cleanView(JSON.parse(JSON.stringify(tourView(tour, null, () => 'p0'))));
  assert.equal(actionFor(view()).label, 'Vote for the first game');
  for (const [i, sport] of ['golf', 'darts', 'karts'].entries()) {
    tour.sports.push(sport); if (i) nextSport(tour);
    assert.equal(tour.index, i);
    scoreTour(tour, [['id0'], ['id1']]);
    assert.equal(tour.stage, i < 2 ? 'standings' : 'trophy');
    if (i < 2) assert.equal(actionFor(view()).label, 'Vote for the next game');
  }
  assert.equal(view().total, 3); assert.equal(view().award, null);
  tour.awards = awardsFor([gameLog('golf', [['id0'], ['id1']], null)], standings(tour)); tour.award = 0;
  assert.equal(view().award.name, 'P1'); assert.equal(view().award.of, 2); assert.equal(actionFor(view()).label, 'Next award');
  assert.ok(!JSON.stringify(view()).includes('id1'), 'no real id leaves the computer');
  tour.award = 2;
  assert.equal(view().award, null); assert.equal(actionFor(view()).label, 'Back to the park');
});

test('a little help: only for one who is alone and far behind, one point, and everybody can see it', () => {
  const tour = createTour({ sports: ['golf', 'darts', 'karts', 'tennis'], players: people(3) }), view = () => cleanView(tourView(tour, null, () => 'p0'));
  tour.help = true;
  assert.equal(helpFor(tour), null);
  scoreTour(tour, [['id0'], ['id1'], ['id2']]); // 3 2 1
  assert.equal(view().help, '');
  nextSport(tour); scoreTour(tour, [['id0'], ['id1'], ['id2']]); // 6 4 2
  assert.equal(helpFor(tour), 'id2'); assert.equal(view().help, 'P2');
  nextSport(tour); scoreTour(tour, [['id2'], ['id0'], ['id1']]);
  assert.deepEqual(standings(tour).map((p) => [p.id, p.points]), [['id0', 8], ['id2', 6], ['id1', 5]]);
  const away = createTour({ sports: ['golf', 'darts', 'karts'], players: people(2) }); away.help = true;
  scoreTour(away, [['id0']]); nextSport(away); scoreTour(away, [['id0']]);
  assert.equal(away.players[1].points[1], 0, 'who did not play gets nothing');
});

test('the leaderboard of the room: wins, trophies and records, no real ids, and a new one starts empty', () => {
  const r = createRecords(), ps = people(3);
  assert.equal(r.view(), null);
  r.game('karts', ps, ['id1'], stats(['Best lap', 'Spin-outs'], ['0:51', '4'], ['0:48', '0'], ['', '9']));
  r.game('karts', ps, ['id2'], stats(['Best lap'], ['0:49'], ['0:50'], ['0:52']));
  r.game('archery', ps.slice(0, 1), ['id0'], null); // alone: nobody was beaten
  r.trophy(ps, ['id0']);
  const v = cleanRecords(JSON.parse(JSON.stringify(r.view())));
  assert.deepEqual(v, r.view());
  assert.deepEqual(v.list.map((p) => [p.name, p.wins, p.trophies]), [['P0', 0, 1], ['P1', 1, 0], ['P2', 1, 0]]);
  assert.deepEqual(v.best, [{ sport: 'karts', label: 'Best lap', text: '0:48', name: 'P1' }]);
  assert.ok(!JSON.stringify(v).includes('id'));
  assert.equal(createRecords().view(), null); assert.equal(cleanRecords({ list: 4 }), null);
});
