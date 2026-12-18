// Gera ícones PNG sem dependências (zlib nativo). Desenha um halter verde neon sobre fundo preto.
import { deflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';

const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = (buf) => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(size, { rounded = true, scale = 1 } = {}) {
  const S = 512; const k = size / S;
  // retângulos no espaço 512 (iguais ao SVG), escalados em torno do centro
  const rects = [[96,176,48,160],[368,176,48,160],[152,208,32,96],[328,208,32,96],[184,240,144,32]]
    .map(([x,y,w,h]) => [256 + (x-256)*scale, 256 + (y-256)*scale, w*scale, h*scale]);
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let py = 0; py < size; py++) {
    raw[py * (size * 4 + 1)] = 0;
    for (let px = 0; px < size; px++) {
      const x = (px + 0.5) / k, y = (py + 0.5) / k;
      let a = 255;
      if (rounded) { const r = 112; const cx = Math.min(Math.max(x, r), S - r), cy = Math.min(Math.max(y, r), S - r); if ((x-cx)**2 + (y-cy)**2 > r*r) a = 0; }
      const on = rects.some(([rx,ry,rw,rh]) => x >= rx && x <= rx+rw && y >= ry && y <= ry+rh);
      const [r,g,b] = on ? [0x39,0xff,0x14] : [0x0a,0x0a,0x0a];
      const o = py * (size * 4 + 1) + 1 + px * 4;
      raw[o]=r; raw[o+1]=g; raw[o+2]=b; raw[o+3]=a;
    }
  }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(size,0); ihdr.writeUInt32BE(size,4); ihdr[8]=8; ihdr[9]=6; ihdr[10]=0; ihdr[11]=0; ihdr[12]=0;
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
writeFileSync('public/icons/icon-192.png', png(192));
writeFileSync('public/icons/icon-512.png', png(512));
writeFileSync('public/icons/icon-maskable-512.png', png(512, { rounded: false, scale: 0.75 }));
writeFileSync('public/icons/apple-touch-icon.png', png(180, { rounded: false }));
console.log('ícones gerados');
