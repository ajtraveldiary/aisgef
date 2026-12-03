// Copies the files PDF.js loads at run time (character maps for Hindi and other non-Latin fonts,
// the 14 standard PDF fonts, image decoders and colour profiles) into public/pdfjs, so the book
// reader never fetches them from a third-party CDN. Runs before `dev` and `build`.
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const pkgDir = dirname(require.resolve('pdfjs-dist/package.json'));
const { version } = JSON.parse(readFileSync(join(pkgDir, 'package.json'), 'utf8'));
const target = join(process.cwd(), 'public', 'pdfjs');
const stamp = join(target, '.version');

if (existsSync(stamp) && readFileSync(stamp, 'utf8') === version) process.exit(0);
mkdirSync(target, { recursive: true });
for (const dir of ['cmaps', 'standard_fonts', 'wasm', 'iccs']) {
  cpSync(join(pkgDir, dir), join(target, dir), { recursive: true });
}
writeFileSync(stamp, version);
console.log(`Copied PDF.js ${version} assets to public/pdfjs`);
