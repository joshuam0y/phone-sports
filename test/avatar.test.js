import test from 'node:test';
import assert from 'node:assert/strict';
import { AVATAR_OPTIONS, CATEGORIES, COLOR_PARTS, cleanAvatar, randomAvatar } from '../js/avatar.js';
import { dressed } from '../js/avatar.js';
import { headParts, torsoParts, legParts, armParts } from '../js/scene-outfit.js';
import { Character } from '../js/scene-character.js';

// Exactly what version 2.0 could save on a phone.
const OLD = {
  skin: ['#ffdfc4', '#f0c08d', '#d99e6a', '#b97a4b', '#8d5524', '#5c3a21', '#7ec8f0', '#8bd17c'],
  hair: ['none', 'short', 'spiky', 'long', 'bun', 'afro'],
  hairColor: ['#1d1a1a', '#4e2f1c', '#8a5a2b', '#d9b45b', '#b3402a', '#9a9a9a', '#e85aad', '#3d7ff0'],
  hat: ['none', 'cap', 'visor', 'bucket', 'crown'],
  face: ['smile', 'cool', 'determined', 'surprised'],
  glasses: ['none', 'round', 'shades'],
  shirt: ['#e8432e', '#2878e0', '#e39a00', '#8a44cf', '#1f9d55', '#f27ab0', '#f5f5ee', '#22262e', '#19b5b1', '#ff8a3c'],
  pants: ['#2d3a55', '#c8b48a', '#22262e', '#f5f5ee', '#7a3b2e', '#2f6b3f', '#8d95a3', '#d94f70'],
  build: ['small', 'regular', 'tall'],
};
const PLAIN = { beard: 'none', top: 'tee', bottom: 'pants', shoes: 'sneakers', extra: 'none', costume: 'none' };

test('a character saved by version 2.0 loads unchanged', () => {
  for (const [part, options] of Object.entries(OLD)) for (const option of options) {
    const saved = Object.fromEntries(Object.entries(OLD).map(([p, o]) => [p, o.at(-1)]));
    saved[part] = option;
    assert.deepEqual(cleanAvatar(JSON.parse(JSON.stringify(saved))), { ...saved, ...PLAIN });
  }
});

test('anything unknown is replaced and nothing extra survives', () => {
  const standard = cleanAvatar();
  assert.equal(standard.build, 'regular');
  for (const bad of [null, 7, 'x', [], { skin: 'url(evil)', hat: '__proto__', costume: {}, top: ['tee'], extra: 1, evil: '<b>' }]) assert.deepEqual(cleanAvatar(bad), standard);
  const all = randomAvatar(() => 0.9999, { full: true });
  assert.deepEqual(cleanAvatar(all), all);
});

test('shuffle covers everything; uniforms stay possible without it', () => {
  const seen = Object.fromEntries(Object.keys(AVATAR_OPTIONS).map((p) => [p, new Set()]));
  for (let i = 0; i < 4000; i++) for (const [p, v] of Object.entries(randomAvatar(Math.random, { full: true }))) seen[p].add(v);
  for (const [p, options] of Object.entries(AVATAR_OPTIONS)) { assert.deepEqual([...seen[p]].sort(), [...options].sort()); assert.equal(new Set(options).size, options.length); }
  for (let i = 0; i < 50; i++) assert.equal(randomAvatar().costume, 'none');
});

test('every part is in one category', () => {
  assert.deepEqual(CATEGORIES.flatMap((c) => c.parts).sort(), Object.keys(AVATAR_OPTIONS).sort());
  for (const p of COLOR_PARTS) for (const c of AVATAR_OPTIONS[p]) assert.match(c, p === 'shirt' ? /^(#[0-9a-f]{6}|mine)$/ : /^#[0-9a-f]{6}$/);
});

test('every outfit can be drawn, at a sensible size', () => {
  const base = cleanAvatar();
  const check = (av) => {
    const list = [headParts(av, '#e8432e'), torsoParts(av, '#e8432e', 1), legParts(av, '#e8432e', 1), ...armParts(av, '#e8432e', 1, 0.36)];
    let points = 0;
    for (const parts of list) {
      assert.ok(parts.length);
      for (const [geo, color] of parts) {
        assert.ok(color);
        const { array } = geo.attributes.position;
        points += geo.index ? geo.index.count : array.length / 3;
        for (const v of array) assert.ok(Number.isFinite(v) && Math.abs(v) < 1.3, `${JSON.stringify(av)} ${v}`);
      }
    }
    assert.ok(points / 3 < 34000, `${JSON.stringify(av)} has ${points / 3} triangles`);
  };
  for (const [part, options] of Object.entries(AVATAR_OPTIONS)) if (!COLOR_PARTS.includes(part)) for (const o of options) check({ ...base, hair: 'short', [part]: o });
  for (const hat of AVATAR_OPTIONS.hat) for (const hair of AVATAR_OPTIONS.hair) check({ ...base, hat, hair, extra: 'headphones' });
});

test('nobody picked a shirt: everybody wears the colour of their own name; a picked colour stays', () => {
  const plain = cleanAvatar({ skin: '#f0c08d' });
  assert.deepEqual([dressed(plain, '#2878e0').shirt, dressed(plain, '#28a078').shirt], ['#2878e0', '#28a078']);
  assert.equal(dressed(cleanAvatar({ shirt: '#e8432e' }), '#2878e0').shirt, '#e8432e');
});

test('even somebody who wears the heaviest of everything stays light enough for a slow computer', () => {
  const who = new Character({ ...cleanAvatar(), hair: 'braids', hat: 'flowers', face: 'shy', glasses: 'stripes', beard: 'long beard', top: 'holiday', bottom: 'track', shoes: 'bunny', extra: 'guitar' });
  assert.ok(who.triangles < 13000, String(who.triangles));
  const plain = new Character(cleanAvatar());
  assert.ok(plain.triangles > 4000 && plain.triangles < 7000, String(plain.triangles)); // everybody else keeps every curve
});
