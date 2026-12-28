// Icon artwork for UAE End of Service Gratuity (stylized document + tiered step bars).
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function number(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}

function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([number(data.length), input, number(crc32(input))]);
}

function insideRoundedRect(x, y, rx, ry, rw, rh, rad) {
  if (x < rx || x > rx + rw || y < ry || y > ry + rh) return false;
  const cx = Math.max(rx + rad, Math.min(rx + rw - rad, x));
  const cy = Math.max(ry + rad, Math.min(ry + rh - rad, y));
  return Math.hypot(x - cx, y - cy) <= rad;
}

mkdirSync('icons', { recursive: true });
for (const n of [180, 192, 512]) {
  const data = Buffer.alloc((n * 3 + 1) * n);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const nx = (x + 0.5) / n;
      const ny = (y + 0.5) / n;
      let color = 0x244639; // Deep UAE palm-pine green background
      const onSheet = insideRoundedRect(nx, ny, 0.22, 0.16, 0.56, 0.68, 0.07);
      if (onSheet) {
        color = 0xf5f3ec; // Warm paper card
        const bar1 = insideRoundedRect(nx, ny, 0.30, 0.30, 0.40, 0.065, 0.025);
        const bar2 = insideRoundedRect(nx, ny, 0.30, 0.44, 0.28, 0.065, 0.025);
        const bar3 = insideRoundedRect(nx, ny, 0.30, 0.58, 0.40, 0.11, 0.03);
        const accentGold = insideRoundedRect(nx, ny, 0.62, 0.44, 0.08, 0.065, 0.025);
        if (bar1 || bar2) color = 0x345747;
        else if (bar3) color = 0x1e3a2f;
        else if (accentGold) color = 0xc9963b;
      }
      data.writeUIntBE(color, y * (n * 3 + 1) + 1 + x * 3, 3);
    }
  }
  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([number(n), number(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync('icons/app-' + n + '.png', png);
}
