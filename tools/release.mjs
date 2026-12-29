// node tools/release.mjs 1.5
// Stamps the version into both pages and makes every script and stylesheet URL unique to it,
// so a browser can never mix files from two versions.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

const version = process.argv[2];
if (!/^\d+\.\d+(\.\d+)?$/.test(version ?? '')) throw new Error('Give a version, for example: node tools/release.mjs 1.5');
const root = new URL('../', import.meta.url);
const scripts = ['js/', 'js/sports/', 'vendor/'].flatMap((dir) => {
  try { return readdirSync(new URL(dir, root)).filter((f) => f.endsWith('.js')).map((f) => `./${dir}${f}`); } catch { return []; }
});
const imports = Object.fromEntries(scripts.map((path) => [path, `${path}?v=${version}`]));
const block = `<!-- release -->\n<meta name="version" content="${version}">\n<script type="importmap">${JSON.stringify({ imports })}</script>\n<!-- /release -->`;
for (const page of ['index.html', 'phone.html']) {
  const url = new URL(page, root);
  let html = readFileSync(url, 'utf8');
  html = html.includes('<!-- release -->')
    ? html.replace(/<!-- release -->[\s\S]*?<!-- \/release -->/, block)
    : html.replace(/(<meta name="viewport"[^>]*>)/, `$1\n${block}`);
  html = html.replace(/(["'])((?:css|js|vendor)\/[\w./-]+\.(?:css|js))(?:\?v=[\d.]+)?\1/g, `$1$2?v=${version}$1`);
  writeFileSync(url, html);
}
writeFileSync(new URL('version.json', root), `${JSON.stringify({ version })}\n`);
console.log(`Stamped ${version} on ${scripts.length} scripts`);
