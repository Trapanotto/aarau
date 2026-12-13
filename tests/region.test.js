import { rainRow, rainLevel } from '../src/rain-row.js';
import { Mesh } from '../src/mesh.js';
import { stationDirectory, stationLocal, stationPoint, inSquare, units } from '../src/station-data.js';
import { buildStation, platformLevel, stationGround } from '../src/station.js';
import { move } from '../src/world.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Player } from '../src/player.js';
import { addressSearch, places } from '../src/map.js';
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

test('Rain 18 und 20 schliessen an 16 und 22 an und lassen den Gehweg frei', () => {
  const solids = JSON.parse(readFileSync(new URL('../public/assets/city.json', import.meta.url)))[0];
  const edges = (id) => solids.find(([key]) => key === id)[1];
  const world = { region: { sample: () => 135 }, colliders: [] };
  rainRow(new Mesh(), world);
  const front18 = world.colliders.find(([, , x, z]) => x === -19.6 && z === 104.757);
  const front20 = world.colliders.find(
    ([, startZ, x, z]) => startZ > z && x === front18[0] && z === front18[1],
  );
  assert.ok(edges(262).some(([x, z]) => x === front18[2] && z === front18[3]));
  assert.ok(edges(605).some(([x, z]) => x === front20[0] && z === front20[1]));
  world.colliders.push(...edges(262), ...edges(605));
  for (const [a, b, c, d] of [front18, front20]) {
    const x = (a + c) / 2,
      z = (b + d) / 2,
      len = Math.hypot(c - a, d - b);
    const nx = (b - d) / len,
      nz = (c - a) / len;
    let p = [x + nx * 3, z + nz * 3];
    for (let i = 0; i < 80; i++) p = move(world, ...p, -nx * 0.065, -nz * 0.065);
    const distance = (p[0] - x) * nx + (p[1] - z) * nz;
    assert.ok(distance > 0.3 && distance < 0.32);
    assert.equal(rainLevel(...p, 0.5) > 1.4, a === front18[0]);
  }
  let p = [-16.9, 104.9];
  for (let i = 0; i < 200; i++) p = move(world, ...p, -0.032, 0.095);
  assert.ok(p[1] > 123.8 && Math.abs(p[0] + 23.3) < 0.01);
  const rows = stationDirectory(catalog.shops);
  for (const [no, name] of [
    ['18', 'Kim Strebel Architekten'],
    ['20', 'farfalla'],
  ]) {
    const row = rows.find((r) => r.street === 'Rain' && r.no === no && r.name === name);
    assert.deepEqual(move(world, ...row.view.slice(0, 2), 0, 0), row.view.slice(0, 2));
  }
});

test('Quartiere ergänzen den Bestand ohne bestehende Gebäude-IDs zu verschieben', () => {
  const urban = JSON.parse(data('urban'));
  const region = decodeCity({
    surface: data('surface'),
    relief: shorts('relief'),
    models: shorts('buildings'),
    features: JSON.parse(data('features')),
    urban,
  });
  assert.equal(region.number, 7659 + 185);
  assert.equal(new Set(urban.osmIds).size, 185);
  assert.ok(!urban.osmIds.includes(400224819) && !urban.osmIds.includes(400224820));
  let added = 0;
  const borders = new Set();
  for (const cell of region.cells.values()) {
    for (const [type, h, x, z, u, v] of cell.borders) {
      assert.ok(h > 0 && Math.hypot(x - u, z - v) <= 20.001);
      borders.add(type);
    }
    for (const b of cell.buildings) {
      if (b.id < urban.surveyCount) continue;
      added++;
      assert.ok(b.style && b.triangles.length >= 70 && b.edges.length >= 12);
      const e = b.edges;
      for (let i = 0; i < e.length; i += 4) {
        assert.ok(e[i] !== e[i + 2] || e[i + 1] !== e[i + 3]);
      }
      for (let i = 0; i < b.triangles.length; i += 10)
        assert.ok(b.triangles[i] === 0 || b.triangles[i] === 1);
    }
  }
  assert.deepEqual(borders, new Set(['kerb', 'fence', 'hedge', 'wall', 'retaining_wall']));
  assert.equal(added, urban.osmIds.length);
  assert.equal(region.addresses.length, 4352);
  const streets = region.addresses.filter((r) => r.length === 6);
  assert.equal(streets.length, 3638);
  assert.ok(
    streets.every(([, , x, z, sx, sz]) => region.sample(sx, sz) >= 133 && Math.hypot(x - sx, z - sz) < 36.02),
  );
  assert.ok(region.addresses.every(([s, n, x, z]) => s && n && region.sample(x, z) >= 128));
});
test('Adresssuche findet Hausnummern in mehreren Quartieren, behält Geschäftsnamen und sortiert numerisch', () => {
  const { addresses } = JSON.parse(data('urban'));
  const search = addressSearch(catalog.shops, addresses);
  for (const [query, no] of [
    ['Zelglistrasse 6', '6'],
    ['gonhardweg 39', '39'],
    ['Hauptstraße 41', '41'],
    ['  Schachen   25 ', '25'],
    ['Rohrerstrasse 39', '39'],
  ])
    assert.equal(search(query)[0].no, no);
  assert.equal(search('MKPHOTO')[0].name, 'MKPHOTO');
  assert.equal(search('Ombak')[0].street, 'Bahnhofplatz');
  assert.deepEqual(search('   '), []);
  assert.ok(search('strasse').length <= 60);
});
