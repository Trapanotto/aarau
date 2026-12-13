import { rathausFront } from './rathausgasse.js';
import { shops } from './shops.js';
import { M, Frame, tint } from './mesh.js';
import { PI, cos, sin, max, min, hypot, abs, clamp, rng } from './math.js';

const plaster = [
  0xfff7e6, 0xffe7c6, 0xfffaee, 0xeac6a9, 0xffedd1, 0xffdba0, 0xf8efe6, 0xfffbee, 0xd6dac7, 0xd7b3a3,
  0xf7e9d6, 0xf6d4b6, 0xcbd3d4,
];
const shutters = [0x526757, 0x445342, 0x7f3934, 0x414744, 0x8d5741, 0x395453, 0x75897a, 0x595759, 0x87948a];
const fabric = [0x84322b, 0xefe1bb, 0x3d594a, 0xf6dfbc, 0x80322b, 0xe7d8bb, 0x434d46];
const trim = 0xded6c5,
  iron = 0x333536;
export const colorFor = (i) =>
  shops[i]?.[2] ??
  (i === 709
    ? 0xf5f7fc
    : i === 187
      ? 0xfffbeb
      : i === 473
        ? 0xffefc6
        : plaster[Math.abs(Math.imul(i + 31, 17307)) % plaster.length]);

export function windowUnit(f, x, y, w, h, shutter, uv, lit = false, detail = true) {
  const white = 0xe5dfd2;
  f.plane(x, y, 0.022, w + 0.25, h + 0.23, M.paint, 0x4d433a);
  f.plane(x, y, 0.038, w, h, lit ? M.litGlass : M.glass, 0xffffff);
  for (const s of [-1, 1]) {
    const q = x + s * (w + 0.119) * 0.5;
    f.box(q, y, 0.066, 0.126, h + 0.23, 0.14, M.granite, 0xfff7e6, true);
    f.plane(x + s * (w * 0.5 - 0.028), y, 0.054, 0.064, h, M.paint, white);
    if (shutter) {
      const u = x + s * (w * 0.738 + 0.13);
      f.box(u, y, 0.065, w * 0.47, h + 0.045, 0.059, M.paint, tint(shutter, 0.7), true);
      f.plane(u, y, 0.098, w * 0.47, h + 0.036, M.print, shutter, uv.shutter0);
    }
  }
  f.box(x, y - h / 2 - 0.047, 0.112, w + 0.37, 0.118, 0.315, M.granite, 0xfffbef, true);
  f.box(x, y + h / 2 + 0.052, 0.081, w + 0.235, 0.12, 0.164, M.granite, trim, true);
  f.box(x, y, 0.068, 0.056, h, 0.055, M.paint, white, true);
  f.plane(x, y + h * 0.173, 0.086, w, 0.058, M.paint, white);
  if (detail) {
    f.plane(x, y - h * 0.164, 0.087, w, 0.025, M.paint, white);
    for (const s of [-1, 1]) f.plane(x + w * 0.25 * s, y, 0.08, 0.021, h, M.paint, white);
  }
}

export function lantern(f, x, y, lights) {
  f.box(x, y + 0.31, 0.17, 0.08, 0.12, 0.48, M.metal, iron);
  f.box(x, y + 0.21, 0.41, 0.056, 0.22, 0.055, M.metal, iron);
  f.box(x, y - 0.04, 0.41, 0.22, 0.39, 0.22, M.lamp, 0xffdfa1);
  for (const i of [-1, 1])
    for (const j of [-1, 1])
      f.box(x + i * 0.114, y - 0.04, 0.41 + j * 0.114, 0.021, 0.414, 0.021, M.metal, iron);
  f.column(x, y + 0.15, 0.41, 0.26, 0.069, 0.14, M.metal, iron, 4);
  f.column(x, y - 0.32, 0.41, 0.036, 0.211, 0.092, M.metal, iron, 4);
  lights.push(f.p(x, y, 0.57));
}
export function flag(f, x, y) {
  f.box(x, y, 0.06, 0.155, 0.25, 0.16, M.metal, iron);
  const pole = f.at(x, y, 0, PI * 0.5);
  pole.face(
    [0, -0.025, -0.022],
    [1.91, 0.64, -0.022],
    [1.91, 0.689, 0.022],
    [0, 0.025, 0.022],
    M.metal,
    trim,
  );
  for (let j = 0; j < 18; j++) {
    const a = j / 18,
      b = (j + 1) / 18;
    function p(u, v) {
      return [
        0.22 + u * 1.54,
        0.36 * (0.22 + u * 1.54) - 1.53 * v,
        0.13 * sin(u * PI * 3 + v * 0.85) + 0.06 * sin(u * 10 - v * 2),
      ];
    }
    for (const [v, t] of [
      [0, 0.153],
      [0.153, 0.374],
      [0.374, 0.626],
      [0.626, 0.847],
      [0.847, 1],
    ]) {
      const white = (j >= 7 && j < 11 && v >= 0.153 && t <= 0.847) || (j >= 3 && j < 15 && v === 0.374);
      pole.face(p(a, t), p(b, t), p(b, v), p(a, v), 24, white ? 0xfff9eb : 0xde181d, [
        a,
        t,
        b,
        t,
        b,
        v,
        a,
        v,
      ]);
    }
  }
}
function flowerBox(f, x, y, r) {
  f.box(x, y, 0.27, 0.93, 0.195, 0.28, M.paint, 0x91462d);
  f.box(x, y + 0.091, 0.27, 1, 0.05, 0.32, M.paint, 0xa65c3d);
  for (let j = 0; j < 33; j++) {
    const a = r() * 0.99 - 0.495,
      b = r() * 0.28 - 0.03,
      z = 0.29 + r() * 0.19;
    f.plane(
      x + a,
      y + b,
      z,
      0.068 + r() * 0.093,
      0.055 + r() * 0.1,
      M.leaf,
      j % 3 ? tint(0x44602b, 0.6 + r() * 0.75) : j % 2 ? 0xd62c31 : 0xff6248,
    );
  }
}
function awning(f, x, y, w, seed) {
  const color = fabric[seed % fabric.length],
    stripes = seed % 4 === 0 ? Math.floor(w * 5) : 1;
  const depth = 1.35;
  for (let i = 0; i < stripes; i++) {
    const c = i % 2 ? 0xf1e4cf : color,
      a = x - w * 0.5 + (w * i) / stripes,
      b = a + w / stripes;
    f.face([a, y - 0.61, depth], [b, y - 0.61, depth], [b, y, 0.12], [a, y, 0.12], M.cloth, c);
    f.plane((a + b) * 0.5, y - 0.709, depth, w / stripes + 0.002, 0.201, M.cloth, c);
  }
  for (const s of [-1, 1]) f.box(x + s * (w * 0.5 - 0.14), y - 0.658, 0.72, 0.036, 0.04, 1.29, M.metal, iron);
  f.box(x, y - 0.62, depth - 0.03, w, 0.043, 0.056, M.metal, trim);
}
export function storefront(f, w, h, shop, uv, seed, lights, options = {}) {
  const frame = [0x242625, 0x34332c, 0x6b4e36, 0x253931, 0x4b4037, 0x544d44][seed % 6];
  const count = clamp(Math.round((w - 0.6) / 1.6), 2, 9),
    span = (w - 0.43) / count;
  const top = h - 0.69;
  f.box(0, top * 0.5, 0.036, w - 0.22, top, 0.107, M.paint, frame, true);
  f.box(0, 0.035, 0.16, w - 0.245, 0.14, 0.45, M.granite, 0xd5cabc, true);
  f.plane(0, top * 0.5 + 0.1, 0.102, w - 0.44, top - 0.21, M.shop + (shop % 4), 0xffffff);
  for (let i = 0; i < count; i++) {
    const x = (i - (count - 1) * 0.5) * span,
      door = i === seed % count;
    f.box(x - span / 2, top * 0.5, 0.142, 0.078, top, 0.118, M.metal, frame, true);
    if (door) {
      f.box(x, 1.17, 0.183, 0.049, 2.25, 0.08, M.metal, frame, true);
      for (const s of [-1, 1]) f.box(x + s * 0.102, 1.12, 0.245, 0.026, 0.55, 0.04, M.metal, 0xd3cec1);
      f.box(x, 2.24, 0.154, span, 0.073, 0.076, M.metal, frame, true);
    } else {
      f.box(x, 0.19, 0.141, span, 0.365, 0.162, M.granite, 0xb4a389, true);
      f.box(x, top - 0.49, 0.155, span, 0.056, 0.113, M.metal, frame, true);
      if (i % 3 === 1 && span > 1) f.plane(x, 1.64, 0.141, 0.45, 0.45, M.print, 0xffffff, uv['mark' + shop]);
    }
  }
  f.box(0, top + 0.295, 0.145, w - 0.18, 0.6, 0.236, M.paint, frame, true);
  const width = min(w - 0.42, 4.72);
  f.plane(0, top + 0.295, 0.27, width, 0.556, M.sign, 0xffffff, uv['sign' + shop]);
  f.box(0, h - 0.065, 0.13, w, 0.127, 0.36, M.granite, trim, true);
  if (options.awning && w > 3.25) awning(f, 0, h - 0.19, w - 0.28, seed);
  if (options.sign && w > 3.55) {
    const right = f.at(w * 0.5 - 0.435, h + 0.45, 0, PI / 2);
    right.box(0.59, 0.32, 0, 1.23, 0.049, 0.052, M.metal, iron);
    right.box(0.09, 0.09, 0, 0.14, 0.69, 0.103, M.metal, iron);
    for (const x of [0.51, 0.94]) right.box(x, 0.235, 0, 0.023, 0.23, 0.04, M.metal, iron);
    right.box(0.725, -0.25, 0, 0.829, 0.83, 0.083, M.metal, iron);
    for (const s of [-1, 1])
      right
        .at(0.725, -0.25, 0, s === 1 ? 0 : PI)
        .plane(0, 0, 0.046, 0.776, 0.776, M.sign, 0xffffff, uv['mark' + shop]);
  }
  if (options.lamp && h >= 3.52 && w < 10) lantern(f, -w * 0.5 + 0.33, h + 0.26, lights);
}
export function makeFacade(mesh, side, detail, world) {
  const [id, x, z, x2, z2, top, flat] = side;
  const { height, uv, lights } = world;
  const w = hypot(x2 - x, z2 - z),
    mx = (x + x2) * 0.5,
    mz = (z + z2) * 0.5;
  const y = height(mx, mz),
    h = top - y;
  if (id === 709 && w > 32) return;
  if (id === 95 || id === 571 || id === 145) return;
  if (w < 2.15 || h < 2.75 || id === 201) return;
  const f = new Frame(mesh, mx, y, mz, (x2 - x) / w, (z2 - z) / w);
  if (detail && rathausFront(f, side, w, h, world, { windowUnit, flowerBox, flag, lantern })) return;
  const seed = Math.abs(Math.round(id * 1345 + x * 42 + z * 319)),
    r = rng(seed);
  const onMain = abs(mx - 0.686 * mz) < 13 && mz < 1 && mz > -157;
  const front = onMain || id === 473 || id === 187 || id === 454 || id === 660;
  const levels = max(0, Math.round((h - 3.3) / 3.04)),
    ground = levels ? clamp(h / (levels + 1) + 0.4, 3.04, 3.98) : min(h, 3.48);
  const rows = (h - ground) / max(1, levels);
  const n = max(1, Math.round(w / (2.2 + r() * 0.58))),
    dx = (w - 0.62) / n,
    ww = clamp(dx * 0.492, 0.68, 1.275);
  const shutter = dx > 2.09 && id !== 187 && (r() < 0.75 || id === 473) ? shutters[id % shutters.length] : 0;
  const shop = { 187: 2, 454: 11, 473: 4, 373: 0, 390: 8, 638: 5, 660: 7, 255: 3, 214: 1 }[id] ?? seed % 16;
  const retail = id !== 709 && (front || seed % 4 !== 0) && w > 3.3 && ground >= 2.88;
  if (!detail) {
    for (let level = 0; level < levels; level++) {
      for (let i = 0; i < n; i++) {
        const xx = dx * (i - (n - 1) * 0.5);
        f.plane(xx, ground + rows * (level + 0.5), 0.086, ww, rows * 0.59, M.print, 0xffffff, uv.window);
      }
    }
    if (retail) f.plane(0, ground * 0.46, 0.066, w - 0.51, ground * 0.78, M.shop + (shop % 4), 0xffffff);
    return;
  }
  const mainShop = retail && h > 2.94;
  if (mainShop) {
    storefront(f, w, ground, shop, uv, seed, lights, {
      awning:
        (id === 473 || id === 373 || id === 660 || (seed % 5 === 0 && id !== 95 && id !== 214)) && h > 5,
      sign: id !== 454 && id !== 571 && id !== 95 && (front || seed % 3 === 0),
      lamp: !front ? seed % 6 === 0 : seed % 3 === 1,
    });
  } else {
    f.box(0, 0.21, 0.04, w, 0.61, 0.129, M.granite, 0xb3a894, true);
    const door = clamp(w * 0.37, 1, 1.91);
    f.box(0, 1.24, 0.053, door + 0.31, 2.55, 0.147, M.granite, 0xdacfb6, true);
    f.plane(0, 1.176, 0.135, door, 2.33, M.wood, 0xa68460);
    f.plane(0, 1.86, 0.149, door * 0.79, 0.595, M.glass, 0xffffff);
    f.box(door * 0.338, 0.976, 0.175, 0.068, 0.31, 0.071, M.gold, 0xb69b5a);
    for (let i = 0; i < 2; i++)
      for (const s of [-1, 1]) {
        f.box(s * door * 0.223, 0.43 + i * 0.64, 0.166, door * 0.355, 0.49, 0.049, M.wood, 0x836e59, true);
      }
    if (seed % 3 === 0) lantern(f, -w * 0.5 + 0.28, 2.55, lights);
  }
  for (let level = 0; level < levels; level++) {
    const yy = ground + (level + 0.48) * rows;
    if (rows < 1.9) break;
    for (let i = 0; i < n; i++) {
      const xx = dx * (i - (n - 1) * 0.5),
        wh = min(1.94, rows * (level === levels - 1 ? 0.521 : 0.603));
      windowUnit(f, xx, yy, ww, wh, shutter, uv, r() < 0.22, front);
      if ((level === 0 && front && r() < 0.43) || r() < 0.04) flowerBox(f, xx, yy - wh * 0.5, r);
    }
    if (level === 0 && front) f.box(0, ground + 0.12, 0.055, w, 0.086, 0.17, M.granite, 0xf6ecd4, true);
  }
  if (levels > 0 && flat) {
    const depth = onMain ? 1.04 : 0.57;
    f.box(0, h - 0.139, 0.17, w, 0.158, 0.427, M.granite, trim, true);
    f.face(
      [-w * 0.5, h - 0.09, 0.03],
      [w * 0.5, h - 0.09, 0.03],
      [w * 0.5, h - 0.27, depth],
      [-w * 0.5, h - 0.27, depth],
      M.print,
      0xffffff,
      uv['eaves' + (id % 6)],
    );
    f.face(
      [-w * 0.5, h - 0.19, depth],
      [w * 0.5, h - 0.19, depth],
      [w * 0.5, h + 0.092, -0.17],
      [-w * 0.5, h + 0.092, -0.17],
      M.roof,
      0xb9a59a,
    );
    f.box(0, h - 0.21, depth, w, 0.139, 0.117, M.metal, 0x64594e);
    for (let x = -w * 0.5 + 0.28; x < w * 0.5; x += 1.38)
      f.box(x, h - 0.258, depth * 0.5, 0.079, 0.095, depth, M.wood, 0x92795b);
  }
  if (levels && w > 3.4) {
    const x = -w * 0.5 + 0.125;
    f.column(x, -0.22, 0.125, 0.057, 0.057, h + 0.23, M.metal, 0x767268, 7, false);
    for (let j = 1; j < h; j += 2.34) f.box(x, j, 0.086, 0.168, 0.038, 0.21, M.metal, 0x42433e);
    if ((front && [390, 478, 638, 473, 95, 187, 375, 203, 747].includes(id)) || (!front && seed % 25 === 2))
      flag(f, w * 0.5 - 0.34, ground + 2.56);
  }
  if (onMain && [214, 373, 255, 375].includes(id))
    f.plane(-w * 0.5 + 0.865, ground + 0.43, 0.133, 1.31, 0.325, M.print, 0xffffff, uv.plaque);
}
