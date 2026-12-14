/**
 * Tạo icon PNG cho PWA (public/icon-192.png và public/icon-512.png) bằng Node thuần.
 * Chạy: npm run icons
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { deflateSync } from 'node:zlib';

function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Uint8Array): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, 'ascii');
  const body = Buffer.concat([t, Buffer.from(data)]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

function encodePng(size: number, rgba: Uint8Array): Buffer {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc(size * (1 + size * 4));
  for (let y = 0; y < size; y++) {
    const rowOff = y * (1 + size * 4);
    raw[rowOff] = 0;
    Buffer.from(rgba.buffer, y * size * 4, size * 4).copy(raw, rowOff + 1);
  }
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([sig, pngChunk('IHDR', ihdr), pngChunk('IDAT', idat), pngChunk('IEND', Buffer.alloc(0))]);
}

function insideRoundedRect(x: number, y: number, x0: number, y0: number, w: number, h: number, r: number): boolean {
  if (x < x0 || x > x0 + w || y < y0 || y > y0 + h) return false;
  const cx = x < x0 + r ? x0 + r : x > x0 + w - r ? x0 + w - r : x;
  const cy = y < y0 + r ? y0 + r : y > y0 + h - r ? y0 + h - r : y;
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
}

function renderIcon(size: number): Uint8Array {
  const buf = new Uint8Array(size * size * 4);
  const s = size / 512;

  const setPx = (x: number, y: number, r: number, g: number, b: number, a = 255) => {
    const i = (y * size + x) * 4;
    buf[i] = r;
    buf[i + 1] = g;
    buf[i + 2] = b;
    buf[i + 3] = a;
  };

  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const x = px / s;
      const y = py / s;
      if (!insideRoundedRect(x, y, 0, 0, 512, 512, 110)) {
        setPx(px, py, 0, 0, 0, 0);
        continue;
      }
      // Nền gradient nỉ xanh
      const d = Math.min(1, Math.hypot((x - 256) / 360, (y - 230) / 360));
      let r = Math.round(26 * (1 - d) + 11 * d);
      let g = Math.round(154 * (1 - d) + 74 * d);
      let b = Math.round(99 * (1 - d) + 48 * d);

      // Viền vàng
      const inOuter = insideRoundedRect(x, y, 16, 16, 480, 480, 96);
      const inInner = insideRoundedRect(x, y, 30, 30, 452, 452, 84);
      if (inOuter && !inInner) {
        r = 245;
        g = 197;
        b = 66;
      }

      // Lá bài trái (xoay -12 độ)
      {
        const cx = 256;
        const cy = 270;
        const a = (12 * Math.PI) / 180;
        const rx = (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a) + cx;
        const ry = (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a) + cy;
        if (insideRoundedRect(rx, ry, 118, 120, 188, 264, 22)) {
          if (insideRoundedRect(rx, ry, 123, 125, 178, 254, 18)) {
            r = 248;
            g = 250;
            b = 252;
            // Biểu tượng bích đen giữa lá
            const sx = (rx - 212) / 55;
            const sy = (ry - 262) / 55;
            if ((sx * sx + (sy + 0.15) ** 2 < 0.35 && sy < 0.25) || (Math.abs(sx) < 0.18 && sy >= 0 && sy < 0.55)) {
              r = 17;
              g = 24;
              b = 39;
            }
          } else {
            r = 200;
            g = 206;
            b = 214;
          }
        }
      }

      // Lá bài phải (xoay +10 độ)
      {
        const cx = 256;
        const cy = 270;
        const a = (-10 * Math.PI) / 180;
        const rx = (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a) + cx;
        const ry = (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a) + cy;
        if (insideRoundedRect(rx, ry, 212, 134, 188, 264, 22)) {
          if (insideRoundedRect(rx, ry, 217, 139, 178, 254, 18)) {
            r = 255;
            g = 255;
            b = 255;
            // Biểu tượng cơ đỏ giữa lá
            const hx = (rx - 306) / 48;
            const hy = (ry - 270) / 48;
            const hEq = (hx * hx + (hy * -1 + 0.2 - Math.sqrt(Math.abs(hx)) * 0.5) ** 2) < 0.42;
            if (hEq) {
              r = 200;
              g = 30;
              b = 30;
            }
          } else {
            r = 200;
            g = 206;
            b = 214;
          }
        }
      }

      setPx(px, py, r, g, b, 255);
    }
  }
  return buf;
}

const outDir = resolve(process.cwd(), 'public');
mkdirSync(outDir, { recursive: true });
for (const size of [192, 512]) {
  const png = encodePng(size, renderIcon(size));
  const file = resolve(outDir, `icon-${size}.png`);
  writeFileSync(file, png);
  console.log(`Đã tạo ${file} (${png.length} bytes)`);
}
