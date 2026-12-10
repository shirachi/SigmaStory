import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outPath = path.resolve(__dirname, '..', 'public', 'sigmastory.ico');

// 16x16 crisp pixel-art SigmaStory emblem scaled 2x -> 32x32 32-bit BGRA Windows ICO
const PALETTE = {
  '.': [0x14, 0x19, 0x26, 0xff], // dark navy frame
  'b': [0x1f, 0x2a, 0x44, 0xff], // steel blue edge
  'd': [0x0f, 0x15, 0x22, 0xff], // ink outline
  'g': [0xf5, 0xc4, 0x51, 0xff], // gold crest
  'y': [0xff, 0xe0, 0x66, 0xff], // bright gold highlight
  's': [0x23, 0x36, 0x59, 0xff], // shield fill
  'k': [0x1c, 0x2c, 0x4a, 0xff], // shield shadow
  'c': [0x74, 0xe8, 0xff, 0xff], // bright cyan blade/S
  'a': [0x48, 0xca, 0xe4, 0xff], // mid cyan
};

const ART = [
  '................',
  '.bbbbbbbbbbbbbb.',
  '.bdyggggggggydb.',
  '.bgssssssssssgb.',
  '.bgssccccccssgb.',
  '.bgssaassssssgb.',
  '.bgssscccssssgb.',
  '.bgssssaaasssgb.',
  '.bgssssssccssgb.',
  '.bgssyyyyyyssgb.',
  '.bdgkkkyykkkgdb.',
  '.bddgkkggkkgddb.',
  '.bdddggkkggdddb.',
  '.bddddggggddddb.',
  '.bbbbbbbbbbbbbb.',
  '................',
];

const SIZE = 32;
const pixelBytes = Buffer.alloc(SIZE * SIZE * 4);

// ICO BMP data is stored bottom-to-top in BGRA order
for (let y = 0; y < SIZE; y++) {
  const srcY = Math.floor(y / 2);
  const dstRow = SIZE - 1 - y;
  for (let x = 0; x < SIZE; x++) {
    const srcX = Math.floor(x / 2);
    const ch = ART[srcY][srcX] || '.';
    const [r, g, b, a] = PALETTE[ch] || PALETTE['.'];
    const off = (dstRow * SIZE + x) * 4;
    pixelBytes[off] = b;
    pixelBytes[off + 1] = g;
    pixelBytes[off + 2] = r;
    pixelBytes[off + 3] = a;
  }
}

const andMask = Buffer.alloc((SIZE / 8) * SIZE, 0);
const bmpHeader = Buffer.alloc(40);
bmpHeader.writeUInt32LE(40, 0); // biSize
bmpHeader.writeInt32LE(SIZE, 4); // biWidth
bmpHeader.writeInt32LE(SIZE * 2, 8); // biHeight (color + mask)
bmpHeader.writeUInt16LE(1, 12); // biPlanes
bmpHeader.writeUInt16LE(32, 14); // biBitCount
bmpHeader.writeUInt32LE(0, 16); // BI_RGB
bmpHeader.writeUInt32LE(pixelBytes.length + andMask.length, 20);

const imagePayload = Buffer.concat([bmpHeader, pixelBytes, andMask]);

const iconDir = Buffer.alloc(6 + 16);
iconDir.writeUInt16LE(0, 0); // reserved
iconDir.writeUInt16LE(1, 2); // type = icon
iconDir.writeUInt16LE(1, 4); // count = 1
iconDir.writeUInt8(SIZE, 6); // width
iconDir.writeUInt8(SIZE, 7); // height
iconDir.writeUInt8(0, 8); // color count
iconDir.writeUInt8(0, 9); // reserved
iconDir.writeUInt16LE(1, 10); // planes
iconDir.writeUInt16LE(32, 12); // bit count
iconDir.writeUInt32LE(imagePayload.length, 14); // bytes in res
iconDir.writeUInt32LE(iconDir.length, 18); // offset

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, Buffer.concat([iconDir, imagePayload]));
console.log(`[SigmaStory] Generated icon: ${outPath}`);
