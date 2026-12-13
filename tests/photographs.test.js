import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { buildStation } from '../src/station.js';
import { Mesh } from '../src/mesh.js';
import { sources } from '../src/photos.js';
import { makeFacade } from '../src/facades.js';
import { rainRow } from '../src/rain-row.js';
import { landmarks } from '../src/landmarks.js';
import { groundMap } from '../src/math.js';
import { shops } from '../src/shops.js';
import { Player } from '../src/player.js';

const assets = new URL('../public/assets/', import.meta.url);
const read = (name) => readFileSync(new URL(name, assets));
test('Komprimierte Webdaten stimmen mit allen lokalen Binärdaten überein', () => {
  for (const name of readdirSync(assets).filter((name) => name.endsWith('.bin'))) {
    assert.ok(read(name).equals(gunzipSync(read('../packed/' + name + '.gz'))), name);
  }
  assert.equal(read('sky.bin').length, 384 * 384 * 8);
});
test('Jede referenzierte Fotografie ist vorhanden und wird innerhalb ihrer Bildgrenzen abgetastet', () => {
  const mesh = new Mesh(),
    used = new Set();
  const world = {
    height: groundMap(new Int16Array(Uint8Array.from(read('terrain.bin')).buffer)),
    uv: {},
    catalog: JSON.parse(read('businesses.json')),
    labelFor: () => undefined,
    lights: [],
    colliders: [],
    block: () => {},
  };
  landmarks(mesh, world);
  rainRow(mesh, world);
  for (const side of JSON.parse(read('city.json'))[1]) {
    if (shops[side[0]] || [268, 545, 355, 664].includes(side[0])) makeFacade(mesh, side, true, world);
  }
  for (const part of [mesh, buildStation({}).mesh])
    for (let i = 0; i < part.n * 10; i += 10) {
      const mat = part.v[i + 8];
      for (let j = 0; j < 9; j++) assert.ok(Number.isFinite(part.v[i + j]));
      if (mat < 30 || (mat >= 80 && mat <= 82)) continue;
      const layer = mat >= 50 ? mat - 50 : mat - 30;
      assert.ok(layer < sources.length);
      used.add(layer);
      for (let j = 6; j <= 7; j++) assert.ok(part.v[i + j] >= 0 && part.v[i + j] <= 1);
    }
  assert.equal(used.size, sources.length);
  for (let i = 0; i < sources.length; i++) assert.equal(read('facade' + i + '.jpg').readUInt16BE(), 0xffd8);
});
test('Kamerafeder klingt nach dem Gehen ab und bleibt bei niedriger Bildrate stabil', () => {
  const p = new Player({ height: () => 0, colliders: [], fountains: [] }, { update() {}, step() {} });
  const s = { camera: 1, weather: 0 },
    stick = { forward: 0, right: 0 };
  for (let i = 0; i < 80; i++) {
    p.update(0.076, new Set(i < 32 ? ['KeyW', 'ShiftLeft'] : []), stick, s);
    const camera = p.camera(i * 0.076, s);
    assert.ok(Math.abs(camera.eye[1] - 1.61) < 0.095);
    assert.ok(Math.abs(camera.roll) < 0.04);
  }
  assert.ok(Math.abs(p.impact) < 0.0001 && Math.abs(p.surge) < 0.0001);
});
