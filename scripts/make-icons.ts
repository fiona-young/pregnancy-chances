/**
 * Draws the app icons as PNG files in assets/. Run with `npm run build:icons`.
 *
 * The picture is three bars with different amounts filled, like the bars that show every chance in the app. It says
 * nothing about pregnancy on purpose: an icon is on a phone's home screen for anyone to see. The colours are the app's
 * own (src/ui/theme.ts). There are no dependencies: shapes are drawn with a distance test and written as plain PNG.
 */
import { crc32, deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

type Rgb = readonly [number, number, number];

/** A rounded rectangle in a square of side 1, with a colour and how opaque it is (0 to 1). */
interface Shape {
  x: number;
  y: number;
  w: number;
  h: number;
  r: number;
  color: Rgb;
  alpha: number;
}

const PRIMARY: Rgb = [0x34, 0x56, 0x8b];
const PRIMARY_DARK: Rgb = [0x8f, 0xb0, 0xe8];
const WHITE: Rgb = [255, 255, 255];
const BLACK: Rgb = [0, 0, 0];

/** How full each of the three bars is. */
const FILLS = [0.8, 0.55, 0.3];

/** The three bars, centred, as a fraction of the picture. `scale` shrinks them to fit inside an Android safe zone. */
function bars(scale: number, fill: Rgb, track: Rgb, trackAlpha: number): Shape[] {
  const width = 0.57 * scale;
  const height = 0.094 * scale;
  const gap = 0.078 * scale;
  const left = 0.5 - width / 2;
  const top = 0.5 - (3 * height + 2 * gap) / 2;
  const shapes: Shape[] = [];
  FILLS.forEach((amount, i) => {
    const y = top + i * (height + gap);
    shapes.push({ x: left, y, w: width, h: height, r: height / 2, color: track, alpha: trackAlpha });
    shapes.push({ x: left, y, w: width * amount, h: height, r: height / 2, color: fill, alpha: 1 });
  });
  return shapes;
}

function background(color: Rgb, corner: number): Shape {
  return { x: 0, y: 0, w: 1, h: 1, r: corner, color, alpha: 1 };
}

function inside(px: number, py: number, s: Shape): boolean {
  const dx = Math.max(Math.abs(px - (s.x + s.w / 2)) - (s.w / 2 - s.r), 0);
  const dy = Math.max(Math.abs(py - (s.y + s.h / 2)) - (s.h / 2 - s.r), 0);
  return dx * dx + dy * dy <= s.r * s.r;
}

const SAMPLES = 3;

/** Draws the shapes in order, each over the last, with 3 by 3 samples a pixel to smooth the edges. Returns RGBA. */
function draw(size: number, shapes: Shape[]): Uint8Array {
  const out = new Uint8Array(size * size * 4);
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let sr = 0;
      let sg = 0;
      let sb = 0;
      let sa = 0;
      for (let j = 0; j < SAMPLES; j++) {
        for (let i = 0; i < SAMPLES; i++) {
          const x = (px + (i + 0.5) / SAMPLES) / size;
          const y = (py + (j + 0.5) / SAMPLES) / size;
          // Premultiplied colour of this sample, built up shape by shape.
          let r = 0;
          let g = 0;
          let b = 0;
          let a = 0;
          for (const s of shapes) {
            if (!inside(x, y, s)) continue;
            const keep = 1 - s.alpha;
            r = s.color[0] * s.alpha + r * keep;
            g = s.color[1] * s.alpha + g * keep;
            b = s.color[2] * s.alpha + b * keep;
            a = s.alpha + a * keep;
          }
          sr += r;
          sg += g;
          sb += b;
          sa += a;
        }
      }
      const n = SAMPLES * SAMPLES;
      const alpha = sa / n;
      const k = (py * size + px) * 4;
      if (alpha > 0) {
        out[k] = Math.round(sr / n / alpha);
        out[k + 1] = Math.round(sg / n / alpha);
        out[k + 2] = Math.round(sb / n / alpha);
      }
      out[k + 3] = Math.round(alpha * 255);
    }
  }
  return out;
}

function chunk(type: string, data: Buffer): Buffer {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  head.write(type, 4, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])), 0);
  return Buffer.concat([head, data, crc]);
}

/** A PNG file. With `opaque` there is no alpha channel at all, which the App Store requires of its icon. */
function png(size: number, rgba: Uint8Array, opaque: boolean): Buffer {
  const channels = opaque ? 3 : 4;
  const row = size * channels + 1;
  const raw = Buffer.alloc(row * size);
  for (let y = 0; y < size; y++) {
    raw[y * row] = 0;
    for (let x = 0; x < size; x++) {
      const from = (y * size + x) * 4;
      const to = y * row + 1 + x * channels;
      raw[to] = rgba[from];
      raw[to + 1] = rgba[from + 1];
      raw[to + 2] = rgba[from + 2];
      if (!opaque) raw[to + 3] = rgba[from + 3];
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8; // bits per channel
  header[9] = opaque ? 2 : 6; // colour type: RGB or RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/** Android keeps the middle two thirds of an adaptive icon; the bars are scaled to sit well inside that. */
const SAFE = 0.85;

const files: { name: string; size: number; shapes: Shape[]; opaque: boolean }[] = [
  // The App Store icon: a full square, no transparency. The phone rounds the corners.
  { name: 'icon.png', size: 1024, shapes: [background(PRIMARY, 0), ...bars(1, WHITE, WHITE, 0.28)], opaque: true },
  // Android: the bars on a clear background, over the colour set as adaptiveIcon.backgroundColor in app.json.
  { name: 'adaptive-icon.png', size: 1024, shapes: bars(SAFE, WHITE, WHITE, 0.35), opaque: false },
  // Android 13 themed icons use only the shape.
  { name: 'adaptive-icon-monochrome.png', size: 1024, shapes: bars(SAFE, BLACK, BLACK, 0.35), opaque: false },
  // The splash screen, light and dark.
  { name: 'splash-icon.png', size: 1024, shapes: bars(1, PRIMARY, PRIMARY, 0.22), opaque: false },
  { name: 'splash-icon-dark.png', size: 1024, shapes: bars(1, PRIMARY_DARK, PRIMARY_DARK, 0.28), opaque: false },
  // The browser tab.
  { name: 'favicon.png', size: 64, shapes: [background(PRIMARY, 0.2), ...bars(1.05, WHITE, WHITE, 0.4)], opaque: false },
];

const folder = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets');
mkdirSync(folder, { recursive: true });
for (const f of files) {
  const bytes = png(f.size, draw(f.size, f.shapes), f.opaque);
  writeFileSync(join(folder, f.name), bytes);
  console.log(`${f.name}  ${f.size}x${f.size}  ${bytes.length} bytes`);
}
