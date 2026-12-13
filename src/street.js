import { M, Frame, tint } from './mesh.js';
import { PI, sin, cos, hypot, rng, unit, cross, sub, add, mul } from './math.js';

const iron = 0x393935;
function pipe(f, start, end, r, color = iron, count = 6) {
  const a = f.p(...start),
    b = f.p(...end),
    dir = unit(sub(b, a));
  const u = unit(cross(dir, Math.abs(dir[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0])),
    v = cross(dir, u);
  const offset = (i) => add(mul(u, r * cos((i * 2 * PI) / count)), mul(v, r * sin((i * 2 * PI) / count)));
  for (let i = 0; i < count; i++) {
    const s = offset(i),
      t = offset(i + 1);
    f.mesh.face(add(a, s), add(a, t), add(b, t), add(b, s), M.metal, color);
  }
}
function bicycle(f, color) {
  for (const x of [-0.56, 0.56]) {
    const rim = (i, r) => [x + r * cos((i * PI) / 16), 0.344 + r * sin((i * PI) / 16), 0];
    for (let i = 0; i < 32; i++) {
      pipe(f, rim(i, 0.332), rim(i + 1, 0.332), 0.019, 0x181718);
      pipe(f, rim(i, 0.307), rim(i + 1, 0.307), 0.007, 0xb1ada1);
      if (i % 2 === 0) pipe(f, [x, 0.344, 0], rim(i, 0.304), 0.0026, 0x9a9995, 3);
    }
  }
  const rear = [-0.56, 0.344, 0],
    pedal = [-0.071, 0.285, 0],
    seat = [-0.193, 0.739, 0],
    head = [0.352, 0.79, 0],
    bar = [0.304, 0.967, 0];
  for (const [a, b] of [
    [rear, pedal],
    [rear, seat],
    [pedal, seat],
    [seat, head],
    [pedal, head],
    [head, [0.56, 0.344, 0]],
  ])
    pipe(f, a, b, 0.021, color, 9);
  pipe(f, seat, [-0.217, 0.921, 0], 0.015, 0xbdbab2);
  f.box(-0.241, 0.93, 0, 0.245, 0.058, 0.136, M.wood, 0x482f22);
  pipe(f, head, bar, 0.017, 0xa8a59f);
  pipe(f, [0.304, 0.967, -0.282], [0.304, 0.967, 0.282], 0.018, iron);
  for (const s of [-1, 1]) {
    pipe(f, [0.19, 0.984, s * 0.273], [0.304, 0.967, s * 0.282], 0.023, 0x302621);
    pipe(f, pedal, [0.034, 0.27, s * 0.125], 0.009, iron);
    f.box(0.034, 0.27, s * 0.152, 0.089, 0.034, 0.115, M.metal, iron);
  }
  pipe(f, pedal, [0.084, 0.053, 0.25], 0.012, iron);
  f.box(-0.574, 0.693, 0, 0.101, 0.049, 0.114, M.paint, 0xae3123);
}
function planter(f, r) {
  f.column(0, -0.04, 0, 0.226, 0.349, 0.559, M.granite, 0xbc704a, 16);
  f.column(0, 0.473, 0, 0.375, 0.371, 0.096, M.granite, 0xc17f52, 16);
  f.column(0, 0.569, 0, 0.333, 0.332, 0.004, M.wood, 0x382d1c, 16);
  const h = 0.59 + r() * 0.23;
  for (let j = 0; j < 15; j++) {
    const a = r() * PI * 2,
      d = r() * 0.374;
    const g = f.at(d * sin(a), 0, d * cos(a), a);
    const top = 0.58 + h * (0.51 + r() * 0.49);
    pipe(g, [0, 0.533, 0], [0.027, top, 0], 0.009, 0x44542a, 4);
    for (let i = 0; i < 16; i++) {
      const x = r() * 0.328 - 0.164,
        y = r() * (top - 0.59) + 0.59,
        z = r() * 0.304 - 0.152;
      const size = 0.047 + r() * 0.087;
      g.plane(x, y, z, size * 1.32, size, M.leaf, tint(0x4e652e, 0.55 + r() * 0.92));
    }
    for (let i = 0; i < 8; i++)
      g.plane(
        r() * 0.141 - 0.064,
        top + 0.093 * r(),
        r() * 0.158 - 0.084,
        0.072,
        0.074,
        M.leaf,
        i % 3 ? 0xb72022 : 0xe5433e,
      );
  }
}

// The channel follows the long axis of Rathausgasse. Individual granite
// edge stones and open water alternate with flush cast-iron grates.
function stadtbach(place) {
  const a = [-21.66, -39.53],
    b = [-92.28, -140.662];
  const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const length = hypot(b[1] - a[1], b[0] - a[0]),
    count = Math.ceil(length);
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    const f = place(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, angle);
    const l = length / count;
    f.box(0, 0.012, 0, l + 0.001, 0.045, 0.573, M.water, 0x1c2b29);
    for (const s of [-1, 1]) {
      for (let j = -1; j <= 1; j++) {
        f.box(
          (l * j) / 3,
          0.021,
          s * 0.329,
          l / 3 - 0.007,
          0.074,
          0.124,
          M.granite,
          tint(0xd3c7b3, 0.92 + 0.07 * sin(i + j)),
        );
      }
      f.box(0, 0.041, s * 0.25, l, 0.053, 0.026, M.metal, iron);
    }
    if (i % 12 < 4 || i > 108 || i < 20) {
      for (let k = -4; k <= 4; k++) f.box(0, 0.059, k * 0.053, l - 0.009, 0.025, 0.016, M.metal, iron);
      for (let k = -8; k <= 8; k++) f.box((k * l) / 17, 0.053, 0, 0.012, 0.016, 0.493, M.metal, iron);
    }
  }
}

function artWalk(place, world) {
  const { uv, block } = world;
  const f = place(-32.34, -50.64, -0.608);
  for (const [center, key] of [
    [-2.49, 'aargauBanner'],
    [2.49, 'aarauBanner'],
  ]) {
    const rect = uv[key];
    if (!rect) continue;
    const p = (u, v) => {
      const x = center + 1.922 * (u - 0.5) * (1 - 0.056 * v);
      return [
        x,
        6.428 + 0.0063 * x * x - 1.967 * v + 0.069 * v * sin(u * 5),
        v * (0.196 * sin(8 * u + v) + 0.154),
      ];
    };
    const t = (u, v) => [rect[0] + (1 - u) * (rect[2] - rect[0]), rect[5] + v * (rect[1] - rect[5])];
    for (let i = 0; i < 24; i++)
      for (let j = 0; j < 6; j++) {
        const l = i / 24,
          r = (i + 1) / 24,
          b = (j + 1) / 6,
          a = j / 6;
        f.face(p(l, b), p(r, b), p(r, a), p(l, a), 28, 0xffffff, [
          ...t(l, b),
          ...t(r, b),
          ...t(r, a),
          ...t(l, a),
        ]);
      }
  }
  for (const [x, z, c] of [
    [-34.22, -45.827, 0x472532],
    [-38.24, -51.175, 0x413238],
    [-30.986, -42.327, 0x512232],
  ]) {
    const g = place(x, z, 0.416);
    g.column(0, 0.014, 0, 0.035, 0.033, 2.812, M.wood, 0x6f5848, 8);
    g.column(0, 2.713, 0, 0.078, 0.049, 0.183, M.metal, iron, 8);
    for (let j = 0; j < 10; j++) {
      const edge = (i, h) => [1.677 * cos(i * PI * 0.2), h, 1.677 * sin(i * PI * 0.2)];
      const cloth = tint(c, 0.93 + 0.072 * cos(j * 1.41));
      g.face(edge(j, 2.26), edge(j + 1, 2.26), [0, 2.827, 0], null, M.cloth, cloth);
      g.face(edge(j, 2.128), edge(j + 1, 2.128), edge(j + 1, 2.26), edge(j, 2.26), M.cloth, cloth);
      pipe(g, [0, 2.765, 0], edge(j, 2.218), 0.014);
    }
  }
  for (const [x, z] of [
    [-34.919, -62.926],
    [-36.02, -64.354],
    [-36.864, -65.419],
  ]) {
    const g = place(x, z, 1.192 + x);
    g.column(0, 0, 0, 0.241, 0.238, 0.069, M.metal, iron, 8);
    g.column(0, 0.068, 0, 0.023, 0.022, 1.83, M.metal, iron, 8);
    for (let i = 0; i < 6; i++) {
      const shelf = g.at(0, 0, 0, (i * PI) / 3);
      shelf.box(0, 1.116, 0.239, 0.252, 1.333, 0.032, M.metal, iron);
      for (let j = 0; j < 7; j++) {
        const row = (7 * i + j) % 7,
          top = 500 + row * 9;
        const u = 470 + ((3 * i + j) % 5) * 13;
        shelf.plane(0, 0.564 + j * 0.187, 0.259, 0.246, 0.181, 41, 0xffffff, [
          u / 1080,
          (top + 17) / 720,
          (u + 18) / 1080,
          (top + 17) / 720,
          (u + 18) / 1080,
          top / 720,
          u / 1080,
          top / 720,
        ]);
        shelf.box(0, 0.477 + 0.187 * j, 0.273, 0.251, 0.014, 0.048, M.metal, iron);
      }
    }
    block(g, 0, 0, 0.58, 0.58);
  }
}

export function streetDetails(mesh, world) {
  const { height, block, lights } = world;
  const place = (x, z, a) => new Frame(mesh, x, height(x, z), z, cos(a), sin(a));
  stadtbach(place);
  artWalk(place, world);
  for (const [x, z, a, c] of [
    [0.864, 22.04, 1.343, 0x515956],
    [1.27, 23.01, 1.208, 0x7a2921],
    [10.66, 14.42, 0.988, 0x22353c],
    [-6.44, -8.034, 1.07, 0x687873],
    [-26.89, -37.5, 0.97, 0x564535],
    [-42.6, -56.75, 0.93, 0x275443],
    [-50.156, -83.9, 0.923, 0x994335],
  ]) {
    const f = place(x, z, a);
    bicycle(f, c);
    block(f, 0, 0, 1.73, 0.251);
  }
  const r = rng(4217);
  for (const [x, z] of [
    [11.73, 32.73],
    [13.69, 40.82],
    [1.85, 26.516],
    [5.882, 47.31],
    [-3.41, -10.38],
    [-34.79, -47.29],
    [-26.6, -51.29],
    [-18.7, -37.8],
    [-49.98, -80.12],
    [-57.38, -77.9],
  ]) {
    const f = place(x, z, 0);
    planter(f, r);
    block(f, 0, 0, 0.574, 0.574);
  }
  for (const [x, z] of [
    [-3.71, -6.64],
    [-18.02, -28.4],
    [-32.34, -50.64],
    [-47.29, -71.13],
    [-60.524, -90.18],
    [-77.51, -111.4],
    [-93.644, -134.771],
  ]) {
    const g = place(x, z, -0.608);
    for (let j = -15; j < 15; j++) {
      const p = (j) => [j * 0.77, 6.43 + j * j * 0.00376, 0];
      pipe(g, p(j), p(j + 1), 0.011, 0x1b1c1f, 4);
    }
    g.column(0, 6.16, 0, 0.045, 0.035, 0.296, M.metal, iron);
    g.column(0, 6.006, 0, 0.237, 0.091, 0.166, M.metal, iron, 16);
    g.column(0, 5.884, 0, 0.141, 0.202, 0.12, M.lamp, 0xffdeab, 12);
    lights.push(g.p(0, 5.785, 0));
  }
  for (const [x, z] of [
    [6.09, 38.323],
    [4.28, 15.79],
    [-3.855, -7.93],
    [-27.248, -42.41],
    [-39.851, -62.33],
    [-68.62, -102.323],
  ]) {
    const f = place(x, z, 0.235);
    f.column(0, -0.077, 0, 0.348, 0.348, 0.09, M.metal, 0x4a4840, 32);
    f.column(0, 0.012, 0, 0.308, 0.307, 0.005, M.metal, 0x333531, 32);
    for (let i = -5; i <= 5; i++) {
      const half = Math.sqrt(0.081 - i * i * 0.00245);
      f.box(i * 0.049, 0.018, 0, 0.013, 0.004, half * 2, M.metal, 0x56554b);
    }
  }
}
