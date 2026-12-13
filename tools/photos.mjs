// Prepare the photographic layers used by the texture array. Keep the original
// framing for the UV survey in src/rathausgasse.js. See FOTOS.md for credits.
import sharp from 'sharp';
import { mkdir, writeFile, readFile, access } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { sources } from '../src/photos.js';
await mkdir('.work/photos', { recursive: true });
for (const [index, { key, title }] of sources.entries()) {
  const name = title.replaceAll(' ', '_');
  const file = '.work/photos/' + key + '_ref.jpg';
  try {
    await access(file);
  } catch {
    const hash = createHash('md5').update(name).digest('hex');
    const url =
      'https://upload.wikimedia.org/wikipedia/commons/' +
      hash.slice(0, 1) +
      '/' +
      hash.slice(0, 2) +
      '/' +
      encodeURIComponent(name);
    await new Promise((done) => setTimeout(done, 3500));
    const response = await fetch(url, {
      headers: {
        'User-Agent':
          'AarauWalk/1.1 (architectural reconstruction of Rathausgasse; https://commons.wikimedia.org/wiki/Category:Rathausgasse_(Aarau))',
      },
    });
    if (!response.ok) throw new Error(url + ' ' + response.status);
    await writeFile(file, Buffer.from(await response.arrayBuffer()));
  }
  await sharp(file)
    .resize(1536, 1536, { fit: 'fill' })
    .jpeg({ quality: 95, chromaSubsampling: '4:4:4' })
    .toFile('public/assets/facade' + index + '.jpg');
}
