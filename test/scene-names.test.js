// A scene that names a value like a helper it also calls stops the whole game (a left-handed pitcher did that to baseball).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

test('no scene hides a helper it calls behind a value with the same name', () => {
  const dir = new URL('../js/sports/', import.meta.url), wrong = [];
  for (const file of readdirSync(dir).filter((f) => /scene.*\.js$/.test(f))) {
    const source = readFileSync(new URL(file, dir), 'utf8');
    const names = [...source.matchAll(/import\s*\{([^}]*)\}/g)].flatMap((m) => m[1].split(',').map((n) => n.trim().split(' as ').pop()).filter(Boolean));
    for (const n of names) if (new RegExp(`(?<![.\\w])${n}\\(`).test(source) && new RegExp(`(?:const|let|,)\\s+${n}\\s*=(?![=>])`).test(source)) wrong.push(`${file}: ${n}`);
  }
  assert.deepEqual(wrong, []);
});
