import { stationDirectory, stationLocal, stationPoint, inSquare, units } from '../src/station-data.js';
import { buildStation, platformLevel, stationGround } from '../src/station.js';
import { move } from '../src/world.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Player } from '../src/player.js';
import { places } from '../src/map.js';
import { decodeCity } from '../src/region.js';

const data = (name) =>
  gunzipSync(readFileSync(new URL('../public/region/' + name + '.bin', import.meta.url)));
const shorts = (name) => {
  const raw = data(name);
  return new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2);
};
const catalog = JSON.parse(readFileSync(new URL('../public/assets/businesses.json', import.meta.url)));
test('Gemeinde und auswählbare Startpunkte liegen im Gelände', () => {
  const surface = data('surface'),
    relief = shorts('relief');
  assert.equal(surface.length, 7680 * 5632);
  assert.equal(data('materials').length, surface.length);
  assert.equal(relief.length, 3840 * 2816);
  const region = decodeCity({
    surface,
    relief,
    models: shorts('buildings'),
    features: JSON.parse(data('features')),
  });
  assert.equal(region.number, 7659);
  assert.ok(region.features.area > 12.3e6);
  for (const [name, x, z] of places) {
    assert.ok(region.sample(x, z) >= 133 || (inSquare(x, z) && region.sample(x, z) >= 128), name);
    assert.ok(Number.isFinite(region.altitude(x, z)), name);
  }
  assert.ok(region.sample(5300, 1222) < 128);
  for (const row of catalog.shops) if (row.view) assert.ok(region.sample(...row.view) >= 128, row.name);
});
test('Geschäfte haben OSM-IDs, eindeutige Fassaden und nachvollziehbare Adressen', () => {
  const rows = catalog.shops;
  assert.ok(rows.length > 400);
  const fronts = rows.filter((r) => r.front);
  assert.equal(fronts.length, new Set(fronts.map((r) => r.front)).size);
  assert.ok(fronts.length > 200);
  for (const r of rows) {
    assert.match(r.id, /^[nw]\d+$/);
    assert.ok(r.name.trim());
    if (r.view) {
      assert.equal(r.view.length, 3);
      assert.ok(Math.hypot(r.view[0] - r.x, r.view[1] - r.z) < 25, r.name);
    }
  }
  for (const [id, number, name] of [
    [638, '29', 'TopPharm'],
    [571, '31', 'Perosa'],
    [602, '22', 'Unikum'],
    [447, '7', 'Zum Gmüesrad'],
  ]) {
    const business = rows.find((r) => r.building === id);
    assert.equal(business.no, number);
    assert.equal(business.name, name);
    assert.ok(business.front);
  }
});
const stick = { forward: 0, right: 0 },
  settings = { weather: 2, camera: 1 };
function simulate(p, keys = [], frames = 1) {
  for (let j = 0; j < frames; j++) p.update(1 / 60, new Set(keys), stick, settings);
}
const mock = () =>
  new Player(
    { height: () => 0, colliders: [], fountains: [], findPath: () => [9, 50] },
    { step() {}, update() {} },
  );
test('Leertaste springt beim Drücken einmal, F wechselt den Modus und landet am Weg', () => {
  const p = mock();
  p.jump();
  simulate(p, ['Space'], 25);
  assert.ok(p.altitude > 0.8 && p.altitude < 0.9);
  simulate(p, ['Space'], 70);
  assert.equal(p.altitude, 0);
  simulate(p);
  assert.ok(p.toggleFlight());
  simulate(p, ['Space', 'KeyW'], 90);
  assert.ok(p.altitude > 12 && p.z < 30);
  const top = p.altitude;
  simulate(p, ['KeyQ'], 45);
  assert.ok(p.altitude < top);
  assert.ok(p.toggleFlight());
  assert.deepEqual([p.flying, p.altitude, p.x, p.z], [false, 0, 9, 50]);
});
test('Die Kamera bleibt bei normalem Gehen innerhalb von zwei Zentimetern und 0,3 Grad', () => {
  const p = mock();
  for (let i = 0; i < 240; i++) {
    simulate(p, ['KeyW']);
    const c = p.camera(i / 60, settings);
    assert.ok(Math.abs(c.eye[1] - 1.61) < 0.02);
    assert.ok(Math.hypot(c.eye[0] - p.x, c.eye[2] - p.z) < 0.014);
    assert.ok(
      Math.max(Math.abs(c.pitch - p.pitch), Math.abs(c.yaw - p.yaw), Math.abs(c.roll)) <
        (0.3 * Math.PI) / 180,
    );
  }
});

test('Der Haupteingang führt vom Bahnhofplatz durch die Halle auf das erste Perron', () => {
  const { walls } = buildStation({});
  const world = { regionEdges: walls, region: { sample: () => 135 }, colliders: [] };
  let [x, z] = stationPoint(14, -10);
  const [u, v] = stationPoint(14, -9.94);
  const dx = u - x,
    dz = v - z;
  for (let i = 0; i < 650; i++) {
    [x, z] = move(world, x, z, dx, dz);
    const height = platformLevel(x, z, stationGround(x, z, 0));
    assert.ok(Math.abs(height) < 0.12);
  }
  const [a, b] = stationLocal(x, z);
  assert.ok(Math.abs(a - 14) < 0.01 && Math.abs(b - 29) < 0.02);
  [x, z] = stationPoint(-25, -5);
  for (let i = 0; i < 100; i++) [x, z] = move(world, x, z, dx, dz);
  assert.ok(stationLocal(x, z)[1] < 0, 'Schaufenster blockiert Durchgang');
});
test('Einträge auf Stadtebene und beide Betriebe am Rain 16 bleiben auffindbar', () => {
  const rows = stationDirectory(catalog.shops);
  const atRain = rows.filter((r) => r.street === 'Rain' && r.no === '16');
  assert.deepEqual(atRain.map((r) => r.name).sort(), ['BottoniPiù', 'MKPHOTO']);
  for (const [id, name, a, b] of units) {
    const row = rows.find((r) => r.id === id);
    assert.equal(row.name, name);
    const [x, z] = stationLocal(...row.view);
    assert.ok(x > a && x < b && z < 0, name);
  }
  const details = JSON.parse(data('details'));
  assert.equal(details.length, 1086);
  for (const [, x, z, t] of details) assert.ok([x, z, t].every(Number.isFinite));
});
