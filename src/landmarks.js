import { M, Frame, tint } from './mesh.js';
import { PI, sin, cos, rng } from './math.js';
import { business, photoUV, project } from './rathausgasse.js';
import { lantern, windowUnit } from './facades.js';
const iron = 0x303533,
  limestone = 0xeee5d3,
  copper = 0x27594c;
function hip(f, y, w, d, top, a, b, mat, color) {
  for (let i = 0; i < 4; i++) {
    const g = f.at(0, 0, 0, i * PI * 0.5);
    const [x, z, r, s] = i % 2 ? [d, w, b, a] : [w, d, a, b];
    g.face([-x, y, z], [x, y, z], [r, top, s], [-r, top, s], mat, color);
  }
}
// Front elevation measured against the south and east reference photos.
// The clock, painting and sundial use separate, closer photographs.
function faceSouth(f, w) {
  const white = 0xffffff;
  const surface = f.at(0, 0, 0.014);
  for (let k = 0; k < 2; k++) {
    const y = k ? 3.87 : -1;
    surface.plane(
      0,
      y + 2.44,
      0,
      w,
      4.89,
      42,
      white,
      k ? photoUV(12, 140, 679, 289, 645) : photoUV(12, 140, 739, 289, 708),
    );
  }
  project(surface, 12, w, 6.22, 26.27, 0.014, [
    [0, 135, 740, 291],
    [0.315, 132, 623, 292],
    [0.565, 136, 542, 287],
    [1, 138, 401, 278],
  ]);
  // Stone belt, bevelled sills and sundial gnomon.
  f.box(0, 21.136, 0.076, w + 0.19, 0.177, 0.32, M.granite, 0xd0bd9c);
  f.box(0, 21.257, 0.118, w + 0.27, 0.083, 0.378, M.granite, 0xf4debb);
  f.plane(0, 19.379, 0.087, 6.036, 2.818, 43, white, photoUV(13, 103, 201, 319, 110, 105, 324));
  f.box(0, 17.967, 0.103, 6.098, 0.067, 0.146, M.granite, 0x9c8166);
  f.plane(0, 16.858, 0.113, 3.765, 2.185, 43, white, photoUV(13, 142, 275, 276, 201, 145, 277));
  f.face(
    [0, 17.932, 0.11],
    [0.022, 17.932, 0.11],
    [0.022, 17.205, 1.043],
    [-0.016, 17.205, 1.043],
    M.metal,
    iron,
  );
  const r = 2.345;
  for (let i = 0; i < 80; i++) {
    const p = (j, z) => [r * sin((j * PI) / 40) - 0.081, 29.44 + r * cos((j * PI) / 40), z];
    const uv = (j) => [(211 + 79 * sin((j * PI) / 40)) / 450, (179 - 76 * cos((j * PI) / 40)) / 300];
    f.face(p(i, 0.157), p(i + 1, 0.157), [-0.081, 29.44, 0.157], null, 44, white, [
      ...uv(i),
      ...uv(i + 1),
      211 / 450,
      179 / 300,
    ]);
    f.face(p(i, 0), p(i + 1, 0), p(i + 1, 0.157), p(i, 0.157), M.gold, 0xd8b279);
  }
  f.box(-0.081, 29.44, 0.21, 0.108, 0.11, 0.119, M.gold, 0xd9bf79);
  for (const [height, xs] of [
    [9.2, [-3.4, 3.15]],
    [13.71, [0]],
    [19.37, [-3.44, 3.44]],
    [22.91, [-3.3, 0, 3.13]],
    [27.69, [-3.29, 3.25]],
    [31.09, [-3.52, 3.4]],
  ]) {
    for (const x of xs) {
      const high = height > 25;
      f.box(
        x,
        height - (high ? 0.72 : 1.022),
        0.078,
        high ? 0.683 : 0.576,
        0.067,
        0.203,
        M.granite,
        0xc5b292,
      );
    }
  }
}
function faceEast(g, w) {
  project(g, 19, w, 14.702, 17.865, 0.033, [
    [0, 133, 660, 308],
    [0.355, 129, 590, 314],
    [1, 138, 421, 302],
  ]);
  project(g, 12, w, -0.7, 15.41, 0.031, [
    [0, 137, 741, 290],
    [1, 136, 616, 290],
  ]);
  g.box(0, 21.06, 0.067, w + 0.12, 0.174, 0.323, M.granite, limestone);
}
function gatePhoto(g, north, arch) {
  const idx = north ? 16 : 15;
  const point = (x, y) => {
    const u = north ? (134 + x * 52) / 480 : (243 + x * 50) / 450;
    const v = north
      ? (y > 5.85 ? 348 - (y - 5.85) * 96 : 348 + (5.85 - y) * 37) / 720
      : (584 - y * 41.81) / 675;
    return [u, v];
  };
  const dir = north ? -1 : 1;
  const draw = (x, y, b, t) => {
    const lo = north ? 6.89 : 6.18;
    g.face([x, y, 0.038], [b, t, 0.038], [b, lo, 0.038], [x, lo, 0.038], 30 + idx, 0xffffff, [
      ...point(x, y),
      ...point(b, t),
      ...point(b, lo),
      ...point(x, lo),
    ]);
  };
  for (let j = 0; j < 40; j++) {
    const [x, y] = arch((PI * j) / 40 - PI / 2),
      [b, t] = arch((PI * (j + 1)) / 40 - PI / 2);
    draw((x - 0.004) * dir, y + 0.02, (b + 0.004) * dir, t + 0.02);
  }
  if (north) {
    // Stepped timber gallery over the northern opening.
    g.box(-0.105, 8.008, 0.147, 7.737, 2.131, 0.489, M.wood, 0x743624);
    project(g.at(-0.105, 0, 0), 16, 7.74, 6.906, 2.253, 0.407, [
      [0, 18, 222, 418],
      [1, 19, 122, 416],
    ]);
    g.box(-0.103, 6.899, 0.252, 7.853, 0.155, 0.516, M.wood, 0x8a3926);
    for (let k = -6; k <= 6; k++) g.box(k * 0.572, 6.72, 0.224, 0.111, 0.311, 0.527, M.wood, 0x623727);

    g.plane(3.209, 4.12, 0.071, 0.94, 5.462, 46, 0xffffff, photoUV(16, 287, 546, 344, 252));
    g.plane(-3.078, 4.687, 0.068, 2.03, 4.44, 46, 0xffffff, photoUV(16, 25, 426, 100, 252));
    g.plane(-3.078, 1.29, 0.069, 2.041, 2.652, 46, 0xffffff, photoUV(16, 302, 548, 402, 432));
  } else {
    g.plane(0.15, 7.628, 0.083, 7.54, 2.95, 45, 0xffffff, photoUV(15, 47, 293, 396, 165));
    for (const x of [-2.644, -0.072, 2.499]) {
      g.box(x, 7.189, 0.124, 0.969, 0.085, 0.253, M.granite, 0xd2ba91);
      g.box(x, 8.789, 0.08, 0.991, 0.096, 0.197, M.granite, 0xbcb095);
    }
    g.plane(-0.191, 6.594, 0.168, 0.953, 1.216, 45, 0xffffff, photoUV(15, 201, 322, 248, 261));
  }
}
function tower(mesh, { uv, block }) {
  const f = new Frame(mesh, -6.32, 0.28, 6.21, 0.9648, -0.263);
  block(f, 0, 0, 10.82, 10.16);
  const random = rng(911);
  for (let k = 0; k < 4; k++) {
    const depth = k % 2 ? 5.41 : 5.08,
      w = k % 2 ? 10.16 : 10.82;
    const g = f.at(0, 0, 0, (k * PI) / 2).at(0, 0, depth);
    g.plane(0, 9.75, 0, w, 21.5, M.stone, 0xfdfdf8);
    g.plane(0, 26.63, 0, w, 12.26, M.slate, 0xfbfaf6);
    for (let j = 0; j < (k === 0 || k === 3 ? 0 : 47); j++) {
      const height = 0.67,
        width = 0.49 + 0.49 * random();
      for (const s of [-1, 1]) {
        g.box(
          s * (w - width) * 0.5,
          (j + 0.5) * height,
          0.027,
          width,
          height - 0.02,
          0.095,
          M.granite,
          tint(0xe1d6c3, 0.82 + random() * 0.25),
          true,
        );
      }
    }
    g.box(0, 21.16, 0.026, w + 0.16, 0.28, 0.39, M.granite, limestone);
    g.box(0, 32.47, 0.045, w + 0.19, 0.45, 0.34, M.wood, 0x877567);
    if (k === 0) faceSouth(g, w);
    else if (k === 3) faceEast(g, w);
    else {
      for (const y of [10.38, 19.47, 23.17, 27.51, 31.27])
        for (const x of [-3.47, 3.47]) {
          const h = y > 25 ? 1.26 : 1.74;
          g.box(x, y, 0.069, 0.721, h + 0.319, 0.164, M.granite, limestone, true);
          g.plane(x, y, 0.163, 0.44, h, M.glass, 0x50493e);
        }
      if (k === 2) g.plane(0, 29.42, 0.18, 4.36, 4.35, 40, 0xffffff, photoUV(10, 120, 228, 241, 108));
    }
  }
  hip(f, 32.62, 5.83, 5.51, 34.05, 4.81, 4.56, M.roof, 0x876453);
  hip(f, 34.05, 4.81, 4.56, 42.49, 1.49, 1.49, M.roof, 0x927059);
  for (let k = 0; k < 4; k++) {
    const g = f.at(0, 0, 0, PI * 0.5 * k);
    for (const x of [-1.47, 1.47]) {
      g.box(x, 35.43, 4.071, 0.94, 0.87, 1.41, M.wood, 0x796151);
      g.plane(x, 35.425, 4.789, 0.691, 0.61, M.glass, 0xffffff);
      hip(g.at(x, 0, 4.09), 35.858, 0.65, 0.89, 36.689, 0.03, 0.23, M.roof, 0x99897f);
    }
  }
  // Copper sheet seams and the two bells above the tiled roof.
  for (let i = 1; i <= 13; i++) {
    const t = i / 14;
    const a = 1.102 - 1.035 * t;
    hip(f, 48.63 + 11.15 * t, a, a, 48.71 + 11.15 * t, a - 0.008, a - 0.008, M.metal, 0x193f39);
  }
  hip(f, 42.49, 1.49, 1.49, 44.43, 1.19, 1.19, M.metal, copper);
  f.box(0, 44.45, 0, 2.54, 0.25, 2.54, M.metal, iron);
  for (const x of [-1, 1]) for (const z of [-1, 1]) f.column(x, 44.44, z, 0.138, 0.132, 2.37, M.metal, iron);
  for (const x of [-0.426, 0.414]) {
    f.column(x, 44.974, 0, 0.438, 0.272, 0.279, M.metal, 0x786249, 16);
    f.column(x, 45.233, 0, 0.272, 0.162, 0.61, M.metal, 0x928269, 16);
    f.column(x, 45.816, 0, 0.048, 0.049, 0.94, M.metal, iron);
  }
  f.column(0, 46, 0, 0.093, 0.08, 1.12, M.metal, iron);
  f.box(0, 46.812, 0, 3.54, 0.245, 3.54, M.metal, iron);
  hip(f, 46.93, 1.79, 1.79, 48.63, 1.08, 1.08, M.metal, copper);
  hip(f, 48.63, 1.08, 1.08, 59.78, 0.045, 0.045, M.metal, copper);
  f.column(0, 59.76, 0, 0.068, 0.038, 2.78, M.gold, 0xceaa51);
  f.column(0, 60.68, 0, 0.175, 0.295, 0.282, M.gold, 0xe8bf55);
  f.column(0, 60.96, 0, 0.295, 0.059, 0.322, M.gold, 0xe8bf55);
  f.box(0, 62.06, 0, 0.83, 0.048, 0.049, M.gold, 0xe8bf55);
}
function gate(mesh, { uv, block, lights }) {
  const f = new Frame(mesh, 3.68, 0.28, 7.76, 0.9285, -0.3714);
  const left = -3.67,
    right = 4.12,
    center = -0.35,
    r = 2.415,
    d = 8.68;
  const arch = (t) => [center + r * sin(t), 3.037 + 2.413 * cos(t) + 0.479 * (1 - Math.abs(sin(t)))];
  for (let s = 0; s < 2; s++) {
    const g = s ? f.at(0, 0, -d, PI) : f;
    const dir = s ? -1 : 1;
    for (const [a, b] of [
      [left, center - r],
      [center + r, right],
    ]) {
      g.plane((dir * (a + b)) / 2, 4.32, 0, b - a, 9.86, M.plaster, 0xfffcf2);
      g.box((dir * (a + b)) / 2, 0.34, 0.043, b - a, 0.87, 0.143, M.granite, 0xe0dacf, true);
      g.box(dir * (a === left ? b : a), 1.48, 0.037, 0.176, 3.14, 0.221, M.granite, 0xe8e0c7);
      if (!s) block(f, (a + b) / 2, -d / 2, b - a, d);
    }
    for (let j = 0; j < 40; j++) {
      const t = (j * PI) / 40 - PI * 0.5,
        u = t + PI / 40;
      const [x, y] = arch(t),
        [x2, y2] = arch(u);
      const a = x * dir,
        b = x2 * dir;
      g.face(
        [a, y, 0],
        [b, y2, 0],
        [b, 9.25, 0],
        [a, 9.25, 0],
        M.plaster,
        0xfffcf2,
        [x, -y, x2, -y2, x2, -9.25, x, -9.25].map((v) => v * 0.29),
        1,
      );
      g.face(
        [a, y, 0.097],
        [b, y2, 0.097],
        [b + dir * 0.166 * sin(u), y2 + 0.166 * cos(u), 0.097],
        [a + dir * 0.166 * sin(t), y + 0.166 * cos(t), 0.097],
        M.granite,
        limestone,
      );
      if (!s)
        f.face([x, y, 0.021], [x2, y2, 0.021], [x2, y2, -d], [x, y, -d], M.plaster, 0xc3b7a2, null, 0.38);
    }
    gatePhoto(g, s, arch);
    g.box(0.218 * dir, 9.13, 0.063, right - left + 0.22, 0.252, 0.3, M.granite, limestone);
    g.box(0.218 * dir, 9.39, 0.093, right - left + 0.61, 0.19, 0.57, M.metal, iron);
    lantern(g, dir * 3.04, 3.97, lights);
  }
  for (const [x, a] of [
    [left, -PI / 2],
    [right, PI / 2],
    [center - r, -PI / 2],
    [center + r, PI / 2],
  ]) {
    const inner = x !== left && x !== right;
    const g = f.at(x, 0, -d * 0.5, a);
    g.plane(
      0,
      inner ? 1.12 : 4.35,
      0,
      d + 0.01,
      inner ? 3.88 : 10.02,
      M.plaster,
      inner ? 0xb3a693 : 0xfffaef,
      null,
      inner ? 0.51 : 1,
    );
  }
  for (const z of [-2.25, -6.35]) lantern(f.at(center + r, 0, z, PI / 2), 0, 2.925, lights);
  hip(f.at(0.211, 0, -d * 0.5), 9.39, 4.31, 4.65, 14.689, 3.96, 0.028, M.roof, 0x807b76);
  const dorm = f.at(-0.11, 0, -1.47);
  dorm.box(0, 11.19, 0, 0.944, 0.975, 1.37, M.wood, 0x554337);
  dorm.plane(0, 11.21, 0.694, 0.678, 0.591, M.glass, 0x928678);
  hip(dorm, 11.68, 0.588, 0.802, 12.21, 0.144, 0.561, M.roof, 0x817c78);
}
function arcade(mesh, { uv, block }) {
  const f = new Frame(mesh, -1.48, 0.285, 15.58, 0.248, 0.9688);
  f.box(0, 1.421, 0, 9.31, 3.314, 1.895, M.plaster, 0xf6edd6);
  block(f, 0, 0, 9.31, 1.895);
  const g = f.at(0, 0, 0, PI);
  for (let i = -1; i <= 1; i++) {
    g.box(i * 2.67, 1.43, 1.014, 1.83, 2.31, 0.174, M.wood, 0x5a4b42);
    g.plane(i * 2.67, 1.43, 1.11, 1.72, 2.151, M.shop + 1, 0xdacbbf);
  }
  hip(f, 3.02, 4.993, 1.371, 4.823, 4.671, 0.028, M.roof, 0xa69c94);
  const w = new Frame(mesh, -8.751, 0.34, 20.87, 0.9889, -0.1484);
  w.box(0, 3.168, -1.12, 8.21, 0.29, 3.167, M.granite, 0x9b9386);
  w.face([-4, 3.27, 0.355], [4, 3.27, 0.355], [0, 5.538, 0.355], null, M.plaster, 0xf5edde);
  for (const s of [-1, 1])
    w.face(
      [s * 4.295, 3.17, 0.56],
      [0, 5.7, 0.56],
      [0, 5.7, -4.12],
      [s * 4.295, 3.17, -4.12],
      M.roof,
      0x897970,
    );
  for (const x of [-3.75, -1.23, 1.23, 3.75]) {
    w.column(x, -0.08, 0, 0.145, 0.121, 3.23, M.granite, 0xafa999, 12);
    w.box(x, 3, 0, 0.386, 0.179, 0.386, M.granite, trimColor);
    block(w, x, 0, 0.296, 0.296);
  }
  w.plane(0, 3.681, 0.378, 2.92, 0.518, M.sign, 0xffffff, uv.sign11);
}
const trimColor = 0xafa992;
export function landmarks(mesh, world) {
  townHall(mesh, world);
  innerGate(mesh, world);
  tower(mesh, world);
  gate(mesh, world);
  arcade(mesh, world);
}
function innerGate(mesh, { uv, colliders, lights }) {
  colliders.push([-11.81, -18.73, -16.66, -25.74], [-8.72, -20.22, -13.82, -27.6]);
  for (const g of [
    new Frame(mesh, -10.26, 0, -19.47, 0.901, -0.435),
    new Frame(mesh, -15.24, 0, -26.67, -0.836, 0.55),
  ]) {
    const north = g.ux < 0;
    project(
      g,
      north ? 5 : 6,
      3.59,
      4.923,
      5.738,
      0.114,
      north
        ? [
            [0, 217, 729, 444],
            [1, 215, 394, 456],
          ]
        : [
            [0, 162, 630, 397],
            [1, 148, 277, 397],
          ],
    );
    for (const x of [-1.716, 1.716]) g.box(x, 1.825, 0.048, 0.213, 3.8, 0.178, M.granite, 0xad5447);
    for (const x of north ? [-0.941, 0.982] : [-0.082])
      for (const y of north ? [5.741, 8.448] : [5.59, 8.61])
        g.box(x, y, 0.154, 1.187, 0.089, 0.281, M.granite, north ? 0xad6046 : limestone);
    g.box(0, 10.625, 0.149, 3.71, 0.193, 0.51, M.granite, north ? 0x9d4732 : limestone);
    for (let j = 0; j < 32; j++) {
      const p = (i, r) => [
        sin((i * PI) / 32 - PI / 2) * r,
        3.72 + (1 - Math.pow(Math.abs(sin((i * PI) / 32 - PI / 2)), 1.33)) ** 0.57 * (r - 0.587),
        0.106,
      ];
      g.face(p(j, 1.704), p(j + 1, 1.704), p(j + 1, 1.905), p(j, 1.905), M.granite, 0xad5447);
    }
    for (let j = 0; j < 11; j++) g.box(0, 3.583, -0.05 - j * 0.334, 3.23, 0.139, 0.158, M.wood, 0x4b382a);
  }
  const front = new Frame(mesh, -10.26, 0, -19.47, 0.901, -0.435);
  const rear = new Frame(mesh, -15.24, 0, -26.67, 0.836, -0.55);
  // Measured arch profiles on the two skewed portals.
  const vault = (f, j) =>
    f.p(
      1.708 * sin((j * PI) / 32 - PI / 2),
      3.722 + 1.124 * (1 - Math.abs(sin((j * PI) / 32 - PI / 2)) ** 1.33) ** 0.57,
      0,
    );
  for (let i = 0; i < 32; i++) {
    mesh.face(
      vault(front, i),
      vault(front, i + 1),
      vault(rear, i + 1),
      vault(rear, i),
      M.plaster,
      0xb5a895,
      null,
      0.5,
    );
  }
  function side(a, b) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return new Frame(mesh, (a[0] + b[0]) / 2, 0.31, (a[1] + b[1]) / 2, (b[0] - a[0]) / l, (b[1] - a[1]) / l);
  }
  const leftShop = side([-11.81, -18.73], [-16.66, -25.74]);
  const rightShop = side([-13.82, -27.6], [-8.72, -20.22]);
  for (const [wall, index] of [
    [leftShop, 7],
    [rightShop, 0],
  ]) {
    const f = wall.at(0, 0, 0.042);
    f.box(0, 1.491, -0.085, 8.592, 3.707, 0.162, M.plaster, trimColor);
    business(f, 8.272, 3.27, index === 7 ? 95 : 293, uv);
  }
  const westEnd = side([-19.17, -28.88], [-12.496, -19.547]);
  const eastEnd = side([-8.61, -20.27], [-14.33, -28.54]);
  for (const w of [westEnd, eastEnd]) {
    for (const y of [5.287, 8.296, 10.341])
      for (const x of [-4, -2, 0, 2, 4]) windowUnit(w, x, y, 0.938, 1.39, 0, uv, false);
  }
  const westRear = side([-16.76, -25.68], [-19.17, -28.88]);
  const eastRear = side([-15.989, -38.06], [-19.31, -35.81]);
  for (const f of [westRear, eastRear]) {
    for (const x of [-0.886, 0.886])
      for (const y of [5.066, 7.84, 10.61]) windowUnit(f, x, y, 0.882, 1.584, 0, uv);
    f.box(0, 3.527, 0.042, 4.039, 0.22, 0.243, M.granite, limestone);
  }
  const lock = side([-19.17, -28.88], [-21.99, -26.86]);
  project(lock, 5, 3.439, 3.185, 8.946, 0.081, [
    [0, 521, 856, 779],
    [1, 538, 120, 779],
  ]);
  lock.box(0, 1.535, 0.021, 3.419, 3.471, 0.256, M.plaster, 0xe8dfd2);
  lock.plane(0, 1.533, 0.184, 2.568, 3.214, 35, 0xffffff, photoUV(5, 565, 1028, 747, 857));
  lock.plane(0, 3.794, 0.252, 2.124, 0.899, 35, 0xffffff, photoUV(5, 590, 828, 729, 762));
  const passage = side([-15.99, -38.06], [-19.31, -35.81]);
  passage.box(0, 3.428, 0.098, 4.056, 0.795, 0.331, M.granite, 0xbac7bf);
  passage.plane(0, 3.471, 0.282, 3.119, 0.455, 41, 0xffffff, photoUV(11, 908, 462, 1005, 446));
  for (const s of [-1, 1]) passage.box(1.762 * s, 1.47, 0.083, 0.528, 3.41, 0.443, M.granite, 0xbac7bf);
  for (let j = 0; j < 24; j++) {
    const p = (k, top) => [(k - 12) * 0.128, top ? 3.09 : 2.445 + 0.594 * sin((k * PI) / 24), 0.246];
    passage.face(p(j, 0), p(j + 1, 0), p(j + 1, 1), p(j, 1), M.granite, 0xbac7bf);
  }
  passage.plane(0, 6.718, 0.151, 3.65, 0.582, 41, 0xffffff, photoUV(11, 864, 388, 1017, 364));
  const corner = side([-19.31, -35.81], [-14.1, -28.68]);
  for (const x of [-3.21, -1.07, 1.07, 3.21])
    for (const y of [5.189, 8.326, 10.62]) windowUnit(corner, x, y, 1.014, 1.497, 0, uv, false);
  business(corner, 8.613, 3.313, 293, uv);

  for (const x of [-4.161, 4.161]) corner.box(x, 7.253, 0.076, 0.314, 8.226, 0.191, M.granite, limestone);
  const east = new Frame(mesh, -6.984, 0, -21.13, 0.883, -0.469);
  for (const x of [-0.88, 0.88])
    for (const y of [5.622, 8.534, 10.951]) windowUnit(east, x, y, 0.831, 1.633, 0, uv, y === 5.622);
  east.box(0, 3.849, 0.04, 3.75, 0.21, 0.237, M.granite, limestone);
  const west = new Frame(mesh, -13.383, 0, -19.172, 0.932, -0.362);
  for (const y of [5.21, 8.17, 10.41]) windowUnit(west, 0, y, 0.911, 1.49, 0x49584b, uv);
  lantern(new Frame(mesh, -12.31, 0, -24.56, -0.571, -0.821), 0, 2.85, lights);
}

function townHall(mesh, { uv, lights }) {
  // South-east façade of the Rathaus. The central gable is offset on the surveyed wall.
  const f = new Frame(mesh, -106.206, -1.437, -149.023, 0.6312, -0.7756);
  const g = f.at(0.613, 0, 0.073);
  const white = 0xf5f7fc,
    trim = 0xdedbd1;
  g.box(0, 7.394, 0.059, 9.68, 16.081, 0.117, M.plaster, white);
  f.box(0, 15.365, 0.24, 34.24, 0.271, 0.955, M.metal, 0x4c4840);
  f.box(0, 0.041, 0.123, 33.97, 1.068, 0.196, M.granite, trim);
  for (let j = 0; j < 5; j++) {
    const w = 9.659 - 1.574 * j;
    g.box(0, 15.869 + j * 1.013, 0.473, w, 1.055, 0.994, M.plaster, white);
    for (const s of [-1, 1]) {
      g.box(
        s * (w * 0.5 - 0.336),
        16.427 + j * 1.013,
        0.782,
        j === 4 ? 1.675 : 1.04,
        0.173,
        0.672,
        M.granite,
        0xb0a895,
      );
      g.box(s * (w * 0.5 - 0.137), 15.948 + j * 1.013, 0.922, 0.276, 0.868, 0.318, M.granite, trim);
    }
  }
  g.box(0, 20.445, 0.063, 3.688, 0.124, 2.136, M.granite, trim);
  for (const s of [-1, 1]) g.box(s * 0.611, 21.15, 0.12, 0.368, 1.363, 0.351, M.granite, trim);
  g.column(0, 20.795, 0.18, 0.395, 0.156, 0.661, M.metal, 0x584631, 12);
  g.box(0, 21.889, 0.15, 1.921, 0.231, 0.818, M.granite, trim);
  g.column(0, 21.954, 0.112, 0.039, 0.032, 1.69, M.gold, 0xceaa51);
  g.column(0, 22.169, 0.112, 0.171, 0.161, 0.227, M.gold, 0xceaa51);
  // Trace the clock surround, including the finial above the dial, in the Rathaus photo.
  const profile = [
    [0, 330],
    [17, 325],
    [30, 314],
    [37, 303],
    [38, 288],
    [44, 283],
    [53, 277],
    [56, 270],
    [34, 269],
    [29, 259],
    [17, 251],
    [14, 244],
    [7, 240],
    [3, 214],
    [0, 210],
  ];
  for (let j = 1; j < profile.length; j++) {
    const [a, y0] = profile[j - 1],
      [b, y1] = profile[j];
    const p = (x, y, z) => [x * 0.031, 16.672 + (293 - y) * 0.031, z];
    g.face(
      p(-a, y0, 1.137),
      p(a, y0, 1.137),
      p(b, y1, 1.137),
      p(-b, y1, 1.137),
      38,
      0xf2ead8,
      photoUV(8, 392 - a, y0, 392 + a, y1, 392 - b, 392 + b),
    );
    for (const s of [-1, 1])
      g.face(
        p(s * a, y0, 1.137),
        p(s * b, y1, 1.137),
        p(s * b, y1, 0.966),
        p(s * a, y0, 0.966),
        M.granite,
        trim,
      );
  }
  for (const x of [-4.687, 4.687, -17.177, 16.034]) {
    g.box(x, 7.47, 0.19, 0.474, 16.23, 0.374, M.granite, trim);
    for (let i = 0; i < 4; i++) g.box(x, 3.555 + 3.943 * i, 0.238, 0.72, 0.19, 0.566, M.granite, 0xe5e2d9);
  }
  for (let k = -5; k <= 5; k++) {
    const central = Math.abs(k) < 2;
    const x = central ? k * 2.74 : (k < 0 ? -1 : 1) * (6.61 + (Math.abs(k) - 2) * (k < 0 ? 2.945 : 2.593));
    const face = g.at(x, 0, central ? 0.128 : 0.016);
    for (const y of [5.43, 9.42, 13.232]) {
      windowUnit(face, 0, y, 1.223, 2.51, central ? 0 : 0x778995, uv, false, true);
      if (central) {
        face.box(0, y - 1.245, 0.29, 1.294, 0.203, 0.344, M.metal, 0x2f3831);
        for (let i = -4; i <= 4; i++)
          face.plane(
            i * 0.137,
            y - 1.101 + 0.085 * sin(i * 2.1),
            0.41,
            0.285,
            0.267,
            M.leaf,
            i % 3 ? 0x3b5328 : 0x9b4034,
          );
      }
    }
    if (k === 0 || Math.abs(k) === 2) {
      const w = k === 0 ? 1.981 : 1.45;
      face.box(0, 1.449, 0.111, w + 0.398, 3.451, 0.255, M.granite, trim);
      face.plane(0, 1.27, 0.252, w, 3.38, M.wood, 0x775136);
      for (const s of [-1, 1]) {
        for (let j = 0; j < 3; j++)
          face.box(s * w * 0.24, 0.574 + j * 0.925, 0.286, w * 0.404, 0.813, 0.06, M.wood, 0x683b21);
        face.box(s * 0.088, 1.264, 0.374, 0.033, 0.296, 0.047, M.gold, 0xb89e63);
      }
      if (central) face.plane(0, 1.415, 0.33, w, 3.061, 38, 0xffffff, photoUV(8, 358, 819, 424, 724));
    } else windowUnit(face, 0, 1.986, 1.222, 1.897, 0, uv);
  }
  g.box(0, 3.657, 0.684, 3.272, 0.212, 1.385, M.granite, trim);
  g.box(0, 4.578, 1.337, 3.103, 0.061, 0.057, M.metal, iron);
  for (let i = -9; i <= 9; i++) g.box(i * 0.17, 4.166, 1.337, 0.029, 0.816, 0.029, M.metal, iron);
  for (const s of [-1, 1]) lantern(g, s * 1.68, 2.288, lights);
}
