// Renders every item icon into a PNG contact sheet, sorted by slot then level, for eyeballing the art.
// Usage: node scripts/icon-sheet.mjs [out.png] [--scale N] [--slot weapon] [--cols N]
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { createServer } from 'vite';

const args = process.argv.slice(2);
const flag = (name, fallback) => {
  const i = args.indexOf('--' + name);
  return i >= 0 ? args[i + 1] : fallback;
};
const out = args.find((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--'))) ?? 'icon-sheet.png';
const scale = Number(flag('scale', 2));
const onlySlot = flag('slot', null);
const cols = Number(flag('cols', 16));

const crcTable = new Int32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
function crc32(buf) {
  let c = -1;
  for (const b of buf) c = crcTable[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
export function encodePng(width, height, rgba) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0;
    rgba.subarray(y * width * 4, (y + 1) * width * 4).forEach((v, i) => { raw[y * (width * 4 + 1) + 1 + i] = v; });
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

globalThis.window = { localStorage: { getItem: () => null, setItem: () => {} } };
const vite = await createServer({ configFile: false, optimizeDeps: { noDiscovery: true }, server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error' });
try {
  const { ITEMS } = await vite.ssrLoadModule('/src/data/items.ts');
  const { itemIconRaster } = await vite.ssrLoadModule('/src/assets/itemIcons.ts');
  const { itemLook } = await vite.ssrLoadModule('/src/assets/itemLook.ts');
  const order = ['weapon', 'helmet', 'armor', 'boots', 'accessory', 'consumable', 'material', 'quest'];
  const items = ITEMS.map(item => ({ item, look: itemLook(item) }))
    .filter(({ look }) => !onlySlot || look.slot === onlySlot)
    .sort((a, b) => order.indexOf(a.look.slot) - order.indexOf(b.look.slot) || a.item.levelReq - b.item.levelReq
      || a.look.tier - b.look.tier || a.item.name.localeCompare(b.item.name));
  const cell = 32 * scale + 4;
  const rows = Math.ceil(items.length / cols);
  const W = cols * cell, H = rows * cell;
  const img = new Uint8Array(W * H * 4);
  for (let i = 0; i < W * H; i++) { img[i * 4] = 46; img[i * 4 + 1] = 52; img[i * 4 + 2] = 66; img[i * 4 + 3] = 255; }
  items.forEach(({ item }, n) => {
    const ox = (n % cols) * cell + 2, oy = Math.floor(n / cols) * cell + 2;
    const r = itemIconRaster(item);
    for (let y = 0; y < 32 * scale; y++) for (let x = 0; x < 32 * scale; x++) {
      const s = (Math.floor(y / scale) * 32 + Math.floor(x / scale)) * 4, d = ((oy + y) * W + ox + x) * 4;
      const a = r[s + 3] / 255;
      const bg = ((x >> 3) + (y >> 3)) % 2 ? 58 : 50;
      for (let c = 0; c < 3; c++) img[d + c] = Math.round(r[s + c] * a + (c === 2 ? bg + 12 : bg) * (1 - a));
    }
  });
  writeFileSync(out, encodePng(W, H, img));
  items.forEach(({ item, look }, n) => {
    if (n % cols === 0) process.stdout.write(`\nrow ${n / cols}: `);
    process.stdout.write(`${item.name} [L${item.levelReq} ${look.archetype}/${look.theme}/t${look.tier}] · `);
  });
  console.log(`\nWrote ${out}: ${items.length} icons, ${W}×${H}`);
} finally {
  await vite.close();
}
