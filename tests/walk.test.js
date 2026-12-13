import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Mesh } from '../src/mesh.js';
import { buildWorld, move } from '../src/world.js';
import { Player } from '../src/player.js';
import { basis, viewProjection, groundMap } from '../src/math.js';

const load = (name) => readFileSync(new URL('../public/assets/' + name, import.meta.url));
const short = (name) => new Int16Array(Uint8Array.from(load(name + '.bin')).buffer);
const city = JSON.parse(load('city.json')),
  streets = JSON.parse(load('streets.json'));
const triangles = short('city'),
  heights = short('terrain');
const upload = Mesh.prototype.upload;
Mesh.prototype.upload = function () {
  for (const i of this.i.subarray(0, this.count)) assert.ok(i < this.n);
  return null;
};
const world = buildWorld(null, { city, triangles, heights, uv: {}, streets });
Mesh.prototype.upload = upload;

test('Stadt und Terrain haben vollständige Datensätze', () => {
  assert.equal(
    city[0].reduce((sum, s) => sum + s[2] * 10, 0),
    triangles.length,
  );
  assert.equal(heights.length, 385 * 385);
  assert.equal(load('ambient.bin').length, 768 * 768 * 4);
  assert.equal(load('lanes.bin').length, 3072 * 3072);
  assert.ok(Math.abs(groundMap(heights)(0, 0) - 0.32) < 0.1);
  assert.ok(world.fountains.length > 5);
});
test('Rundgang durch beide Torbögen und der Rathausgasse entlang ist in beiden Richtungen begehbar', () => {
  const path = [
    [11, 51],
    [6, 33],
    [5.52, 23.61],
    [3.62, 9.73],
    [2.76, 7.98],
    [-0.75, -0.82],
    [-2.87, -5.96],
    [-10.83, -17.68],
    [-17.57, -27.85],
    [-22.12, -35.37],
    [-26.31, -42.15],
    [-63.51, -93.14],
    [-102.56, -146.13],
    [-79.22, -171.67],
  ];
  let [x, z] = path[0];
  for (const [a, b] of [...path, ...path.slice().reverse()]) {
    let i = 0;
    while (Math.hypot(a - x, b - z) > 0.07 && i++ < 1800) {
      const angle = Math.atan2(b - z, a - x);
      [x, z] = move(world, x, z, Math.cos(angle) * 0.06, Math.sin(angle) * 0.06);
    }
    assert.ok(Math.hypot(a - x, b - z) < 0.08, 'Blockiert bei ' + x + ', ' + z);
  }
});
test('Eine Wand blockiert den Durchgang und lässt seitliches Gehen zu', () => {
  const wall = { colliders: [[-20, 0, 20, 0]] };
  let x = 0,
    z = 1;
  for (let i = 0; i < 50; i++) [x, z] = move(wall, x, z, 0.05, -0.05);
  assert.ok(z >= 0.308 && z < 0.312 && x > 2.4);
});
test('Schritte hängen vom zurückgelegten Weg ab, die Kamera lässt sich beruhigen', () => {
  let footsteps = 0;
  const player = new Player(world, {
    step() {
      footsteps++;
    },
    update() {},
  });
  const input = { forward: 0, right: 0 },
    settings = { camera: 0, weather: 0 };
  for (let i = 0; i < 120; i++) player.update(1 / 60, new Set(['KeyW']), input, settings);
  assert.ok(footsteps >= 3 && footsteps <= 5);
  assert.deepEqual(player.camera(3, settings), player.camera(8, settings));
  player.look(0, -2e4, 1);
  assert.ok(player.lookPitch < Math.PI / 2);
});
test('Projektionsmatrix blickt nach Norden und bildet die Blickachse mittig ab', () => {
  const m = viewProjection([0, 0, 0], basis(0, 0), 1, Math.PI / 2);
  assert.equal(m[0], 1);
  assert.equal(m[5], 1);
  assert.equal(m[11], -1);
  assert.equal(m[15], 0);
});
