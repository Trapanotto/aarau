import { Mesh, Frame, M, tint } from './mesh.js';
import { PI, cos, sin, hypot, clamp, min, max, mix, rng } from './math.js';
import { stationLocal, stationPoint, ux, uz, units } from './station-data.js';
const white = 0xffffff,
  steel = 0x9ea8ae,
  slate = 0x323940,
  blue = 0x173777,
  dark = 0x171c20,
  cream = 0xf1efeb;
const tex = (w, h, points) => points.flatMap(([x, y]) => [x / w, y / h]);
const square = (x, y, w, h) => [
  [x, y + h],
  [x + w, y + h],
  [x + w, y],
  [x, y],
];
const range = (n, fn) => {
  for (let i = 0; i < n; i++) fn(i);
};
const circle = (n, fn) => range(n, (i) => fn((i * PI * 2) / n, ((i + 1) * PI * 2) / n, i));

// Oriented beams for cables, overhangs, clock indices and vehicle detail.
function beam(f, a, b, r, mat = M.metal, col = steel) {
  const [x, y, z] = a,
    dx = b[0] - x,
    dy = b[1] - y,
    dz = b[2] - z;
  const l = hypot(dx, dz) || 1,
    rx = (-dz / l) * r,
    rz = (dx / l) * r;
  if (!dx && !dz) {
    f.box(x, y + dy * 0.5, z, r * 2, Math.abs(dy), r * 2, mat, col);
    return;
  }
  f.face(
    [x + rx, y, z + rz],
    [x - rx, y, z - rz],
    [b[0] - rx, b[1], b[2] - rz],
    [b[0] + rx, b[1], b[2] + rz],
    mat,
    col,
  );
  f.face([x, y - r, z], [x, y + r, z], [b[0], b[1] + r, b[2]], [b[0], b[1] - r, b[2]], mat, col);
}
function disk(f, x, y, z, r, mat, col, n = 28) {
  circle(n, (a, b) =>
    f.face(
      [x, y, z],
      [x + r * cos(a), y + r * sin(a), z],
      [x + r * cos(b), y + r * sin(b), z],
      null,
      mat,
      col,
    ),
  );
}
function rim(f, x, y, z, r, inner, mat, col, n = 36) {
  const p = (a, r) => [x + r * cos(a), y + r * sin(a), z];
  circle(n, (a, b) => f.face(p(a, r), p(b, r), p(b, inner), p(a, inner), mat, col));
}
function clock(f) {
  // 9 m clear dial, with each tick suspended in front of the curtain wall.
  rim(f, 0, 0, 0.176, 4.54, 4.445, M.metal, 0xe8e9df, 144);
  rim(f, 0, 0, 0.131, 4.55, 4.41, M.paint, 0x505457, 144);
  circle(60, (a, b, i) => {
    const tick = i % 5 === 0;
    const p = (r, t, z) => [cos(a) * r - sin(a) * t, sin(a) * r + cos(a) * t, z];
    const w = tick ? 0.148 : 0.047,
      r = tick ? 3.393 : 4.06;
    for (const [z, c] of [
      [0.201, 0xa5a8a8],
      [0.267, 0x171819],
    ]) {
      f.face(p(r, -w, z), p(4.37, -w, z), p(4.37, w, z), p(r, w, z), M.paint, c);
    }
    f.face(p(r, -w, 0.201), p(r, -w, 0.267), p(4.37, -w, 0.267), p(4.37, -w, 0.201), M.metal, steel);
    beam(f, p(4.17, 0, -0.37), p(4.17, 0, 0.207), 0.028, M.metal, steel);
  });
  disk(f, 0, 0, 0.28, 0.29, M.metal, slate);
  for (const [mat, w, start, end, z, c] of [
    [80, 0.207, -0.76, 2.83, 0.352, 0x17191c],
    [81, 0.144, -0.85, 4.16, 0.401, 0x17191b],
    [82, 0.045, -1.43, 3.39, 0.458, 0xe31724],
  ]) {
    const face = (pts) =>
      f.face(...pts.map(([x, y]) => [x, y, z]), ...(pts.length === 3 ? [null] : []), mat, c, pts.flat());
    face([
      [-w, start],
      [w, start],
      [w, end],
      [-w, end],
    ]);
    if (mat === 82)
      circle(28, (a, b) =>
        face([
          [0, 3.236],
          [0.414 * cos(a), 3.236 + 0.414 * sin(a)],
          [0.414 * cos(b), 3.236 + 0.414 * sin(b)],
        ]),
      );
  }
  disk(f, 0, 0, 0.485, 0.128, M.paint, 0xde1925);
}
function glazedWall(f, w, h, side) {
  const count = Math.round(w / 1.37);
  const dx = w / count;
  // Texture samples follow the perspective of the spans between mullions in the June 2025 image.
  const bands = [
    [
      [521, 194],
      [621, 175],
      [621, 138],
      [521, 161],
    ],
    [
      [524, 153],
      [638, 128],
      [638, 63],
      [524, 96],
    ],
    [
      [628, 128],
      [711, 111],
      [711, 31],
      [628, 58],
    ],
    [
      [432, 120],
      [525, 92],
      [525, 29],
      [432, 67],
    ],
  ];
  const levels = [4.77, 8.68, 12.32, 15.97, 19.64, h];
  f.box(0, h * 0.5 + 2.2, -0.39, w, h - 4.2, 0.44, M.paint, 0x414d53, true);
  for (let row = 0; row < 5; row++) {
    const a = levels[row],
      b = levels[row + 1],
      dh = b - a;
    f.box(0, a, 0.046, w, 0.106, 0.14, M.metal, steel, true);
    for (let i = 0; i < count; i += 3) {
      const n = min(count - i, 3),
        span = n * dx,
        x = (i + n * 0.5) * dx - w * 0.5;
      const band = bands[row === 0 ? 0 : 1 + ((row + (i * 5) / 3) % 3)];
      const shade = [0xa9bdca, 0xd4dbdc, 0xeff6f2, 0xbbc8d0, 0xededef][(row * 5 + i + (row % 3)) % 5];
      f.plane(x, (a + b) * 0.5, -0.011, span + 0.01, dh, 70, shade, tex(840, 507, band));
      if ((row + i) % 11 === 0) {
        f.plane(x, b - dh * 0.3, 0.006, span - 0.04, dh * 0.6, M.glass, 0xa6b5be);
        for (let q = 1; q < 10; q++) f.plane(x, b - q * dh * 0.06, 0.018, span, 0.026, M.paint, steel);
      }
    }
  }
  for (let i = 0; i <= count; i++) {
    const x = i * dx - w / 2;
    f.box(x, (4.7 + h) / 2, 0.047, 0.048, h - 4.7, 0.121, M.metal, 0xc3c7c7, true);
    if (!side && i % 2 === 0) {
      for (const y of [8.66, 12.29, 15.97, 19.64]) f.box(x, y, 0.126, 0.187, 0.065, 0.08, M.metal, 0xe5e8e2);
      beam(f, [x, 4.778, 0.104], [x + dx * 0.94, 8.561, 0.104], 0.035);
    }
  }
  f.box(0, h, 0.151, w + 0.21, 0.156, 0.716, M.metal, steel);
  if (w > 25) f.box(-w * 0.21, h - 3.39, 0.26, w * 0.46, 0.121, 0.483, M.metal, slate);
}
function storefront(f, id, width, uv, index) {
  const w = width - 0.28,
    count = Math.round(w / 1.9),
    pitch = w / count;
  f.box(0, 2.19, -0.233, width, 4.62, 0.368, M.paint, slate);
  f.box(0, 3.762, 0.035, w, 0.774, 0.135, M.metal, 0x393e40);
  f.box(0, 0.075, 0.034, w, 0.253, 0.23, M.granite, 0xb3b2b1);
  for (let j = 0; j < count; j++) {
    const x = (j - (count - 1) * 0.5) * pitch,
      door = j === Math.floor(count / 2);
    f.plane(x, 1.708, 0.075, pitch - 0.046, 3.31, M.shop + ((j + index) % 4), door ? 0x87868a : 0xc1b9b1);
    f.box(x - pitch * 0.5, 1.723, 0.112, 0.057, 3.463, 0.13, M.metal, 0xd0d3d5, true);
    f.plane(x, 3.084, 0.136, pitch, 0.051, M.metal, steel);
    if (door) {
      for (const side of [-1, 1]) f.box(x + side * 0.115, 1.229, 0.188, 0.034, 0.68, 0.081, M.metal, steel);
      f.plane(x, 1.609, 0.16, 0.606, 0.17, M.print, white, uv[id]);
      continue;
    }
    if (index === 1 || index === 2 || index === 3 || index === 5) {
      f.box(x, 0.372, 0.143, pitch - 0.093, 0.64, 0.165, M.wood, 0x89634c);
      for (let s = 0; s < 3; s++) {
        f.box(x, 0.694 + s * 0.319, 0.191, pitch - 0.15, 0.052, 0.206, M.metal, 0x857365);
        for (let k = 0; k < 7; k++) {
          const xx = x + (k - 3) * pitch * 0.113;
          const col =
            index === 2
              ? [0xdba466, 0x99562a, 0xc78037][(s + k) % 3]
              : [0xa14736, 0x795740, 0xf6dbb3, 0x394557][(s + 5 * k + j) % 4];
          if (index === 1) f.column(xx, 0.715 + s * 0.319, 0.18, 0.067, 0.109, 0.071, M.paint, 0xf4ece1, 10);
          else if (index === 2) f.column(xx, 0.715 + s * 0.319, 0.18, 0.105, 0.082, 0.095, M.paint, col, 8);
          else f.box(xx, 0.801 + s * 0.319, 0.201, 0.146, 0.167, 0.122, M.paint, col);
        }
      }
    } else if (j % 3 === 0) {
      f.plane(x, 1.727, 0.154, 0.816, 1.27, 25, white, uv['print' + ((j + index) % 12)]);
    }
  }
  for (const y of [3.361, 4.17]) f.box(0, y, 0.148, w, 0.097, 0.19, M.metal, steel);
  const signW = min(w - 0.28, index === 5 ? 3.39 : index === 3 ? 6.65 : 5.21);
  if (id !== 'bank' && id !== 'migrolino') f.plane(0, 3.764, 0.175, signW, 0.712, M.sign, white, uv[id]);
  if (index === 6) f.plane(-w * 0.339, 3.764, 0.175, 3.717, 0.511, M.sign, white, uv.change);
  if (index === 5) {
    f.box(-w * 0.42, 1.719, 0.173, 1.45, 3.188, 0.152, M.paint, cream);
    f.at(-w * 0.42, 1.719, 0.26).plane(0, 0, 0, 1.45, 0.59, M.print, white, uv[id]);
  }
}
function stationBuilding(f, uv, block) {
  const w = 192;
  f.box(0, 13.95, 11.6, w, 18.96, 22.96, M.paint, 0x585b5f);
  f.box(0, 23.544, 11.6, w + 0.26, 0.16, 23.58, M.granite, 0x929799);
  const north = f.at(0, 0, 0, PI);
  for (const [l, r] of [
    [-96, -60],
    [-60, 0],
    [0, 51],
    [51, 96],
  ]) {
    const x = (r + l) / 2;
    glazedWall(f.at(x, 0, -0.051, PI), r - l, 23.51, false);
    glazedWall(f.at(x, 0, 23.285), r - l, 23.51, true);
  }
  for (const s of [-1, 1]) glazedWall(f.at(s * 96.12, 0, 11.6, -s * PI * 0.5), 23.38, 23.51, true);
  for (let i = -4; i <= 4; i++) {
    f.box(i * 19, 24.081, 11, 9, 0.933, 5.1, M.metal, 0x828b8d);
    for (let j = 0; j < 4; j++) f.box(i * 19 - 3 + j * 2, 24.59, 11, 1.89, 0.11, 4.63, M.paint, 0x263541);
  }
  for (const [index, [id, a, b]] of units.map(([key, , a, b]) => [key, a, b]).entries()) {
    storefront(f.at((a + b) * 0.5, 0, -0.274, PI), id, b - a, uv, index);
  }
  // Ground-floor passages lie along the centre of the hall and connect the square to platform 1.
  for (const [l, r, z, d] of [
    [-96, -92.99, 0, 6],
    [-93, -36, 0.12, 6],
    [-32, 5.6, 0.12, 6],
    [21, 62, 0, 6],
    [66, 96, 0, 6],
    [-96, -82, 11, 23],
    [-70, 5.6, 11, 23],
    [21, 51, 11, 23],
    [60, 96, 11, 23],
  ]) {
    const mid = (l + r) * 0.5;
    block(mid, (z + d) / 2, r - l, d - z);
    f.box(mid, 2, (z + d) / 2, r - l, 4.94, d - z, M.paint, 0x545960);
    for (const [side, depth] of [
      [1, d + 0.046],
      [-1, z - 0.046],
    ]) {
      if (side === -1 && z < 0.2 && (l === -93 || l === -32 || l === 66)) continue;
      const g = f.at(mid, 0, depth, side === -1 ? PI : 0);
      const n = Math.max(1, Math.round((r - l) / 2.41)),
        span = (r - l) / n;
      for (let i = 0; i < n; i++) {
        const x = (i - (n - 1) * 0.5) * span;
        if (side === 1 && d === 23)
          g.plane(
            x,
            1.94,
            0.07,
            span - 0.067,
            3.78,
            72,
            0xccd5d4,
            tex(840, 473, square(49 + 26 * (i % 6), 170, 26, 80)),
          );
        else g.plane(x, 1.955, 0.06, span - 0.054, 3.86, M.glass, 0xd8e4ec);
        g.box(x + span / 2, 2, 0.081, 0.051, 4.13, 0.16, M.metal, 0xb7bec2, true);
      }
    }
  }
  f.box(0, 4.35, 11, w, 0.28, 30.31, M.metal, 0xafb5b7);
  f.box(0, 4.56, -1.66, w, 0.19, 4.53, M.metal, steel);
  f.box(0, 4.42, -3.86, w, 0.359, 0.154, M.metal, 0x929895);
  for (let i = -94; i < 95; i += 3.5) {
    f.box(i, 4.168, -1.86, 2.66, 0.044, 0.157, M.lamp, cream);
    for (const z of [8.4, 15, 21]) f.box(i, 4.18, z, 1.71, 0.037, 0.171, M.lamp, cream);
  }
  for (let i = -94; i < 96; i += 8) {
    f.column(i, 0, 6.4, 0.248, 0.248, 4.42, M.metal, steel, 12);
    f.column(i, 0, 22.73, 0.264, 0.264, 4.42, M.metal, steel, 12);
    block(i, 6.4, 0.45, 0.45);
    block(i, 22.73, 0.45, 0.45);
  }
  // Behind the raised clock is a second glazed skin with projecting standoffs.
  const face = north.at(-13.4, 0, 0.426);
  for (let i = -6; i <= 6; i++) {
    const x = i * 1.064;
    face.box(x, 17.55, 0, 0.058, 11.81, 0.101, M.metal, 0xbfc2bd);
    for (let j = 0; j < 4; j++) face.box(x, 12.02 + j * 3.68, -0.102, 0.113, 0.086, 0.53, M.metal, steel);
  }
  face.box(0, 23.48, 0.159, 13.39, 0.141, 0.927, M.metal, 0x90979b);
  clock(face.at(0, 17.49, 0.42));
  north.plane(-19.31, 11.69, 0.65, 6.19, 1.058, M.sign, white, uv.sbb);
  for (const [x, key] of [
    [13.78, 'rail'],
    [-34, 'under'],
    [64, 'under'],
  ]) {
    const g = f.at(x, 0, -0.248, PI);
    g.box(0, 3.625, 0, 3.76, 0.781, 0.199, M.paint, blue);
    g.plane(0, 3.625, 0.109, 3.69, 0.747, M.sign, white, uv[key]);
    for (const s of [-1, 1]) g.box(s * 1.844, 1.64, 0, 0.078, 3.48, 0.101, M.metal, steel);
  }
  for (const x of [9.26, 18.16, 54.31]) {
    const g = f.at(x, 0, 5.99, PI);
    g.box(0, 2.995, 0, 3.15, 1.157, 0.126, M.paint, dark);
    g.plane(0, 2.995, 0.078, 3.05, 1.069, M.sign, white, uv.departures);
  }
  for (const x of [9.12, 10.43, 18.7]) {
    const g = f.at(x, 0, 11.43, PI);
    g.box(0, 1.04, 0, 1.147, 2.116, 0.72, M.metal, blue);
    g.plane(0, 1.91, 0.37, 1.022, 0.24, M.sign, white, uv.ticket);
    g.box(0, 1.358, 0.38, 0.649, 0.545, 0.103, M.paint, 0x88a4bd);
    g.box(0, 0.632, 0.361, 0.603, 0.247, 0.09, M.paint, dark);
    block(x, 11.43, 1.15, 0.76);
  }
}

function cloud(f, block) {
  const c = f.at(-14, 0, -34.75);
  // Variable perimeter and inflated top/bottom skins of the single pneumatic cushion.
  const shape = (a, r, s) => {
    const radius = 1 + 0.118 * cos(4 * a + 0.36) - 0.077 * cos(6 * a - 0.455) + 0.066 * sin(3 * a);
    const t = r * radius,
      x = 26.08 * t * cos(a),
      z = 13.21 * t * sin(a);
    return [
      x,
      7.038 +
        0.26 * sin(a * 3) * r +
        0.22 * r * cos(a * 4) +
        s * (0.123 + 1.091 * Math.sqrt(Math.max(0, 1 - r * r))),
      z,
    ];
  };
  const uv = (p) => [0.255 + (0.099 * p[0]) / 30, 0.313 + (0.041 * p[2]) / 18];
  circle(96, (a, b, j) => {
    for (const s of [-1, 1]) {
      range(10, (k) => {
        const p = shape(a, k / 10, s),
          q = shape(a, (k + 1) / 10, s),
          r = shape(b, (k + 1) / 10, s),
          t = shape(b, k / 10, s);
        c.face(p, q, r, k ? t : null, 71, 0xd4e2f2, [...uv(p), ...uv(q), ...uv(r), ...uv(t)]);
        if (j % 3 === 0 && k > 0)
          beam(c, [p[0], p[1] + s * 0.035, p[2]], [q[0], q[1] + s * 0.035, q[2]], 0.016, M.metal, slate);
        if (k === 5 || k === 8)
          beam(c, [q[0], q[1] + s * 0.033, q[2]], [r[0], r[1] + s * 0.033, r[2]], 0.022, M.metal, slate);
      });
    }
    c.face(shape(a, 1, -1), shape(b, 1, -1), shape(b, 1, 1), shape(a, 1, 1), M.metal, 0xe3e5df);
  });
  for (const [z, xs] of [
    [-47, [-27, -15, -4]],
    [-35.1, [-33, -21, -8, 5]],
    [-22.89, [-31, -20, -10, 1]],
  ]) {
    for (const x of xs) {
      const angle = (x + 14) * 0.038;
      const dx = 0.658 * sin(angle),
        dz = (z + 35) * -0.034;
      circle(13, (a, b) => {
        const p = (a, t) => [x + dx * t + 0.167 * cos(a), t * 6.927 - 0.139, z + dz * t + 0.167 * sin(a)];
        f.face(p(a, 0), p(b, 0), p(b, 1), p(a, 1), M.metal, steel);
      });
      block(x, z, 0.348, 0.348);
      f.column(x, -0.079, z, 0.279, 0.23, 0.284, M.metal, slate);
      f.column(x + dx, 5.704, z + dz, 0.211, 0.244, 0.996, M.metal, steel);
      f.box(x + dx, 6.311, z + dz, 2.76, 0.212, 0.347, M.metal, steel);
    }
  }
}
function seats(f, block, uv) {
  const red = 0xcf292c;
  for (const [i, x] of [-35, -30, -24, -19, -13, -7, -2, 5].entries()) {
    const z = -11.6 + 1.27 * sin(i * 4.38);
    const g = f.at(x, 0, z);
    const pot = i % 3 === 0;
    const stone = 0xe6cd97;
    g.column(0, -0.05, 0, 1.086, 1.215, 0.17, M.granite, stone, 28);
    g.column(0, 0.119, 0, 1.21, 1.28, 0.309, M.paint, stone, 28);
    g.column(0, 0.428, 0, 1.28, 1.16, 0.101, M.paint, 0xe7cf99, 28);
    if (pot) {
      g.column(0, 0.531, 0, 0.938, 0.929, 0.034, M.paint, 0x464432, 24);
      g.column(0, 0.548, 0, 0.072, 0.033, 2.31, M.wood, 0x6f543e, 8);
      const random = rng(i * 12 + 5);
      range(27, (k) => {
        const a = k * 2.4,
          x = random() * 0.95 * cos(a),
          z = random() * 0.85 * sin(a),
          h = 1.21 + random() * 1.985;
        const q = g.at(x, h, z, a);
        beam(g, [0, 0.53, 0], [x, h, z], 0.021, M.wood, 0x775d48);
        for (const angle of [0, 1.57])
          q.at(0, 0, 0, angle).plane(0, 0, 0, 1.058, 1.175, M.canopy, tint(0x708637, 0.65 + 0.61 * random()));
      });
    } else {
      g.column(0, 0.527, 0, 0.503, 0.325, 0.389, M.paint, stone, 24);
      g.column(0, 0.916, 0, 0.326, 0.262, 0.064, M.paint, stone, 24);
    }
    block(x, z, 1.953, 1.953);
  }
  for (const [j, z] of [-47.4, -35.12, -22.89].entries()) {
    f.box(-14, 0.021, z, 45, 0.156, 3.13, M.granite, 0xb8b7b1);
    for (const s of [-1, 1]) {
      f.box(-14, 0.103, z + 1.423 * s, 45, 0.03, 0.184, M.paint, cream);
      for (let n = 0; n < 3; n++)
        f.box(-14, 0.102, z + s * (0.978 + 0.046 * n), 44.89, 0.023, 0.023, M.paint, 0xe0dace);
    }
    for (const [k, x] of [-34.18, 6.531].entries()) {
      const g = f.at(x, 0.09, z, k ? 0 : PI);
      g.box(0, 1.216, 0, 1.307, 2.305, 0.22, M.metal, slate);
      block(x, z, 1.301, 0.234);
      for (const a of [0, PI]) {
        const side = g.at(0, 0, 0, a);
        side.plane(0, 2.048, 0.122, 1.219, 0.537, M.sign, white, uv['bus' + 'ABCDEF'[2 * j + k]]);
        side.plane(0, 1.526, 0.123, 1.205, 0.492, M.sign, white, uv.departures);
        for (const p of [-0.301, 0.301])
          side.plane(p, 0.846, 0.127, 0.555, 0.78, M.print, white, uv.schedule);
      }
    }
    for (const x of [-27.83, -15.807, -3.73]) {
      const g = f.at(x, 0.11, z);
      g.box(0, 0.146, 0, 2.93, 0.286, 0.416, M.granite, 0x696765);
      g.box(0, 0.321, 0, 3.046, 0.299, 0.493, M.paint, red);
      for (let i = -1; i <= 1; i++) {
        g.box(i * 0.829, 0.666, 0, 0.058, 0.052, 0.564, M.metal, steel);
        for (const s of [-1, 1]) g.box(i * 0.829, 0.497, s * 0.266, 0.059, 0.384, 0.045, M.metal, steel);
      }
      block(x, z, 3.026, 0.513);
      g.column(2.144, 0, 0, 0.252, 0.255, 1.114, M.metal, steel, 16);
      g.plane(2.144, 0.967, 0.26, 0.282, 0.098, M.paint, dark);
    }
  }
  for (let i = 0; i < 8; i++) {
    const x = -51 + (i % 4) * 1.184,
      z = -8.47 + Math.floor(i / 4) * 1.302;
    const g = f.at(x, 0, z, i);
    g.column(0, 0, 0, 0.042, 0.045, 0.46, M.metal, steel);
    for (const s of [-1, 1]) {
      const ring = (a, t) => [
        0.275 * sin(t * PI) * cos(a),
        0.701 + 0.37 * cos(t * PI),
        s * 0.119 + 0.118 * sin(t * PI) * sin(a),
      ];
      circle(12, (a, b) => {
        for (let k = 0; k < 8; k++)
          g.face(
            ring(a, k / 8),
            ring(a, (k + 1) / 8),
            ring(b, (k + 1) / 8),
            k ? ring(b, k / 8) : null,
            M.paint,
            red,
          );
      });
    }
  }
  for (const x of [-73, -43, -17, 7, 48, 81]) {
    f.column(x, -0.146, -15.4, 0.122, 0.091, 10.12, M.metal, steel, 12);
    for (const a of [-0.94, 0.38, 2.12, 3.54]) {
      const g = f.at(x, 9.4, -15.4, a);
      g.box(0, 0, 0.25, 0.055, 0.068, 0.46, M.metal, steel);
      g.box(0, 0, 0.502, 0.291, 0.217, 0.371, M.metal, slate);
      g.plane(0, -0.009, 0.693, 0.262, 0.164, M.lamp, cream);
    }
  }
}
function postBus(f, uv, block, x, z) {
  const g = f.at(x, 0, z);
  block(x, z, 11.85, 2.48);
  g.box(0, 1.685, 0, 11.92, 2.715, 2.473, M.paint, 0xeeab17);
  g.box(0, 0.319, 0, 11.34, 0.412, 2.31, M.metal, dark);
  g.box(0, 0.468, 0, 11.93, 0.215, 2.493, M.paint, 0xc59715);
  g.box(0, 2.305, 0, 11.985, 1.453, 2.512, M.paint, dark);
  g.box(0.427, 3.125, 0, 9.857, 0.209, 2.299, M.metal, 0xdddde1);
  g.box(-2.9, 3.293, 0, 2.849, 0.221, 1.908, M.metal, 0xabaeae);
  const front = g.at(-6, 0, 0, PI * 0.5);
  // Project the 2021 PostAuto photograph on the front and the two separate window bands.
  const depth = (t) => (t * 1.076) / (1 + 0.076 * t);
  for (let k = 0; k < 14; k++) {
    const p = (t) => [90 + 270 * depth(t), 462 + 4 * depth(t)],
      q = (t) => [110 + 252 * depth(t), 151 - 13 * depth(t)];
    const a = k / 14,
      b = (k + 1) / 14;
    front.plane(
      ((a + b) * 0.5 - 0.5) * 2.54,
      1.713,
      0.011,
      2.54 / 14 + 0.001,
      2.76,
      73,
      white,
      tex(840, 525, [p(a), p(b), q(b), q(a)]),
    );
  }
  front.plane(0, 0.486, 0.03, 0.514, 0.147, M.paint, 0xc0bdb1);
  for (const s of [-1, 1]) {
    const side = g.at(0, 0, 1.264 * s, s === -1 ? PI : 0);
    for (let k = 0; k < 20; k++) {
      const a = k / 20,
        b = (k + 1) / 20;
      const uvAt = (t, upper) => {
        const u = (1.949 * t) / (1 + 0.949 * t);
        return [373 + 392 * u, upper ? 149 + 54 * u : 375 - 39 * u];
      };
      side.plane(
        s * ((a + b) / 2 - 0.5) * 11.984,
        2.231,
        0.013,
        0.602,
        1.557,
        73,
        white,
        tex(840, 525, [
          uvAt(s === 1 ? a : b, 0),
          uvAt(s === 1 ? b : a, 0),
          uvAt(s === 1 ? b : a, 1),
          uvAt(s === 1 ? a : b, 1),
        ]),
      );
    }
    side.box(0, 1.412, 0.011, 11.98, 0.093, 0.029, M.paint, 0xbc1725);
    for (const j of [-3.374, 3.48]) {
      const X = j * s;
      disk(side, X, 0.572, 0.051, 0.599, M.paint, 0x1b1d20);
      rim(side, X, 0.572, 0.076, 0.399, 0.286, M.metal, steel);
      disk(side, X, 0.572, 0.084, 0.214, M.metal, slate);
      circle(9, (a) =>
        disk(side, X + 0.233 * cos(a), 0.572 + 0.233 * sin(a), 0.115, 0.036, M.metal, 0x72767a, 6),
      );
    }
    side.box(-5.786 * s, 2.711, 0.239, 0.071, 0.084, 0.525, M.paint, dark);
    side.box(-5.79 * s, 2.468, 0.465, 0.194, 0.42, 0.135, M.metal, dark);
  }
  const rear = g.at(6.017, 0, 0, -PI * 0.5);
  rear.plane(0, 2.17, 0, 2.334, 1.371, M.glass, 0x535657);
  rear.plane(0, 2.646, 0.04, 1.346, 0.301, M.sign, white, uv.dest);
  for (let s of [-1, 1]) rear.plane(0.974 * s, 0.739, 0.056, 0.229, 0.416, M.paint, 0xbb171b);
}

function platforms(f, uv, block) {
  for (const [i, z] of [27, 41, 56.5, 71.65].entries()) {
    const w = i ? 8 : 6;
    const g = f.at(0, 0, z);
    g.box(0, -0.411, 0, 215, 0.816, w, M.granite, 0xb1b0a8);
    for (const s of [-1, 1]) {
      if (!i && s < 0) continue;
      const edge = s * (w * 0.5 - 0.31);
      for (const d of [0, 0.17, 0.22, 0.27])
        g.box(0, 0.026, edge - s * d, 215, 0.036, d ? 0.024 : 0.152, M.paint, 0xf6f4e8);
    }
    g.box(0, 4.375, 0, 204, 0.168, w + 0.624, M.metal, steel);
    for (let j = -12; j <= 12; j++) {
      const x = 8 * j;
      g.box(x, 2.096, 0, 0.251, 4.57, 0.311, M.metal, 0x4c5153);
      block(x, z, 0.255, 0.31);
      g.box(x, 4.124, 0, 0.176, 0.153, w + 0.515, M.metal, slate);
      for (const s of [-1, 1]) {
        beam(g, [x, 3.14, 0], [x, 4.214, s * (w * 0.5 - 0.295)], 0.106, M.metal, slate);
        g.box(x + 2, 4.22, s * 1.56, 3.01, 0.081, 0.212, M.lamp, cream);
        if (j % 2 === 0) {
          const panel = g.at(x, 3.236, s * 1.02, s < 0 ? PI : 0);
          panel.box(0, 0, 0, 2.597, 0.672, 0.159, M.metal, blue);
          panel.plane(
            0,
            0,
            0.084,
            2.555,
            0.638,
            M.sign,
            white,
            uv['gate' + max(0, 2 * i + (s < 0 ? -1 : 0))],
          );
        }
      }
    }
    for (const x of [-49, -21, 20, 51]) {
      for (let j = 0; j < 2; j++) {
        const q = g.at(x + j * 1.25, 0, 0);
        q.box(0, 1.229, 0, 1.199, 2.436, 0.114, M.metal, steel);
        for (const s of [-1, 1]) {
          const p = q.at(0, 0, 0, s === 1 ? 0 : PI);
          p.plane(0, 2.184, 0.07, 1.136, 0.425, M.sign, white, uv.station);
          p.plane(0, 1.201, 0.07, 1.095, 1.521, M.print, white, uv.schedule);
        }
      }
      block(x + 0.617, z, 2.486, 0.21);
    }
  }
  // Ballast, sleepers, rails and catenaries follow the station axis and continue beyond the sheds.
  for (const z of [32.15, 36.03, 46.35, 50.75, 61.56, 65.94, 78.18]) {
    const g = f.at(0, -0.745, z);
    g.box(0, -0.103, 0, 229, 0.29, 3.68, M.slate, 0x988776);
    for (let x = -114; x < 114; x += 0.693) g.box(x, 0.089, 0, 0.226, 0.107, 2.48, M.granite, 0x8d8374, true);
    for (const s of [-1, 1]) {
      g.box(0, 0.211, s * 0.719, 229, 0.172, 0.083, M.metal, 0x735647);
      g.box(0, 0.299, s * 0.719, 229, 0.035, 0.099, M.metal, steel);
    }
    for (const h of [6.04, 6.895]) g.box(0, h, 0, 229, 0.028, 0.028, M.metal, slate);
    for (let x = -110; x < 113; x += 4.77) g.box(x, 6.47, 0, 0.017, 0.851, 0.018, M.metal, slate);
  }
  for (let x = -97; x <= 98; x += 24) {
    f.box(x, 7.278, 54, 0.16, 0.174, 57, M.metal, slate);
    f.box(x, 7.94, 54, 0.145, 0.171, 57, M.metal, slate);
    for (const z of [24.87, 54.24, 75.36]) f.box(x, 4.064, z, 0.205, 8.21, 0.204, M.metal, slate);
    for (let j = 0; j < 56; j++)
      beam(
        f,
        [x, 7.279 + 0.667 * (j % 2), 25.5 + j],
        [x, 7.947 - 0.667 * (j % 2), 26.5 + j],
        0.048,
        M.metal,
        slate,
      );
  }
}

// A stationary regional train at the island platform. Body sections taper at the two driving ends.
function train(f, uv, block) {
  const train = f.at(7, -0.512, 35.48);
  block(7, 35.48, 80, 2.946);
  for (let i = 0; i < 4; i++) {
    const g = train.at((i - 1.5) * 20, 0, 0);
    g.box(0, 0.492, 0, 19.34, 0.531, 2.436, M.metal, 0x29292c);
    g.box(0, 1.882, 0, 19.682, 2.772, 2.851, M.paint, 0xf1f2ed);
    g.box(0, 3.353, 0, 19.662, 0.297, 2.699, M.metal, 0xa0a5ae);
    g.box(0, 3.622, 0, 13, 0.326, 2.197, M.metal, 0x666769);
    for (const side of [-1, 1]) {
      const s = g.at(0, 0, side * 1.429, side === 1 ? 0 : PI);
      s.box(0, 2.259, 0, 19.687, 1.37, 0.038, M.paint, 0x202632, true);
      s.box(0, 0.708, 0.012, 19.691, 0.34, 0.043, M.paint, 0x343b48, true);
      for (let j = -5; j <= 5; j++) {
        const x = j * 1.761;
        if (Math.abs(j) === 3) {
          s.box(x, 1.724, 0.014, 1.641, 2.415, 0.067, M.paint, 0xd11c2e, true);
          for (const k of [-1, 1]) {
            s.plane(x + k * 0.361, 2.237, 0.067, 0.562, 1.07, M.glass, 0x737880);
            s.box(x + k * 0.253, 1.23, 0.084, 0.097, 0.098, 0.039, M.metal, steel);
          }
          s.box(x, 1.724, 0.062, 0.04, 2.398, 0.046, M.paint, dark, true);
        } else {
          s.plane(x, 2.265, 0.04, 1.535, 1.1, M.glass, 0x7795ab);
          s.box(x, 2.67, 0.06, 1.535, 0.036, 0.04, M.metal, dark);
        }
      }
      s.plane(-0.09, 1.24, 0.066, 1.929, 0.397, M.print, white, uv.sbb);
      for (const j of [-8, 8]) disk(s, j, 0.362, -0.236, 0.345, M.metal, slate, 16);
    }
    if (i < 3) g.box(9.97, 1.92, 0, 0.465, 2.88, 2.55, M.metal, dark);
  }
  for (const s of [-1, 1]) {
    const g = train.at(s * 39.837, 0, 0, (-s * PI) / 2);
    const bands = [
      [0.411, 1.24, 1.78],
      [1.05, 1.366, 2.17],
      [1.377, 1.41, 2.04],
      [2.938, 1.3, 0.647],
      [3.26, 1.212, 0.281],
    ];
    for (let j = 0; j < bands.length - 1; j++) {
      const p = (k, s) => [s * bands[k][1], bands[k][0], bands[k][2]];
      g.face(
        p(j, -1),
        p(j, 1),
        p(j + 1, 1),
        p(j + 1, -1),
        j === 2 ? M.glass : M.paint,
        j === 2 ? 0x464a50 : 0xd82327,
      );
      for (const sign of [-1, 1])
        g.face(
          [sign * 1.4, bands[j][0], 0],
          p(j, sign),
          p(j + 1, sign),
          [sign * 1.4, bands[j + 1][0], 0],
          M.paint,
          0xbf2322,
        );
    }
    g.box(0, 2.599, 0.988, 1.67, 0.351, 0.193, M.paint, dark);
    g.plane(0, 2.603, 1.097, 1.545, 0.286, M.sign, white, uv.station);
    g.box(0, 0.736, 1.982, 0.672, 0.47, 0.437, M.metal, dark);
    for (const side of [-1, 1]) g.plane(side * 0.936, 1.024, 2.185, 0.325, 0.153, M.lamp, cream);
  }
}
function hallDetails(f, uv) {
  // Glazed cross walls and cases along the passage, recessed timetable and route panels.
  for (const [x, z, sign, length] of [
    [5.61, 3, 1, 6],
    [20.985, 3, -1, 6],
    [5.61, 17, 1, 12],
    [20.985, 17, -1, 12],
    [-36, 3, 1, 6],
    [-32, 3, -1, 6],
  ]) {
    const g = f.at(x, 0, z, (-sign * PI) / 2);
    const n = Math.round(length / 1.47);
    for (let k = 0; k < n; k++) {
      const xx = ((k - (n - 1) * 0.5) * length) / n;
      g.plane(xx, 1.87, 0.043, length / n - 0.042, 3.746, M.shop + (k % 4), 0x847c71);
      g.box(xx - (length / n) * 0.5, 2, 0.082, 0.057, 4, 0.142, M.metal, steel);
      g.plane(xx, 1.639, 0.131, length / n, 0.039, M.paint, cream);
      if (k === 1 || k === 4) {
        g.box(xx, 1.68, 0.16, 1.147, 1.826, 0.113, M.metal, dark);
        g.plane(xx, 1.68, 0.233, 1.06, 1.743, 25, white, uv['print' + (k + 2)]);
      }
    }
    for (const y of [0.141, 3.722, 4.056]) g.box(0, y, 0.107, length, 0.181, 0.097, M.metal, steel);
  }
  for (let x = -94; x < 96; x += 1.244) f.box(x, 4.162, 11, 0.023, 0.037, 29.88, M.metal, 0x6e7171);
  for (const [x, z, side, key] of [
    [14, 19, 0, 'exit'],
    [14, 17, PI, 'rail'],
    [-35, 8, 0, 'exit'],
    [65, 7, 0, 'exit'],
    [56, 16, PI, 'rail'],
  ]) {
    const g = f.at(x, 3.425, z, side);
    g.box(0, 0, 0, 3.132, 0.659, 0.183, M.metal, blue);
    g.plane(0, 0, 0.102, 3.09, 0.626, M.sign, white, uv[key]);
    for (const s of [-1, 1]) g.box(s * 1.052, 0.511, 0, 0.046, 0.571, 0.044, M.metal, slate);
  }
  for (const x of [29.137, 37.626, 45.618]) {
    const g = f.at(x, 0, -0.233, PI);
    g.box(0, 1.737, 0, 3.036, 2.328, 0.206, M.metal, 0x1a2b44);
    g.plane(0, 2.596, 0.129, 2.921, 0.495, M.sign, white, uv.station);
    for (const k of [-1, 0, 1]) g.plane(k * 0.937, 1.47, 0.123, 0.879, 1.524, M.print, white, uv.schedule);
  }
}
function bank(f, uv) {
  const south = f.at(33.08, 0, -11.624),
    west = f.at(19.768, 0, -30.7, PI * 0.5);
  for (const [g, w] of [
    [south, 25.9],
    [west, 37.3],
  ]) {
    const n = Math.round(w / 1.753),
      span = w / n;
    g.box(0, 11.775, -0.653, w, 15.677, 1.379, M.paint, 0x60625e);
    for (let j = 0; j < 4; j++) {
      const y = 4.032 + j * 3.857;
      for (let k = 0; k < n; k++) {
        const x = (k - (n - 1) / 2) * span;
        g.plane(x, y + 1.656, 0.066, span - 0.048, 2.869, M.glass, k % 7 ? 0xbbbeb6 : 0x676d70);
        g.box(x - span / 2, y + 1.656, 0.085, 0.063, 2.871, 0.134, M.metal, steel);
      }
      g.box(0, y + 0.21, 0.264, w, 0.979, 0.583, M.metal, 0x555753);
      for (let i = 0; i < 10; i++)
        g.box(0, y - 0.189 + i * 0.096, 0.59, w, 0.037, 0.178, M.metal, 0xbcbeb9, true);
    }
    g.box(0, 19.576, 0.153, w + 0.459, 0.263, 1.27, M.granite, 0xabaea9);
  }
  storefront(west.at(0, 0, 0.029), 'bank', 22.95, uv, 8);
  west.plane(0, 3.554, 0.724, 4.68, 0.738, M.sign, white, uv.bank);
  south.plane(-1.08, 3.554, 0.724, 5.27, 0.738, M.sign, white, uv.migrolino);
}

export function buildStation(uv) {
  const mesh = new Mesh(),
    f = new Frame(mesh, 516.7, 0, 34.6, ux, uz);
  const walls = [];
  const block = (x, z, w, d) => {
    const points = [
      [-1, -1],
      [-1, 1],
      [1, 1],
      [1, -1],
    ].map(([a, b]) => stationPoint(x + (a * w) / 2, z + (b * d) / 2));
    points.forEach((p, i) => walls.push([...p, ...points[(i + 1) % 4]]));
  };
  stationBuilding(f, uv, block);
  cloud(f, block);
  seats(f, block, uv);
  postBus(f, uv, block, -8, -28.612);
  platforms(f, uv, block);
  train(f, uv, block);
  hallDetails(f, uv);
  bank(f, uv);
  // The west and east sides of the forecourt are part of the surveyed adjoining blocks.
  for (const [x, z, a, id, w] of [
    [32, -11.43, 0, 'migrolino', 16],
    [-61, -28.111, 0, 'momo', 12],
  ]) {
    const face = f.at(x, 0, z, a);
    storefront(face, id, w, uv, 8);
  }
  // Flanking shopfronts around the hotel and bank.
  for (const [x, z, a, id] of [[-53.11, -31, -PI * 0.5, 'gleis']]) {
    const wall = f.at(x, 0, z, a);
    wall.box(0, 3.464, 0, 4.923, 0.904, 0.208, M.metal, slate);
    wall.plane(0, 3.465, 0.127, 4.753, 0.865, M.sign, white, uv[id]);
  }
  return { mesh, walls };
}
export function stationGround(x, z, h) {
  if (x < 340 || x > 685 || z < -95 || z > 182) return h;
  const [a, b] = stationLocal(x, z);
  const blend = clamp(min((122 - Math.abs(a)) * 0.12, (b + 58) * 0.16, (89 - b) * 0.12));
  const deck = -0.016 - 0.771 * clamp((b - 28.5) / 2);
  return mix(h, deck, blend);
}
export function platformLevel(x, z, y) {
  if (x < 365 || x > 663 || z < -38 || z > 167) return y;
  const [a, b] = stationLocal(x, z);
  if (Math.abs(a) > 107.5) return y;
  for (const z0 of [27, 41, 56.5, 71.65]) if (Math.abs(b - z0) < (z0 === 27 ? 3 : 4)) return 0;
  if (Math.abs(a + 14) < 22.5 && [-47.4, -35.12, -22.89].some((t) => Math.abs(t - b) < 1.57)) return 0.102;
  return y;
}
