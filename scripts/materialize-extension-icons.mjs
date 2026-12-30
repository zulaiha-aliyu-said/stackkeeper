// Writes extension/icons/icon{16,48,128}.png from the committed .png.b64
// files. (PNGs are kept base64 in git because the push tooling used for
// this repo is text-only; the in-app ZIP already contains real PNGs.)
// Run before zipping extension/ for Chrome Web Store submission:
//   node scripts/materialize-extension-icons.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const iconsDir = join(new URL('..', import.meta.url).pathname, 'extension/icons');
for (const size of [16, 48, 128]) {
  const b64 = readFileSync(join(iconsDir, `icon${size}.png.b64`), 'utf8').trim();
  writeFileSync(join(iconsDir, `icon${size}.png`), Buffer.from(b64, 'base64'));
  console.log(`icon${size}.png written`);
}
