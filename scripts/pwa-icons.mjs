// Generates StackVault PWA icons (PNG) from the existing Guardian icon design:
// emerald-green rounded square with white "layers" glyph (extension/icons/icon128.svg).
// Pure Node (zlib only) so it runs in any build environment with no extra deps.
// Icons are generated at build time (see vite.config.ts) instead of committed
// as binaries.
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const GREEN = [16, 185, 129, 255]; // #10b981
const WHITE = [255, 255, 255, 255];
const CLEAR = [0, 0, 0, 0];

const crcTable = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function encodePng(size, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0; // filter: none
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// Point-in-polygon for the layers glyph, in a 24x24 viewBox like the SVG.
function inPolygon(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function distToSegment(x, y, [x1, y1], [x2, y2]) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(x - (x1 + t * dx), y - (y1 + t * dy));
}

// Glyph from icon128.svg: filled top diamond + two stroked chevrons.
const DIAMOND = [[12, 4], [20, 8], [12, 12], [4, 8]];
const CHEVRONS = [
  [[4, 12], [12, 16], [20, 12]],
  [[4, 16], [12, 20], [20, 16]],
];

function glyphAt(x, y) {
  if (inPolygon(x, y, DIAMOND)) return true;
  for (const line of CHEVRONS) {
    for (let i = 0; i < line.length - 1; i++) {
      if (distToSegment(x, y, line[i], line[i + 1]) <= 1) return true; // stroke-width 2
    }
  }
  return false;
}

/**
 * Render one icon. `maskable` = full-bleed background with the glyph inside
 * the central safe zone; otherwise rounded corners with transparency.
 */
export function renderIcon(size, { maskable = false } = {}) {
  const SS = 4; // supersampling for anti-aliasing
  const rgba = Buffer.alloc(size * size * 4);
  const radius = maskable ? 0 : size * (4 / 24);
  const glyphScale = maskable ? 0.62 : 0.92; // fraction of canvas the 24-unit glyph spans
  const offset = (1 - glyphScale) / 2;

  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const x = px + (sx + 0.5) / SS;
          const y = py + (sy + 0.5) / SS;
          // Rounded-corner clip
          const cx = Math.max(radius, Math.min(size - radius, x));
          const cy = Math.max(radius, Math.min(size - radius, y));
          let color = CLEAR;
          if (maskable || Math.hypot(x - cx, y - cy) <= radius || (x >= radius && x <= size - radius) || (y >= radius && y <= size - radius)) {
            color = GREEN;
            const gx = ((x / size - offset) / glyphScale) * 24;
            const gy = ((y / size - offset) / glyphScale) * 24;
            if (gx >= 0 && gx <= 24 && gy >= 0 && gy <= 24 && glyphAt(gx, gy)) color = WHITE;
          }
          r += color[0] * (color[3] / 255);
          g += color[1] * (color[3] / 255);
          b += color[2] * (color[3] / 255);
          a += color[3];
        }
      }
      const n = SS * SS;
      const alpha = a / n;
      const i = (py * size + px) * 4;
      rgba[i] = alpha > 0 ? Math.round((r / n / (alpha / 255))) : 0;
      rgba[i + 1] = alpha > 0 ? Math.round((g / n / (alpha / 255))) : 0;
      rgba[i + 2] = alpha > 0 ? Math.round((b / n / (alpha / 255))) : 0;
      rgba[i + 3] = Math.round(alpha);
    }
  }
  return encodePng(size, rgba);
}

export function generatePwaIcons(outDir) {
  mkdirSync(outDir, { recursive: true });
  const files = {
    'icon-192.png': renderIcon(192),
    'icon-512.png': renderIcon(512),
    'maskable-512.png': renderIcon(512, { maskable: true }),
    'apple-touch-icon.png': renderIcon(180, { maskable: true }),
  };
  for (const [name, buf] of Object.entries(files)) writeFileSync(join(outDir, name), buf);
  return Object.keys(files);
}
