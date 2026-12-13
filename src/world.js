import { decodeCity, connectCity } from './region.js';
import { Mesh, Frame, M, tint } from './mesh.js';
import { groundMap, rng, PI, hypot, cos, sin, clamp, max, min } from './math.js';
import { colorFor, makeFacade } from './facades.js';
import { streetDetails } from './street.js';
import { rainRow } from './rain-row.js';
import { landmarks } from './landmarks.js';

function terrain(gl, height) {
  const m = new Mesh();
  for (let j = 0; j < 385; j++)
    for (let i = 0; i < 385; i++) {
      const x = i - 256,
        z = j - 256;
      m.room();
      m.vertex([x, height(x, z), z], [0, 1, 0], x, z, M.street, 0xffffff, 1);
      if (i && j) {
        const n = m.n - 1;
        for (let k of [n - 386, n - 1, n, n, n - 385, n - 386]) m.i[m.count++] = k;
      }
    }
  return m.upload(gl);
}

function furniture(mesh, world, objects) {
  const { block, uv, height } = world;
  const iron = 0x323839;
  for (const [type, [x, z]] of objects) {
    const f = new Frame(mesh, x, height(x, z), z),
      r = rng(Math.floor(x * 1421 + z * 523));
    if (type === 'tree') {
      const h = 3 + r() * 2;
      f.column(0, -0.31, 0, 0.227, 0.144, h + 0.51, M.wood, 0x67594b, 8);
      block(f, 0, 0, 0.38, 0.38);
      for (let j = 0; j < 650; j++) {
        const a = r() * PI * 2,
          u = r() * 2 - 1,
          v = Math.sqrt(1 - u * u);
        const d = Math.cbrt(r()) * 2.48;
        const g = f.at(cos(a) * v * d, h + 0.38 + u * d * 1.23, sin(a) * v * d, a + PI * 0.5);
        const s = 0.18 + r() * 0.39;
        const col = tint(
          [0x5a7134, 0x45652d, 0x758442, 0x64752f][j % 4],
          (0.67 + r() * 0.62) * (0.85 + u * 0.31),
        );
        g.plane(0, 0, 0, s * 1.3, s, M.leaf, col);
        g.face(
          [-s * 0.57, -s * 0.2, s * 0.5],
          [s * 0.57, -s * 0.2, s * 0.5],
          [s * 0.57, s * 0.2, -s * 0.5],
          [-s * 0.57, s * 0.2, -s * 0.5],
          M.leaf,
          col,
        );
      }
    } else if (type === 'bench') {
      const g = f.at(0, 0, 0, x > 6 && x < 12 ? 1.16 : 0.24);
      for (let j = -2; j <= 2; j++) g.box(0, 0.457, j * 0.099, 1.89, 0.053, 0.085, M.wood, 0xa4805a);
      for (const s of [-1, 1]) g.box(s * 0.714, 0.199, 0, 0.085, 0.49, 0.456, M.metal, iron);
      for (const s of [-1, 1]) g.box(s * 0.714, 0.657, -0.186, 0.053, 0.513, 0.054, M.metal, iron);
      for (let i = 0; i < 3; i++) g.box(0, 0.622 + i * 0.108, -0.194, 1.89, 0.088, 0.054, M.wood, 0xa88764);
      block(g, 0, 0, 1.9, 0.47);
    } else if (type === 'drinking_water' || type === 'fountain') {
      world.fountains.push([x, z]);
      block(f, 0, 0, 1.94, 1.94);
      f.column(0, -0.12, 0, 1.23, 1.01, 0.34, M.granite, 0x998f81, 10);
      f.column(0, 0.212, 0, 1.01, 1.201, 0.46, M.granite, 0xc5bdb0, 10);
      f.column(0, 0.635, 0, 1.272, 1.272, 0.115, M.granite, 0xe6ddcf, 10);
      f.column(0, 0.747, 0, 1.097, 1.097, 0.017, M.water, 0x58776e, 10);
      for (const [y, a, b, h] of [
        [0.738, 0.443, 0.44, 0.221],
        [0.96, 0.33, 0.225, 1.28],
        [2.2, 0.258, 0.394, 0.164],
        [2.36, 0.38, 0.34, 0.124],
        [2.484, 0.269, 0.059, 0.436],
      ])
        f.column(0, y, 0, a, b, h, M.granite, 0xd0c6b5, 8);
      for (const s of [-1, 1]) {
        f.box(0, 1.57, s * 0.488, 0.065, 0.074, 0.641, M.metal, 0x645d44);
        f.column(0, 0.742, s * 0.781, 0.021, 0.017, 0.821, M.water, 0xa3c8c6, 7);
      }
    }
  }
  // Tables and folded menu boards along Rathausgasse.
  for (const [x, z, angle] of [
    [-34.23, -45.89, -2.18],
    [-38.08, -51.14, -2.18],
    [-50.08, -85.09, 0.91],
    [-56.45, -77.74, -2.18],
    [-31.68, -42.78, -2.18],
  ]) {
    const f = new Frame(mesh, x, height(x, z), z).at(0, 0, 0, angle);
    for (let k = -1; k <= 1; k += 2) {
      const g = f.at(k * 0.966, 0, 0);
      g.column(0, 0, 0, 0.069, 0.047, 0.751, M.metal, iron);
      g.column(0, 0.738, 0, 0.44, 0.438, 0.049, M.wood, 0xad8758, 18);
      g.column(0, 0.032, 0, 0.302, 0.19, 0.054, M.metal, iron);
      for (const s of [-1, 1]) {
        const c = g.at(0.622 * s, 0, 0, -s * PI * 0.5);
        for (const a of [-1, 1])
          for (const b of [-1, 1]) c.box(0.181 * a, 0.217, 0.161 * b, 0.023, 0.462, 0.023, M.metal, iron);
        c.box(0, 0.459, 0, 0.417, 0.05, 0.37, M.wood, 0x885539);
        c.box(0, 0.695, -0.181, 0.421, 0.341, 0.043, M.wood, 0x804b34);
      }
    }
    block(f, 0, 0, 3.62, 0.81);
    if (z === -51.14 || z === -42.78) continue;
    const g = f.at(2.36, 0, 0.37, 0.65);
    g.box(0, 0.646, 0, 0.68, 1.069, 0.081, M.wood, 0x885736);
    g.plane(0, 0.648, 0.044, 0.586, 0.968, M.print, 0xffffff, uv.menu);
    for (const s of [-1, 1]) g.box(s * 0.281, 0.114, 0, 0.066, 0.233, 0.479, M.wood, 0x7b563f);
    block(g, 0, 0, 0.695, 0.35);
  }
  for (const [x, z] of [
    [1.72, 13.65],
    [2.29, 18.27],
    [8.95, 14.83],
    [10.04, 19.48],
    [-5.61, -9.48],
    [-9.4, -15.34],
    [-22.17, -29.29],
    [-20.51, -31.97],
  ]) {
    const f = new Frame(mesh, x, height(x, z), z);
    f.column(0, -0.038, 0, 0.082, 0.073, 0.852, M.metal, iron);
    f.column(0, 0.683, 0, 0.078, 0.077, 0.083, M.paint, 0xdbd7c4);
    block(f, 0, 0, 0.164, 0.164);
  }
  const a = new Frame(mesh, 1.345, height(1.345, 13.14), 13.14);
  a.column(0, 0, 0, 0.037, 0.034, 3.12, M.metal, 0x888989);
  a.box(0, 2.97, 0, 1.066, 0.32, 0.127, M.paint, 0x253449);
  a.plane(0, 2.97, 0.081, 1.05, 0.29, M.print, 0xffffff, uv.plaque);
}

export function buildWorld(gl, { city, triangles, heights, streets, uv, region, catalog = { shops: [] } }) {
  const [solids, facades] = city;
  const height = groundMap(heights),
    colliders = [],
    lights = [],
    fountains = [];
  const block = (frame, x, z, w, d) => {
    const corners = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([a, b]) => frame.p(x + w * 0.5 * a, 0, z + d * 0.5 * b));
    corners.forEach(([x, , z], i) =>
      colliders.push([x, z, corners[(i + 1) % 4][0], corners[(i + 1) % 4][2]]),
    );
  };
  const labels = new Map(
    catalog.shops.filter((row) => row.front).map((row) => [row.front, uv['osm' + row.id]]),
  );
  const labelFor = (x, z, u, v) => labels.get([x, z, u, v].map((t) => Math.round(t * 50)).join('|'));
  const world = { height, block, uv, colliders, lights, fountains, catalog, labelFor };
  const cityMesh = new Mesh();
  let i = 0;
  for (const [id, edges, len] of solids) {
    colliders.push(...edges);
    for (let j = 0; j < len; j++) {
      const roof = triangles[i++];
      const read = () => [triangles[i++] * 0.01, triangles[i++] * 0.01, triangles[i++] * 0.01];
      const a = read(),
        b = read(),
        c = read();
      cityMesh.surface(
        a,
        b,
        c,
        roof,
        roof ? [0xb7a49c, 0xa3938a, 0xbdab98, 0xa29d9b, 0x938e85][id % 5] : colorFor(id),
      );
    }
  }
  landmarks(cityMesh, world);
  rainRow(cityMesh, world);
  furniture(cityMesh, world, streets[0]);
  streetDetails(cityMesh, world);
  const extension = region ? connectCity(gl, world, decodeCity(region)) : null;
  const base = cityMesh.upload(gl),
    ground = terrain(gl, world.height),
    cells = new Map();
  for (const side of facades) {
    const x = Math.floor((side[1] + side[3]) / 48) * 24 + 12,
      z = Math.floor((side[2] + side[4]) / 48) * 24 + 12;
    const key = x * 1000 + z;
    if (!cells.has(key)) cells.set(key, { x, z, sides: [], lights: [] });
    cells.get(key).sides.push(side);
  }
  for (const c of cells.values()) {
    const m = new Mesh();
    for (const side of c.sides) makeFacade(m, side, false, world);
    c.far = m.upload(gl);
  }
  let lastX = 1000,
    lastZ = 1000;
  world.prepare = (x, z) => {
    if (hypot(lastX - x, lastZ - z) < 3) return false;
    lastX = x;
    lastZ = z;
    extension?.prepare(x, z);
    for (const c of cells.values()) {
      const dist = hypot(x - c.x, z - c.z);
      if (!c.near && dist < 83) {
        const m = new Mesh();
        c.lights = [];
        for (const side of c.sides) makeFacade(m, side, true, { ...world, lights: c.lights });
        c.near = m.upload(gl) || c.far;
      }
      if (dist > 108 && c.near) {
        if (c.near !== c.far) c.near.dispose();
        c.near = null;
        c.lights = [];
      }
    }
    world.allLights = lights.concat(...Array.from(cells.values(), (c) => c.lights));
    return true;
  };
  world.draw = (pos, fwd, shadow = false, mirror = false, probe = false) => {
    extension?.draw(pos, fwd, shadow, mirror, probe);
    const center = hypot(pos[0] + 64, pos[2] + 64);
    if (
      center > 745 &&
      (shadow || mirror || probe || pos[1] - world.height(pos[0], pos[2]) <= 10 || center > 2300)
    )
      return;
    if (!mirror) ground.draw();
    base.draw();
    for (const { x, z, near, far } of cells.values()) {
      const a = x - pos[0],
        b = z - pos[2],
        dist = hypot(a, b);
      if (dist > 178 || (!shadow && a * fwd[0] + b * fwd[2] < -24 - dist * 0.22)) continue;
      (near || far)?.draw();
    }
  };
  return world;
}

export function move(world, x, z, vx, vz) {
  const radius = 0.309;
  if (world.region) {
    const allowed = (u, v) => {
      const code = world.region.sample(u, v);
      return code >= 128 && code !== 131;
    };
    world.limit = false;
    if (allowed(x + vx, z + vz)) {
      x += vx;
      z += vz;
    } else if (allowed(x + vx, z) && Math.abs(vx) > 1e-6) x += vx;
    else if (allowed(x, z + vz) && Math.abs(vz) > 1e-6) z += vz;
    else world.limit = true;
  } else {
    x = clamp(x + vx, -174, 73);
    z = clamp(z + vz, -180, 86);
  }
  const edges = world.regionEdges
    ? Math.abs(x) > 325 || Math.abs(z) > 325
      ? world.regionEdges
      : world.colliders.concat(world.regionEdges)
    : world.colliders;
  for (let j = 0; j < 3; j++) {
    let touched = false;
    for (const [a, b, c, d] of edges) {
      if (
        x < min(a, c) - radius ||
        x > max(a, c) + radius ||
        z < min(b, d) - radius ||
        z > max(b, d) + radius
      )
        continue;
      const dx = c - a,
        dz = d - b;
      const t = clamp(((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz || 1));
      const u = x - a - t * dx,
        v = z - b - t * dz,
        l = hypot(u, v);
      if (l >= radius || !l) continue;
      x += u * (radius / l - 1);
      z += v * (radius / l - 1);
      touched = true;
    }
    if (!touched) break;
  }
  return [x, z];
}
