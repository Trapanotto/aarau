import sharp from 'sharp';
import fs from 'node:fs/promises';
await fs.mkdir('public/assets', { recursive: true });
const source = '.work/materials/',
  target = 'public/assets/';
const tiles = [
  'cobblestone_pavement',
  'cobblestone_floor_02',
  'rough_block_wall',
  'plastered_wall_03',
  'clay_roof_tiles_02',
  'grey_plaster_02',
  'old_wood_floor',
  'castle_wall_varriation',
];
for (const [i, key] of tiles.entries()) {
  const load = (map) => sharp(source + key + '_' + map + '.jpg').resize(1024, 1024);
  const albedo = await load('Diffuse').raw().toBuffer(),
    arm = await load('arm').raw().toBuffer(),
    normal = await load('nor_gl').raw().toBuffer();
  for (let p = 0; p < normal.length; p += 3) {
    for (let c = 0; c < 3; c++) albedo[p + c] *= Math.pow(arm[p] / 255, 0.65);
    normal[p + 2] = arm[p + 1];
  }
  const encode = (data, suffix) =>
    sharp(data, { raw: { width: 1024, height: 1024, channels: 3 } })
      .jpeg({ quality: 93, chromaSubsampling: '4:4:4' })
      .toFile(target + i + suffix + '.jpg');
  await Promise.all([encode(albedo, 'd'), encode(normal, 'n')]);
}
for (const [i, key] of [
  'kloofendal_48d_partly_cloudy_puresky',
  'kloofendal_overcast_puresky',
  'kloppenheim_02_puresky',
  'qwantani_dusk_2_puresky',
  'comfy_cafe',
  'decor_shop',
  'gear_store',
  'warm_restaurant',
].entries()) {
  await sharp(source + key + '.jpg')
    .resize(i < 4 ? 3072 : 2048)
    .jpeg({ quality: 91 })
    .toFile(target + 'env' + i + '.jpg');
}
