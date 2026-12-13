import { distributeLines, borders, industrialFront, entry, shuttersAndTrim } from './urban.js';
import { rainLevel } from './rain-row.js';
import { Mesh, M, Frame, tint } from './mesh.js';
import { hypot, clamp, mix, cos, sin, PI, rng, min, max } from './math.js';

import { streetFixture, balconies } from './district.js';
import { buildStation, stationGround, platformLevel } from './station.js';
import { inSquare, stationFootprints, stationLocal } from './station-data.js';
const size = 128,
  key = (x, z) => Math.floor(x / size) * 1000 + Math.floor(z / size);
const paving = 0xd4cfc3,
  iron = 0x404448;
const walls = [0xf9f5ec, 0xede9de, 0xefdeb4, 0xd6d4cb, 0xe6e5d5, 0xe8c4af, 0xf7efde, 0xced6d7, 0xe8e2d9];
const roofs = [0x9d6858, 0x8d8175, 0xaaaaa8, 0xa3735b, 0x937d75];
const shutters = [0x567265, 0x742e2b, 0x5d6765, 0x52483d, 0x676c7a];

export function decodeCity(data) {
  const { surface, relief, features, urban } = data;
  for (let i = 0; i < relief.length; i++) if (i % 3840) relief[i] += relief[i - 1];
  function sample(x, z) {
    x = Math.floor(x + 2048);
    z = Math.floor(z + 2816);
    if (x < 0 || z < 0 || x >= 7680 || z >= 5632) return 0;
    return surface[((z >> 1) * 3840 + (x >> 1)) * 4 + (z & 1) * 2 + (x & 1)];
  }
  function altitude(x, z) {
    const a = clamp((x + 2047) / 2, 0, 3838.999),
      b = clamp((z + 2815) / 2, 0, 2814.999);
    const i = (a | 0) + (b | 0) * 3840;
    return (
      0.1 * mix(mix(relief[i], relief[i + 1], a % 1), mix(relief[i + 3840], relief[i + 3841], a % 1), b % 1)
    );
  }
  const cells = new Map();
  function get(x, z) {
    const k = key(x, z);
    if (!cells.has(k))
      cells.set(k, {
        x: (Math.floor(x / size) + 0.5) * size,
        z: (Math.floor(z / size) + 0.5) * size,
        buildings: [],
        points: [],
        lines: [],
        borders: [],
        decks: [],
      });
    return cells.get(k);
  }
  let number = 0;
  function readBlocks(models) {
    let i = 0;
    while (i < models.length) {
      const ox = models[i++] * 256,
        oz = models[i++] * 256,
        n = models[i++];
      for (let j = 0; j < n; j++) {
        const count = models[i++],
          rings = models[i++];
        const triangles = models.subarray(i, i + count * 10);
        i += count * 10;
        const edges = models.subarray(i, i + rings * 4);
        i += rings * 4;
        if (edges.length !== rings * 4 || count <= 0) throw Error('Ungültiges Stadtmodell');
        const x = ox + edges[0] * 0.02,
          z = oz + edges[1] * 0.02;
        const id = number++;
        const b = { id, style: urban?.styles[id], x, z, ox, oz, triangles, edges };
        get(x, z).buildings.push(b);
      }
    }
  }
  readBlocks(data.models);
  if (urban) {
    if (urban.surveyCount !== number) throw Error('Stadtmodell und Gebäudezuordnung passen nicht zusammen');
    readBlocks(Int16Array.from(urban.models));
    distributeLines(urban.lines, get, sample);
  }
  for (const p of features.points) if (!inSquare(p[1], p[2])) get(p[1], p[2]).points.push(p);
  for (const p of data.details ?? []) get(p[1], p[2]).points.push(p);
  for (const [line, width] of features.markings) {
    for (let i = 1; i < line.length; i++) {
      const [x, z] = line[i - 1],
        [u, v] = line[i];
      const n = Math.ceil(hypot(x - u, z - v) / 48);
      for (let j = 0; j < n; j++)
        get(mix(x, u, (j + 0.5) / n), mix(z, v, (j + 0.5) / n)).lines.push([
          mix(x, u, j / n),
          mix(z, v, j / n),
          mix(x, u, (j + 1) / n),
          mix(z, v, (j + 1) / n),
          width,
        ]);
    }
  }
  const decks = [];
  for (const [line, a, b, w, lift] of features.bridges) {
    const distances = [0];
    for (let j = 1; j < line.length; j++)
      distances.push(distances[j - 1] + hypot(line[j][0] - line[j - 1][0], line[j][1] - line[j - 1][1]));
    const l = distances.at(-1);
    if (l < 1) continue;
    const y = (d) => mix(a, b, d / l) + lift * sin((PI * d) / l) + 0.078;
    for (let j = 1; j < line.length; j++) {
      const [x, z] = line[j - 1],
        [u, v] = line[j];
      const count = Math.ceil((distances[j] - distances[j - 1]) / 4);
      const p = (k) => [
        mix(x, u, k / count),
        mix(z, v, k / count),
        y(mix(distances[j - 1], distances[j], k / count)),
      ];
      for (let k = 0; k < count; k++) {
        const [x, z, y0] = p(k),
          [u, v, y1] = p(k + 1),
          d = hypot(x - u, z - v);
        if (d < 0.01) continue;
        const seg = { x, z, y0, u, v, y1, w, d, rail: l > 35 };
        get(x, z).decks.push(seg);
        decks.push(seg);
      }
    }
  }
  return { cells, get, decks, altitude, sample, number, features, addresses: urban?.addresses ?? [] };
}

function shell(mesh, b) {
  if (stationFootprints.has(b.id)) {
    b.runs = [];
    return;
  }
  const { id, ox, oz, triangles: t } = b;
  const base = walls[id % walls.length],
    tile = roofs[id % roofs.length];
  const point = (k) => [ox + t[k] * 0.02, t[k + 1] * 0.02, oz + t[k + 2] * 0.02];
  const roofsAt = [],
    wallTops = [];
  for (let k = 0; k < t.length; k += 10) {
    const roof = t[k] !== 0;
    const a = point(k + 1),
      c = point(k + 4),
      d = point(k + 7);
    if (roof) roofsAt.push(a, c, d);
    else if (!b.runs)
      for (const [l, r] of [
        [a, c],
        [c, d],
        [d, a],
      ]) {
        if (hypot(l[0] - r[0], l[2] - r[2]) > 0.48) wallTops.push([l, r]);
      }
    if (roof && Math.max(a[1], c[1], d[1]) - Math.min(a[1], c[1], d[1]) < 0.2) {
      mesh.face(a, c, d, null, M.granite, 0xa3a196);
    } else mesh.surface(a, c, d, roof, roof ? tile : base);
  }
  if (!b.runs) {
    b.runs = [];
    const e = b.edges;
    for (let i = 0; i < e.length; i += 4) {
      const x = ox + e[i] * 0.02,
        z = oz + e[i + 1] * 0.02,
        u = ox + e[i + 2] * 0.02,
        v = oz + e[i + 3] * 0.02;
      let top = Infinity,
        best = Infinity;
      const width = hypot(x - u, z - v);
      if (width < 0.1) continue;
      for (const [a, h, c] of roofsAt) {
        const s = clamp(((a - x) * (u - x) + (c - z) * (v - z)) / (width * width));
        const d = (mix(x, u, s) - a) ** 2 + (mix(z, v, s) - c) ** 2;
        if (d < best - 0.8 || (d <= best + 0.8 && h < top)) {
          top = h;
          best = d;
        }
      }
      // A gable ridge may be nearer to the plan edge than the eaves.
      // Cap openings by the actual vertical wall at both ends and the centre.
      const heights = [0.11, 0.5, 0.89].map((t) => {
        const px = mix(x, u, t),
          pz = mix(z, v, t);
        let high = -Infinity;
        for (const [l, r] of wallTops) {
          const dx = r[0] - l[0],
            dz = r[2] - l[2];
          const j = clamp(((px - l[0]) * dx + (pz - l[2]) * dz) / (dx * dx + dz * dz));
          if ((l[0] + dx * j - px) ** 2 + (l[2] + dz * j - pz) ** 2 < 0.1024)
            high = max(high, mix(l[1], r[1], j));
        }
        return high;
      });
      const eave = min(...heights);
      if (Number.isFinite(eave)) top = min(top, eave);
      const continuous = Number.isFinite(eave) && max(...heights) - eave < 0.33;
      b.runs.push([x, z, u, v, top, width, continuous]);
    }
  }
}
function openings(mesh, b, world, detail) {
  let entrance = false;
  const style = b.style;
  const business = style === 'public' || style === 'business';
  const utility = style === 'hall' || style === 'outbuilding';
  for (const [a, d, u, v, top, w, continuous] of b.runs) {
    if (w < 1.88 || !Number.isFinite(top)) continue;
    const x = (a + u) * 0.5,
      z = (d + v) * 0.5,
      y = world.height(x, z);
    const h = top - y;
    if (h < 2.47 || h > 87) continue;
    const f = new Frame(mesh, x, y, z, (u - a) / w, (v - d) / w);
    const label = world.labelFor(a, d, u, v);
    if (utility && !label) {
      industrialFront(f, w, h, style, detail, !entrance, world.uv.window);
      if (w > 2.8) entrance = true;
      continue;
    }
    const rows = clamp(Math.round(h / (business ? 3.54 : 3.05)), 1, 18),
      columns = clamp(Math.floor(w / 2.73), 1, 26),
      pitch = w / columns;
    const wh = clamp((h / rows) * 0.517, 1.13, 1.97),
      ww = business ? min(pitch - 0.365, 2.947) : clamp(pitch * 0.482, 0.89, 1.75);
    const old =
      !business && (style === 'house' || b.id % 2 === 1 || b.id % 5 === 2) && rows < 5 && pitch > 2.86;
    const trim = business ? 0x596369 : [0xf3eee6, 0x9f9786, 0x544030, 0xcac7be, 0xeeeeee][b.id % 5];
    if (label) {
      const width = min(w - 0.2, 9),
        s = clamp(h / rows, 2.6, 3.41);
      f.box(0, s * 0.5, 0.056, width, s, 0.136, M.paint, iron);
      for (let k = 0; k < 3; k++) {
        f.plane(
          ((k - 1) * width) / 3,
          (s - 0.53) * 0.5,
          0.148,
          width / 3 - 0.083,
          s - 0.708,
          M.shop + ((b.id + k) % 4),
          0xdacdc1,
        );
      }
      f.plane(0, s - 0.294, 0.175, min(width - 0.12, 4.73), 0.52, 26, 0xffffff, label);
    }
    const door = !entrance && w > 4 && !label;
    if (door) entrance = true;
    for (let i = 0; i < columns; i++) {
      const xx = (i - (columns - 1) * 0.5) * pitch;
      for (let j = 0; j < rows; j++) {
        if (j === 0 && label && Math.abs(xx) < 5) continue;
        const yy = (h * (j + 0.535)) / rows;
        if (door && j === 0 && i === Math.floor(columns / 2)) {
          entry(f, xx, style, detail);
          continue;
        }
        if (!detail) {
          f.plane(xx, yy, 0.093, ww, wh, M.print, 0xe3ded4, world.uv.window);
          continue;
        }
        f.plane(xx, yy, 0.051, ww + 0.166, wh + 0.185, M.paint, 0x958d82);
        f.plane(xx, yy, 0.071, ww, wh, (i * 73 + j * 53 + b.id) % 8 === 1 ? M.litGlass : M.glass, 0xd9dedb);
        f.plane(xx, yy, 0.103, 0.055, wh, M.paint, trim);
        if ((i * 11 + j * 5 + b.id) % 7 === 1)
          f.plane(xx, yy + wh * 0.305, 0.119, ww, wh * 0.399, M.print, trim, world.uv.shutter0);
        if (old || b.id % 3 !== 1) f.plane(xx, yy + wh * 0.213, 0.104, ww, 0.043, M.paint, trim);
        shuttersAndTrim(f, xx, yy, ww, wh, style, trim);
        f.box(xx, yy - wh / 2 - 0.04, 0.092, ww + 0.249, 0.114, 0.26, M.granite, paving, true);
        if (old)
          for (const s of [-1, 1])
            f.plane(
              xx + s * ww * 0.79,
              yy,
              0.085,
              ww * 0.47,
              wh,
              M.print,
              shutters[b.id % 5],
              world.uv.shutter0,
            );
      }
    }
    if (detail) {
      if (!business && !inSquare(x, z)) balconies(f, w, rows, h, pitch, columns, b.id);
      f.box(0, 0.214, 0.04, w, 0.693, 0.112, M.granite, 0x9a968f, true);
      f.column(0.5 * w - 0.171, 0, 0.116, 0.052, 0.052, h, M.metal, 0x665b55, 6, false);
      if (continuous) f.box(0, h - 0.115, 0.046, w, 0.13, 0.287, M.metal, 0x6c625a, true);
      if (continuous && !business && rows <= 4 && b.id % 4) {
        f.box(0, h - 0.062, 0.251, w + 0.268, 0.134, 0.59, M.wood, 0x776454, true);
        f.box(0, h - 0.038, 0.569, w + 0.255, 0.142, 0.139, M.metal, 0x605b54, true);
      }
    }
  }
}

function streets(m, c, world) {
  const height = world.height;
  for (const [x, z, u, v, width] of c.lines) {
    if ((x > -188 && x < 86 && z > -195 && z < 122) || inSquare((x + u) / 2, (z + v) / 2)) continue;
    const d = hypot(u - x, v - z);
    const f = new Frame(m, x, 0, z, (u - x) / d, (v - z) / d);
    const count = Math.ceil(d / 2.75);
    for (let i = 0; i < count; i++) {
      const l = (d * i) / count,
        r = (d * (i + 1)) / count;
      if (width !== 0 && i % 2) continue;
      const point = (p, t) => {
        const [a, , b] = f.p(p, 0, t);
        return [p, height(a, b) + 0.064, t];
      };
      for (const offset of width ? [0] : [-0.724, 0.724]) {
        const a = offset - 0.059,
          b = offset + 0.059;
        f.face(
          point(l, a),
          point(r, a),
          point(r, b),
          point(l, b),
          width ? M.paint : M.metal,
          width ? 0xd2cdba : iron,
        );
      }
    }
  }
  for (const { x, z, y0, u, v, y1, w, d, rail } of c.decks) {
    const f = new Frame(m, x, 0, z, (u - x) / d, (v - z) / d),
      r = w * 0.5 + 0.243;
    f.face([0, y0, r], [d, y1, r], [d, y1, -r], [0, y0, -r], M.granite, 0x77787a);
    for (const s of [-r, r]) {
      f.face([0, y0, s], [d, y1, s], [d, y1 - 0.531, s], [0, y0 - 0.531, s], M.granite, 0xa6a497);
      if (rail) {
        for (const h of [0.329, 0.597, 1.041])
          f.face(
            [0, y0 + h, s],
            [d, y1 + h, s],
            [d, y1 + h + 0.053, s],
            [0, y0 + h + 0.053, s],
            M.metal,
            iron,
          );
        f.box(0, y0 + 0.514, s, 0.073, 1.101, 0.066, M.metal, iron);
      }
    }
  }
}
function vegetation(m, c, region, world) {
  const r = rng(Math.round(c.x * 433 + c.z * 309));
  function tree(x, z, forest) {
    const height = (forest ? 6.5 : 4) + r() * 5.8;
    const f = new Frame(m, x, world.height(x, z), z);
    const color = tint(
      [0x486228, 0x627833, 0x35592c, 0x72823b, 0x3c5e33][Math.floor(r() * 5)],
      0.83 + r() * 0.35,
    );
    f.column(0, -0.311, 0, 0.194, 0.078, height * 0.725, M.wood, 0x544634, 6, false);
    for (let i = 0; i < 12; i++) {
      const size = height * (0.24 + r() * 0.21);
      const angle = r() * PI * 2;
      const radius = (0.032 + r() * 0.151) * height;
      const h = height * (0.491 + 0.337 * r());
      const g = f.at(radius * cos(angle), h, radius * sin(angle), angle + 1.57);
      if (i < 6) {
        const p = [radius * cos(angle), h, radius * sin(angle)];
        const q = [0, h - height * 0.22, 0];
        const dx = 0.052 * sin(angle),
          dz = -0.052 * cos(angle);
        f.face(
          [dx, q[1], dz],
          [-dx, q[1], -dz],
          [p[0] - dx, p[1], p[2] - dz],
          [p[0] + dx, p[1], p[2] + dz],
          M.wood,
          0x57402c,
        );
      }
      g.plane(0, 0, 0, size, size * 1.21, M.canopy, tint(color, 0.75 + r() * 0.591));
      g.at(0, 0, 0, 1.57).plane(0, 0, 0, size * 0.899, size * 1.12, M.canopy, color);
    }
  }
  for (const point of c.points) {
    const [type, x, z] = point;
    if (point.length > 3) {
      streetFixture(m, world, point);
      continue;
    }
    if (type === 'tree') tree(x, z, false);
    const f = new Frame(m, x, world.height(x, z), z);
    if (type === 'bench') {
      f.box(0, 0.477, 0, 1.98, 0.092, 0.521, M.wood, 0x926b44);
      f.box(0, 0.757, -0.21, 1.98, 0.321, 0.082, M.wood, 0x8c6847);
      for (const s of [-0.78, 0.78]) f.box(s, 0.227, 0, 0.1, 0.534, 0.414, M.metal, iron);
    }
    if (type === 'street_lamp') {
      f.column(0, -0.05, 0, 0.083, 0.036, 4.4, M.metal, iron, 7);
      f.column(0, 4.35, 0, 0.115, 0.267, 0.202, M.lamp, 0xffe8ca, 8);
    }
    if (type === 'drinking_water' || type === 'fountain') {
      f.column(0, -0.1, 0, 0.92, 0.993, 0.672, M.granite, 0xaea794, 12);
      f.column(0, 0.572, 0, 0.838, 0.838, 0.017, M.water, 0x54888a, 12);
      f.column(0, 0.2, 0, 0.184, 0.138, 1.32, M.granite, 0xc1b199, 8);
      f.box(0, 1.21, 0.255, 0.056, 0.081, 0.52, M.metal, iron);
      f.column(0, 0.59, 0.511, 0.017, 0.015, 0.621, M.water, 0xb7d3de, 6);
    }
  }
  for (let i = 0; i < 207; i++) {
    const x = c.x + (r() - 0.5) * size,
      z = c.z + (r() - 0.5) * size;
    if (region.sample(x, z) % 128 === 1) tree(x, z, true);
  }
}
function ground(mesh, c, altitude) {
  if (c.x > -256 && c.x < 128 && c.z > -256 && c.z < 128) return;
  const step = 2,
    columns = size / step + 1;
  for (let j = 0; j < columns; j++)
    for (let i = 0; i < columns; i++) {
      const x = c.x - size * 0.5 + i * step,
        z = c.z - size * 0.5 + j * step;
      const y = altitude(x, z);
      mesh.room();
      mesh.vertex([x, y, z], [0, 1, 0], x, z, M.street, 0xffffff, 1);
      if (i && j) {
        const k = mesh.n - 1;
        for (const q of [k - columns - 1, k - columns, k, k, k - 1, k - columns - 1])
          mesh.i[mesh.count++] = q;
      }
    }
}

export function connectCity(gl, world, region) {
  const old = world.height;
  const nearby = new Map(),
    collisions = [];
  // Stream detailed blocks around the viewer. Keep the surveyed silhouettes
  // beyond that radius in flight without rebuilding windows or collision rings.
  const skylineCells = Array.from(region.cells.values()).filter((c) => c.buildings.length);
  function skyline(c) {
    const mesh = new Mesh();
    for (const { id, triangles: t, ox, oz } of c.buildings) {
      if (stationFootprints.has(id)) continue;
      const point = (k) => [ox + t[k] * 0.02, t[k + 1] * 0.02, oz + t[k + 2] * 0.02];
      for (let k = 0; k < t.length; k += 10) {
        const a = point(k + 1),
          b = point(k + 4),
          d = point(k + 7);
        const roof = t[k] !== 0;
        const flat = roof && max(a[1], b[1], d[1]) - min(a[1], b[1], d[1]) < 0.2;
        mesh.face(
          a,
          b,
          d,
          null,
          roof ? 86 : 85,
          flat ? 0x999994 : roof ? roofs[id % roofs.length] : walls[id % walls.length],
        );
      }
    }
    return mesh.upload(gl);
  }
  let landscape = null;
  function horizon() {
    const mesh = new Mesh();
    const columns = 481;
    for (let j = 0; j <= 352; j++)
      for (let i = 0; i < columns; i++) {
        const x = i * 16 - 2048,
          z = j * 16 - 2816;
        mesh.room();
        mesh.vertex([x, region.altitude(x, z) - 1.45, z], [0, 1, 0], i / 480, j / 352, 27, 0xffffff, 1);
        if (i && j) {
          const k = mesh.n - 1;
          for (const q of [k - columns - 1, k - columns, k, k, k - 1, k - columns - 1])
            mesh.i[mesh.count++] = q;
        }
      }
    return mesh.upload(gl);
  }
  world.height = (x, z) => {
    const border = min(x + 256, z + 256, 128 - x, 128 - z);
    if (border > 9) return old(x, z);
    const y = stationGround(x, z, region.altitude(x, z));
    return border <= 0 ? y : mix(y, old(x, z), border / 9);
  };
  world.region = region;
  world.streetLevel = (x, z) => {
    let y = world.height(x, z);
    for (const c of nearby.values()) {
      if (abs(c.x - x) > 76 || abs(c.z - z) > 76) continue;
      for (const { x: a, z: b, y0, u, v, y1, w, d } of c.decks) {
        const t = clamp(((x - a) * (u - a) + (z - b) * (v - b)) / (d * d));
        if (hypot(x - mix(a, u, t), z - mix(b, v, t)) < w * 0.5 + 0.245) y = max(y, mix(y0, y1, t));
      }
    }
    return platformLevel(x, z, rainLevel(x, z, y));
  };
  let station = null;
  const abs = Math.abs;
  world.regionEdges = collisions;
  // Land only on a mapped path, outside all surveyed walls and street furniture.
  world.findPath = (x, z) => {
    world.prepare(x, z);
    const safe = (x, z) => {
      const code = region.sample(x, z);
      if ((code < 133 || code > 136) && !inSquare(x, z)) return false;
      if (inSquare(x, z)) {
        const [a, b] = stationLocal(x, z);
        if (b > 30 && [41, 56.5, 71.65].every((v) => Math.abs(b - v) > 3.75)) return false;
      }
      const inside = (edges) => {
        let filled = false;
        for (const [a, b, u, v] of edges) {
          const t = clamp(((x - a) * (u - a) + (z - b) * (v - b)) / ((u - a) ** 2 + (v - b) ** 2 || 1));
          if ((mix(a, u, t) - x) ** 2 + (mix(b, v, t) - z) ** 2 < 0.4) return true;
          if (b > z !== v > z && x < ((u - a) * (z - b)) / (v - b) + a) filled = !filled;
        }
        return filled;
      };
      if (Math.abs(x) < 323 && Math.abs(z) < 323 && inside(world.colliders)) return false;
      if (station && inSquare(x, z) && inside(station.walls)) return false;
      for (const c of nearby.values()) {
        if (hypot(c.x - x, c.z - z) > 215) continue;
        for (const b of c.buildings) if (inside(b.runs)) return false;
      }
      return true;
    };
    for (let radius = 0; radius < 270; radius += radius < 17 ? 0.9 : 2.5) {
      const n = 1 + Math.ceil(radius * 3.2);
      for (let j = 0; j < n; j++) {
        const u = x + sin((j * 2 * PI) / n) * radius,
          v = z + cos((j * 2 * PI) / n) * radius;
        if (safe(u, v)) return [u, v];
      }
    }
    return null;
  };
  world.fountains.push(
    ...region.features.points
      .filter((p) => p[0] === 'drinking_water' || p[0] === 'fountain')
      .map((p) => p.slice(1)),
  );
  const dispose = (c) => {
    for (const part of ['land', 'solid', 'trees', 'detail']) {
      c[part]?.dispose();
      c[part] = null;
    }
    c.level = undefined;
    c.hasTrees = false;
  };
  function prepare(x, z) {
    const i = Math.floor(x / size),
      j = Math.floor(z / size);
    for (const [k, c] of nearby)
      if (hypot(c.x - x, c.z - z) > 523) {
        dispose(c);
        nearby.delete(k);
      }
    collisions.length = 0;
    if (hypot(x - 517, z - 35) < 600) {
      if (!station) {
        const { mesh, walls } = buildStation(world.uv);
        station = { model: mesh.upload(gl), walls };
      }
      for (const e of station.walls)
        if (
          x > min(e[0], e[2]) - 11 &&
          x < max(e[0], e[2]) + 11 &&
          z > min(e[1], e[3]) - 11 &&
          z < max(e[1], e[3]) + 11
        )
          collisions.push(e);
    }
    for (let u = i - 4; u <= i + 4; u++)
      for (let v = j - 4; v <= j + 4; v++) {
        const cx = (u + 0.5) * size,
          cz = (v + 0.5) * size;
        const distance = hypot(cx - x, cz - z);
        if (distance > 473) continue;
        const c = region.get(cx, cz);
        const id = key(cx, cz);
        if (!nearby.has(id)) {
          const land = new Mesh(),
            solid = new Mesh();
          ground(land, c, world.height);
          for (const b of c.buildings) shell(solid, b);
          streets(solid, c, world);
          c.land = land.upload(gl);
          c.solid = solid.upload(gl);
          nearby.set(id, c);
        }
        if (distance < 289 && !c.hasTrees) {
          const m = new Mesh();
          vegetation(m, c, region, world);
          borders(m, c, world);
          c.trees = m.upload(gl);
          c.hasTrees = true;
        }
        const desired = distance < 140 ? 2 : distance < 320 ? 1 : 0;
        if (c.level !== desired) {
          c.detail?.dispose();
          c.detail = null;
          c.level = desired;
          if (desired) {
            const m = new Mesh();
            for (const b of c.buildings) openings(m, b, world, desired === 2);
            c.detail = m.upload(gl);
          }
        }
        if (distance < 241)
          for (const b of c.buildings)
            for (const e of b.runs) {
              if (
                x >= min(e[0], e[2]) - 12 &&
                x <= max(e[0], e[2]) + 12 &&
                z >= min(e[1], e[3]) - 12 &&
                z <= max(e[1], e[3]) + 12
              )
                collisions.push(e);
            }
      }
  }
  function draw(pos, fwd, shadow, mirror, probe) {
    const high = !shadow && !mirror && !probe && pos[1] - world.height(pos[0], pos[2]) > 10;
    const stationDistance = hypot(pos[0] - 517, pos[2] - 35);
    if (high && !station && stationDistance < 2230) {
      const { mesh, walls } = buildStation(world.uv);
      station = { model: mesh.upload(gl), walls };
    }
    if (station && stationDistance < (shadow ? 294 : high ? 2230 : 554)) station.model.draw();
    if (high) {
      if (!landscape) landscape = horizon();
      landscape?.draw();
      for (const c of skylineCells) {
        const dx = c.x - pos[0],
          dz = c.z - pos[2],
          d = hypot(dx, dz);
        if (d > 2240 || (c.solid && d <= 486) || dx * fwd[0] + dz * fwd[2] < -93 - 0.139 * d) continue;
        if (c.skyline === undefined) c.skyline = skyline(c);
        c.skyline?.draw();
      }
    }
    for (const c of nearby.values()) {
      const dx = c.x - pos[0],
        dz = c.z - pos[2],
        d = hypot(dx, dz);
      if (d > (shadow ? 211 : mirror ? 263 : 486) || (!shadow && dx * fwd[0] + dz * fwd[2] < -93 - 0.139 * d))
        continue;
      if (!mirror) c.land?.draw();
      c.solid?.draw();
      c.detail?.draw();
      if (d < 307) c.trees?.draw();
    }
  }
  return { prepare, draw };
}
