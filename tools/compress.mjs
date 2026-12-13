import { gzipSync } from 'node:zlib';
import { mkdirSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';

mkdirSync('public/packed', { recursive: true });
let original = 0,
  total = 0;
for (const file of readdirSync('public/assets').filter((name) => name.endsWith('.bin'))) {
  const source = readFileSync('public/assets/' + file);
  const encoded = gzipSync(source, { level: 9 });
  writeFileSync('public/packed/' + file + '.gz', encoded);
  original += source.length;
  total += encoded.length;
}
console.log('Gelände und Stadtmodell', original, '→', total, 'Bytes');
