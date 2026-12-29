#!/usr/bin/env node
/**
 * dist/ → the file household members download from their own PointWise: pointwise-companion.zip and companion.json
 * (its version). usage: node scripts/pack.mjs OUTDIR
 *
 * The packed manifest carries a fixed public key, so every install has the same extension ID: dropping a newer file on the
 * extensions page then updates the extension and keeps its connection. (The unpacked dist/ has none, so developers' installs
 * keep the ID they have.) The private half was thrown away; Chrome needs it only for .crx files, which PointWise doesn't make.
 */
import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateRawSync } from 'node:zlib';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const out = process.argv[2];
if (!out) throw new Error('usage: node scripts/pack.mjs OUTDIR');
const KEY = readFileSync(join(root, 'scripts', 'packed-key.txt'), 'utf8').trim();

const files = (dir) => readdirSync(dir).sort().flatMap((n) => (statSync(join(dir, n)).isDirectory() ? files(join(dir, n)) : [join(dir, n)]));
const table = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = (b) => { let c = 0xffffffff; for (const x of b) c = table[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };

const manifest = JSON.parse(readFileSync(join(dist, 'manifest.json'), 'utf8'));
const parts = [];
const central = [];
let at = 0;
for (const f of files(dist)) {
  const name = Buffer.from(relative(dist, f).split('\\').join('/'));
  const data = name.toString() === 'manifest.json' ? Buffer.from(JSON.stringify({ ...manifest, key: KEY }, null, 2)) : readFileSync(f);
  const packed = deflateRawSync(data, { level: 9 });
  const head = Buffer.alloc(26);
  // version needed, flags, method 8 (deflate), time, date (fixed, so the same input gives the same file)
  [20, 0, 8, 0, 0x5c21].forEach((v, i) => head.writeUInt16LE(v, i * 2));
  head.writeUInt32LE(crc32(data), 10);
  head.writeUInt32LE(packed.length, 14);
  head.writeUInt32LE(data.length, 18);
  head.writeUInt16LE(name.length, 22);
  parts.push(Buffer.from('PK\x03\x04', 'latin1'), head, name, packed);
  const tail = Buffer.alloc(14);
  tail.writeUInt32LE(at, 10);
  central.push(Buffer.from('PK\x01\x02\x14\x00', 'latin1'), head, tail, name);
  at += 30 + name.length + packed.length;
}
const dir = Buffer.concat(central);
const end = Buffer.alloc(22);
end.write('PK\x05\x06', 0, 'latin1');
const n = files(dist).length;
end.writeUInt16LE(n, 8);
end.writeUInt16LE(n, 10);
end.writeUInt32LE(dir.length, 12);
end.writeUInt32LE(at, 16);
mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'pointwise-companion.zip'), Buffer.concat([...parts, dir, end]));
writeFileSync(join(out, 'companion.json'), JSON.stringify({ version: manifest.version }) + '\n');
console.log(`packed ${n} files, version ${manifest.version}`);
