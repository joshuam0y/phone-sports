// Only the tests that can notice a change: those that import a changed file, however indirectly, or read it as text.
// node tools/quick-test.mjs [--list] [files...]   Without files: everything that differs from origin/main.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';

const args = process.argv.slice(2), list = args.includes('--list'), named = args.filter((a) => a !== '--list');
const git = (...a) => execFileSync('git', a, { encoding: 'utf8' }).split('\n').filter(Boolean);
const changed = new Set((named.length ? named : [...git('diff', '--name-only', 'origin/main'), ...git('ls-files', '--others', '--exclude-standard')]).map(normalize));
const text = (f) => (existsSync(f) ? readFileSync(f, 'utf8') : '');
/** Everything a file imports, all the way down. */
function reach(file, seen = new Set()) {
  if (seen.has(file)) return seen;
  seen.add(file);
  if (/\.m?js$/.test(file)) for (const [, to] of text(file).matchAll(/(?:from|import)\s*\(?\s*['"](\.{1,2}\/[^'"?]+)/g)) reach(normalize(join(dirname(file), to)), seen);
  return seen;
}
const tests = readdirSync('test').filter((f) => f.endsWith('.test.js')).map((f) => `test/${f}`).filter((t) => {
  if ([...reach(t)].some((f) => changed.has(f))) return true;
  const words = text(t);
  if (/readdirSync|import\(/.test(words)) return true; // looks at files it does not name
  return [...changed].some((f) => words.includes(f.split('/').pop()));
});
console.log(`${changed.size} changed files, ${tests.length} test files`);
if (list) console.log(tests.join('\n'));
else if (tests.length) process.exit(spawnSync(process.execPath, ['--test', '--test-reporter=dot', '--test-concurrency=3', ...tests], { stdio: 'inherit' }).status ?? 1);
