// Regenerates src/lib/extensionFiles.ts from the extension/ folder so the
// in-app ZIP download never drifts from the Chrome Web Store source.
// Run after editing anything in extension/:  node scripts/sync-extension-files.mjs
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const extDir = join(root, 'extension');
const SKIP = new Set(['STORE-LISTING.md']);
const SKIP_DIRS = new Set(['tests']);

function walk(dir) {
  return readdirSync(dir).flatMap((entry) => {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      return SKIP_DIRS.has(entry) ? [] : walk(full);
    }
    return SKIP.has(entry) || entry.endsWith('.b64') ? [] : [full];
  });
}

const files = {};
for (const full of walk(extDir).sort()) {
  const rel = relative(extDir, full);
  files[rel] = rel.endsWith('.png')
    ? readFileSync(full).toString('base64')
    : readFileSync(full, 'utf8');
}

const out = `// Chrome Extension source files for "The Guardian".
// GENERATED from the extension/ folder by scripts/sync-extension-files.mjs —
// edit extension/ and re-run that script instead of editing this file.
// PNG icons are base64-encoded.

export const extensionFiles: Record<string, string> = ${JSON.stringify(files, null, 2)};

export const generateExtensionZip = async (): Promise<Blob> => {
  const JSZip = (await import('jszip')).default;
  const zip = new JSZip();

  Object.entries(extensionFiles).forEach(([filename, content]) => {
    if (filename.endsWith('.png')) {
      zip.file(filename, content, { base64: true });
    } else {
      zip.file(filename, content);
    }
  });

  return await zip.generateAsync({ type: 'blob' });
};
`;

writeFileSync(join(root, 'src/lib/extensionFiles.ts'), out);
console.log('Synced', Object.keys(files).length, 'extension files into src/lib/extensionFiles.ts');
