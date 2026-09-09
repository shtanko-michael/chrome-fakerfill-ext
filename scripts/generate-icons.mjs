import { deflateSync } from "node:zlib";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const CRC_TABLE = Array.from({ length: 256 }, (_, value) => {
  let crc = value;
  for (let bit = 0; bit < 8; bit++) crc = (crc & 1) ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
  return crc >>> 0;
});

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const typeBuffer = Buffer.from(type);
  const size = Buffer.alloc(4);
  size.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])));
  return Buffer.concat([size, typeBuffer, data, checksum]);
}

function insideRoundedRect(x, y, size, radius) {
  const cx = Math.max(radius, Math.min(size - radius, x));
  const cy = Math.max(radius, Math.min(size - radius, y));
  return (x - cx) ** 2 + (y - cy) ** 2 <= radius ** 2;
}

function distanceToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function isStar(x, y, cx, cy, radius) {
  const dx = Math.abs(x - cx);
  const dy = Math.abs(y - cy);
  return dx + dy < radius && (dx < radius * .36 || dy < radius * .36 || dx + dy < radius * .56);
}

function makePng(size) {
  const stride = size * 4 + 1;
  const raw = Buffer.alloc(stride * size);
  const radius = size * .22;

  for (let y = 0; y < size; y++) {
    raw[y * stride] = 0;
    for (let x = 0; x < size; x++) {
      const offset = y * stride + 1 + x * 4;
      if (!insideRoundedRect(x + .5, y + .5, size, radius)) continue;
      const blend = (x + y) / (2 * size);
      raw[offset] = Math.round(99 * (1 - blend) + 56 * blend);
      raw[offset + 1] = Math.round(102 * (1 - blend) + 189 * blend);
      raw[offset + 2] = Math.round(241 * (1 - blend) + 248 * blend);
      raw[offset + 3] = 255;

      const wand = distanceToSegment(x, y, size * .29, size * .72, size * .67, size * .34) < Math.max(1, size * .055);
      const sparkle = isStar(x, y, size * .71, size * .27, size * .18) || isStar(x, y, size * .42, size * .27, size * .1);
      if (wand || sparkle) {
        raw[offset] = 255;
        raw[offset + 1] = 255;
        raw[offset + 2] = 255;
      }
    }
  }

  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8;
  header[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0))
  ]);
}

export async function generateIcons(outputDirectory) {
  const iconDirectory = path.join(outputDirectory, "icons");
  await mkdir(iconDirectory, { recursive: true });
  await Promise.all([16, 32, 48, 128].map((size) => writeFile(path.join(iconDirectory, `icon-${size}.png`), makePng(size))));
}
