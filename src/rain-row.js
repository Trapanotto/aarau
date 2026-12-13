import { Frame, M } from './mesh.js';
import { mix } from './math.js';

// OSM ways 400224820 and 400224819, snapped to the surveyed party walls
// of Rain 16 (262) and Rain 22 (605). The projection at no. 18 is the stair.
const at16 = [-19.6, 104.757],
  joint = [-23.066, 114.875],
  at22 = [-25.762, 123.202];
const back16 = [-38.467, 96.046],
  rear = [-43.724, 106.908],
  back22 = [-42.521, 117.983];
const white = 0xffffff,
  iron = 0x665f58,
  stone = 0xc3b6a5,
  red = 0x813d2f;
const point = ([x, z], y) => [x, y, z];
const half = (a, b) => a.map((v, i) => (v + b[i]) / 2);
const uv = (height, ...points) => points.flatMap(([x, y]) => [x / 512, y / height]);
const rect = (x0, y0, x1, y1) => uv(768, [x0, y1], [x1, y1], [x1, y0], [x0, y0]);

function wallFrame(mesh, a, b, y) {
  const w = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [x, z] = half(a, b);
  return [new Frame(mesh, x, y, z, (b[0] - a[0]) / w, (b[1] - a[1]) / w), w];
}

// The source photographs were taken obliquely. Interpolate the two edge
// rulings in homogeneous coordinates, including for the raised shutters.
function survey(f, w, h, mat, bl, br, tl, tr, ratio) {
  const xy = (u, v) => {
    const t = u / (u + (1 - u) * ratio);
    return [0, 1].map((i) => mix(mix(bl[i], tl[i], v), mix(br[i], tr[i], v), t));
  };
  return (left, bottom, right, top, z, cols = 1, rows = 1, col = white) => {
    for (let i = 0; i < cols; i++)
      for (let j = 0; j < rows; j++) {
        const a = mix(left, right, i / cols),
          b = mix(left, right, (i + 1) / cols),
          c = mix(bottom, top, j / rows),
          d = mix(bottom, top, (j + 1) / rows);
        f.plane(
          ((a + b) * 0.5 - 0.5) * w,
          (c + d) * 0.5 * h,
          z,
          (b - a) * w,
          (d - c) * h,
          mat,
          col,
          uv(768, xy(a, c), xy(b, c), xy(b, d), xy(a, d)),
        );
      }
  };
}

function shell(mesh, world, outline, top, col, courtyard) {
  const base = -4;
  for (const [i, a] of outline.entries()) {
    const b = outline[(i + 1) % outline.length];
    world.colliders.push([...a, ...b]);
    mesh.face(point(a, base), point(b, base), point(b, top), point(a, top), M.plaster, col);
  }
  // Window rows facing the west courtyard.
  const [g, width] = wallFrame(mesh, outline[courtyard], outline[courtyard + 1], top);
  const n = Math.round(width / 2.42);
  for (let j = 0; j < n; j++)
    for (let k = 0; k < 3; k++) {
      const x = ((j + 0.5) / n - 0.5) * width,
        y = -1.55 - k * 3.11;
      g.plane(x, y, 0.019, 1.08, 1.72, M.glass, 0x898683);
      for (const side of [-1, 0, 1])
        g.box(x + 0.555 * side, y, 0.05, 0.067, 1.79, 0.09, M.paint, 0xeee7de, true);
      g.box(x, y + 0.85, 0.06, 1.17, 0.09, 0.12, M.paint, 0xe9dfd2, true);
      g.box(x, y - 0.88, 0.095, 1.29, 0.1, 0.19, M.granite, stone, true);
    }
}

function downpipe(f, x, h) {
  f.column(x, -0.08, 0.127, 0.055, 0.055, h + 0.2, M.metal, iron, 10);
  for (let y = 0.52; y < h; y += 2.28) f.column(x, y, 0.127, 0.069, 0.069, 0.057, M.metal, 0x514e4a, 10);
}

const entryLevel = 0.52;
const steps = Array.from({ length: 5 }, (_, k) => ({
  depth: 1.86 - k * 0.333,
  width: 3.9 - k * 0.428,
  top: 0.32 + k * 0.149,
}));

// The terrain already rises under the stoop. Only the tread above the
// sampled ground should raise the camera as it approaches the portal.
export function rainLevel(x, z, y) {
  if (x < -25 || x > -17 || z < 106 || z > 114) return y;
  const [a, b] = half(joint, at16);
  const dx = at16[0] - joint[0],
    dz = at16[1] - joint[1],
    w = Math.hypot(dx, dz);
  const u = ((x - a) * dx + (z - b) * dz) / w - 0.132;
  const v = (-(x - a) * dz + (z - b) * dx) / w;
  if (v < 0) return y;
  for (const { depth, width, top } of steps) {
    if (Math.abs(u) > width / 2 || v > depth) break;
    y = Math.max(y, entryLevel + top);
  }
  return y;
}

function rain18(mesh, world) {
  const y = entryLevel,
    h = 10.52;
  const [f, w] = wallFrame(mesh, joint, at16, y);
  const corner = [-41.085, 99.527],
    notch = [-38.261, 100.528];
  shell(mesh, world, [joint, at16, back16, notch, corner, rear], y + h, 0xe3dfd7, 4);
  const photo = survey(f, w, h, 74, [54, 737], [478, 723], [56, 307], [457, 334], 0.916);
  photo(0, 0.142, 1, 1, 0.012, 18, 10);
  // The photo ends above parked bicycles. Continue the plaster down to
  // the plinth using an unobstructed patch, retaining both actual inscriptions.
  photo(0.432, 0.083, 0.605, 0.142, 0.012, 4);
  for (const [l, r] of [
    [0, 0.432],
    [0.605, 1],
  ]) {
    const x = ((l + r) * 0.5 - 0.5) * w;
    f.plane(x, h * 0.071, 0.012, (r - l) * w, h * 0.142, 74, white, rect(80, 531, 200, 568));
    f.box(x, 0.105, 0.034, (r - l) * w, 0.41, 0.074, M.granite, 0xc4b7aa, true);
  }
  f.plane(-1.955, 1.228, 0.021, 1.7, 0.205, 74, white, rect(166, 675, 231, 683));
  f.plane(2.318, 1.208, 0.021, 0.769, 0.315, 74, white, rect(343, 670, 371, 682));
  // The relief uses the same image coordinates as the plaster behind it.
  const axes = [0.115, 0.316, 0.508, 0.697, 0.885];
  for (const [level, [low, high]] of [
    [0.153, 0.347],
    [0.499, 0.669],
    [0.806, 0.956],
  ].entries()) {
    for (const [i, u] of axes.entries()) {
      if (!level && i === 2) continue;
      const x = (u - 0.5) * w;
      f.box(x, low * h + (level ? -0.042 : 0.086), 0.088, 1.59, 0.101, 0.188, M.granite, 0xbdb6a8, true);
      for (const s of [-1, 1]) {
        const a = u + s * 0.08,
          size = level ? 0.041 : 0.049;
        f.box(
          (a - 0.5) * w,
          (low + high) * 0.5 * h,
          0.046,
          size * w,
          (high - low) * h,
          0.064,
          M.wood,
          0x919487,
          true,
        );
        photo(a - size * 0.5, low, a + size * 0.5, high, 0.08);
      }
    }
  }
  // Carved door, stone jambs, brass handle and a flight of five steps.
  for (const s of [-1, 1])
    f.box(0.132 + s * 0.79, 2.172, 0.059, 0.158, 2.692, 0.11, M.granite, 0xb8b4aa, true);
  f.column(-0.093, 1.79, 0.126, 0.019, 0.019, 0.207, M.metal, 0x98733f, 10);
  for (const v of [1.8, 1.981]) f.box(-0.093, v, 0.071, 0.036, 0.038, 0.126, M.metal, 0x99784c);
  for (const { depth, width, top } of steps) {
    f.box(0.132, top * 0.5 - 0.073, depth * 0.5, width, top + 0.14, depth, M.granite, 0xab9d8b);
    f.box(0.132, top - 0.026, depth * 0.5, width + 0.085, 0.068, depth + 0.086, M.granite, 0xd2c4af);
  }
  downpipe(f, w * 0.5 - 0.082, h);
  roof18(mesh, f, w, h, corner, notch);
}

function roof18(mesh, f, w, h, corner, notch) {
  const a = f.p(-w / 2, h, 0.72),
    b = f.p(w / 2, h, 0.72);
  const l = f.p(-w / 2, h + 5.16, -7.25);
  const r = point(half(at16, back16), l[1]);
  const c = point(back16, a[1]),
    d = point(rear, a[1]);
  const tile = 0xb39884;
  mesh.face(a, b, r, l, M.roof, tile);
  mesh.face(l, r, c, d, M.roof, tile);
  mesh.face(c, r, b, null, M.plaster, 0xddd2bf);
  mesh.face(a, l, d, null, M.plaster, 0xddd2bf);
  mesh.face(c, d, point(corner, a[1]), point(notch, a[1]), M.roof, 0x91847b);
  for (const s of [-1, 1]) {
    f.box(s * (w / 4 + 0.749), h - 0.083, 0.351, w * 0.5 - 1.48, 0.17, 0.767, M.wood, 0xe0dcd0);
    f.box(s * (w / 4 + 0.749), h, 0.74, w * 0.5 - 1.48, 0.114, 0.108, M.metal, iron);
    const x = s * 3.49;
    f.box(x, h + 0.65, -1.26, 1.22, 1.42, 1.95, M.wood, 0x6c4031);
    f.plane(
      x,
      h + 0.736,
      -0.274,
      1.16,
      1.23,
      74,
      white,
      s < 0 ? rect(108, 218, 150, 260) : rect(359, 253, 398, 294),
    );
    for (const side of [-1, 1]) {
      const end = x + side * 0.83;
      f.face([x, h + 2, -0.21], [end, h + 1.31, -0.21], [end, h + 1.31, -3], [x, h + 2, -3], M.roof, tile);
      f.face([x, h + 1.31, -0.21], [end, h + 1.31, -0.21], [x, h + 2, -0.21], null, M.wood, 0x69382b);
    }
  }
  f.box(0.14, h + 1.31, -1.85, 3, 3.17, 4.12, M.plaster, 0xdddad0);
  f.plane(
    0.14,
    h + 1.36,
    0.217,
    2.96,
    2.98,
    74,
    white,
    uv(768, [222, 295], [315, 308], [317, 218], [221, 201]),
  );
  f.box(0.14, h + 2.97, -0.92, 3.38, 0.175, 5.13, M.granite, 0xd5cfc0);
  f.box(0.14, h + 3.08, -0.92, 3.48, 0.088, 5.21, M.metal, iron);
  f.face(
    [-1.5, h + 2.874, 0.22],
    [1.78, h + 2.874, 0.22],
    [1.78, h + 2.874, 1.628],
    [-1.5, h + 2.874, 1.628],
    74,
    white,
    uv(768, [232, 191], [313, 207], [352, 150], [240, 127]),
  );
  for (const s of [-1, 1]) {
    const x = 0.14 + s * 1.41;
    f.face([x, h + 1.8, 0.2], [x, h + 2.88, 0.2], [x, h + 2.88, 1.38], null, M.wood, 0x8c857c);
  }
  f.box(3.22, h + 4.42, -6.15, 0.73, 2.49, 0.84, M.plaster, 0xc5ad99);
  f.box(3.22, h + 5.65, -6.15, 0.89, 0.145, 1, M.granite, stone);
}

function rain20(mesh, world) {
  const y = 0.57,
    h = 9.38;
  const [f, w] = wallFrame(mesh, at22, joint, y);
  const r1 = [-45.139, 106.43],
    r2 = [-48.809, 115.286];
  shell(mesh, world, [at22, joint, rear, r1, r2, back22], y + h, 0xded2bb, 3);
  const photo = survey(f, w, h, 75, [125, 705], [412, 733], [126, 343], [409, 218], 1.416);
  photo(0, 0, 1, 1, 0.011, 22, 9);
  for (const u of [0.218, 0.486, 0.806]) {
    for (const [lo, hi] of [
      [0.394, 0.587],
      [0.746, 0.92],
    ]) {
      const x = (u - 0.5) * w;
      f.box(x, lo * h - 0.045, 0.111, 1.39, 0.093, 0.217, M.granite, 0xb7a892, true);
      for (const side of [-1, 1]) {
        const a = u + side * 0.098;
        f.box((a - 0.5) * w, (lo + hi) * h * 0.5, 0.057, 0.425, (hi - lo) * h, 0.088, M.wood, 0x74766b, true);
        photo(a - 0.024, lo, a + 0.024, hi, 0.104);
      }
    }
  }
  downpipe(f, -w * 0.5 + 0.056, h);
  // Farfalla. A separate glazed display sits behind a deep stone reveal.
  const left = -w * 0.38,
    right = w * 0.193,
    width = right - left,
    mid = (left + right) * 0.5;
  const shop = f.at(mid, 0, 0.018);
  shop.plane(0, 1.415, 0.013, width, 2.41, M.shop + 2, 0x847264);
  shop.plane(
    0,
    1.951,
    0.029,
    width,
    1.376,
    75,
    white,
    uv(768, [155, 663], [301, 664], [301, 600], [155, 606]),
  );
  shop.box(0, 0.137, 0.091, width, 0.34, 0.225, M.granite, stone);
  shop.box(0, 0.324, 0.102, width, 0.049, 0.264, M.metal, iron);
  for (const s of [-1, 1]) {
    shop.box(s * (width / 2 + 0.039), 1.401, 0.065, 0.124, 2.48, 0.139, M.granite, 0xcdbaa1);
    shop.box(s * (width / 2 - 0.024), 1.449, 0.059, 0.046, 2.331, 0.105, M.metal, iron);
  }
  shop.box(0, 1.261, 0.066, width, 0.046, 0.106, M.metal, 0x685f53);
  shop.box(0, 2.647, 0.079, width + 0.173, 0.093, 0.15, M.granite, stone);
  shop.box(0, 3.469, 0.164, width + 0.88, 0.123, 0.357, M.metal, iron);
  shop.box(0, 3.415, 0.287, width + 0.71, 0.122, 0.142, M.cloth, 0x373634);
  for (let j = -2; j <= 2; j++) {
    const x = j * 0.863;
    shop.box(x, 0.53, 0.083, 0.683, 0.404, 0.15, M.wood, 0x957c62);
    shop.box(x, 0.748, 0.084, 0.725, 0.04, 0.18, M.paint, 0xcbb192);
    for (let i = -2; i <= 2; i++) {
      const a = x + i * 0.126,
        ht = 0.182 + 0.018 * ((j + i + 4) % 3);
      shop.column(a, 0.766, 0.084, 0.045, 0.044, ht, M.paint, [0xc1a464, 0x975e47, 0x718371][(j + 4) % 3], 8);
      shop.column(a, 0.766 + ht, 0.084, 0.032, 0.032, 0.052, M.metal, 0x42382f, 8);
      shop.box(a, 0.86, 0.127, 0.067, 0.078, 0.006, M.paint, 0xffecd9);
    }
  }
  // Keep the outline of the actual doorway free of the foreground bike.
  for (const [x, width] of [
    [0.231, 0.086],
    [0.483, 0.034],
  ]) {
    f.plane(w * x, 0.688, 0.034, w * width, 1.386, 75, white, rect(337, 566, 358, 599));
  }
  const door = f.at(w * 0.364, 0, 0.019);
  door.plane(0, 1.351, 0.021, 1.68, 2.715, 75, white, rect(330, 604, 394, 724));
  door.box(0, 0.041, 0.131, 1.813, 0.149, 0.357, M.granite, stone);
  for (const s of [-1, 1]) door.box(s * 0.866, 1.371, 0.058, 0.094, 2.789, 0.17, M.granite, 0xcdbaa1, true);
  door.box(0, 2.764, 0.058, 1.826, 0.121, 0.17, M.granite, 0xcdbaa1, true);
  door.column(0.188, 0.859, 0.161, 0.02, 0.02, 0.593, M.metal, 0xbca78c);
  for (const v of [0.905, 1.41]) door.box(0.188, v, 0.104, 0.038, 0.041, 0.131, M.metal, iron);
  gable(mesh, f, w, h, r1, r2);
}

function gable(mesh, f, w, h, r1, r2) {
  const tile = 0xad8f7e;
  const g = f.at(0, h, 0);
  const ridge = point(half(r1, r2), g.y + 4.89);
  const peak = g.p(0, 4.89, -3.24);
  const front = g.p(0, 2.795, 0);
  const backLeft = point(r2, g.y),
    backRight = point(r1, g.y);
  mesh.face(backRight, backLeft, ridge, null, M.plaster, 0xddcdb3);
  mesh.face(point(back22, g.y), backLeft, point(at22, g.y), null, M.roof, tile);
  mesh.face(point(joint, g.y), backRight, point(rear, g.y), null, M.roof, tile);
  // Half-hip over the curved, painted soffit. The two wings return to
  // the long ridge running towards the back of the parcel.
  for (const s of [-1, 1]) {
    const end = s < 0 ? backLeft : backRight;
    const toe = g.p(s * w * 0.5, 0.16, 1.62);
    mesh.face(toe, peak, ridge, end, M.roof, tile);
    mesh.face(g.p(s * w * 0.5, 0, 0), g.p(s * 1.415, 2.795, 0), front, null, M.plaster, 0xe0d6bf);
    mesh.face(g.p(s * w * 0.5, 0, 0), front, g.p(0, 0, 0), null, M.plaster, 0xe0d6bf);
  }
  g.box(0, 0.008, 0.052, w, 0.147, 0.136, M.wood, red);
  g.plane(0, 1.125, 0.061, 2.31, 2.183, 76, white, uv(341, [178, 260], [284, 262], [280, 170], [183, 170]));
  for (const x of [-1.164, -0.389, 0.389, 1.164])
    g.box(x, 1.19, 0.102, 0.088, 2.325, 0.12, M.wood, red, true);
  // Coordinates on the close view of the painted arch (facade26).
  const arc = [
    [-0.5, 0, 1.62, 52, 250, 42, 211],
    [-0.433, 0.725, 1.705, 75, 228, 72, 187],
    [-0.342, 1.599, 1.819, 104, 199, 112, 154],
    [-0.244, 2.149, 1.92, 144, 174, 150, 127],
    [-0.162, 2.524, 1.98, 176, 166, 178, 115],
    [0, 2.57, 1.98, 228, 166, 229, 114],
    [0.162, 2.524, 1.98, 282, 168, 289, 116],
    [0.244, 2.149, 1.92, 312, 181, 319, 131],
    [0.342, 1.599, 1.819, 344, 208, 358, 160],
    [0.433, 0.725, 1.705, 382, 246, 395, 194],
    [0.5, 0, 1.62, 401, 261, 423, 223],
  ];
  for (let i = 1; i < arc.length; i++) {
    const [a, b] = [arc[i - 1], arc[i]];
    const p = ([x, y, z], offset = 0) => [x * w, y + offset, z];
    const back = ([x, y]) => [x * w, y, 0.032];
    const top = ([x, y, z]) => [x * w, Math.min(3.175, 0.16 + (0.5 - Math.abs(x)) * 9.2), z];
    g.face(
      back(a),
      back(b),
      p(b),
      p(a),
      76,
      white,
      uv(341, a.slice(3, 5), b.slice(3, 5), b.slice(5), a.slice(5)),
    );
    g.face(p(a), p(b), p(b, 0.118), p(a, 0.118), M.wood, 0x6f291f);
    g.face(p(a, 0.118), p(b, 0.118), top(b), top(a), M.wood, red);
    mesh.face(g.p(...top(a)), g.p(...top(b)), peak, null, M.roof, tile);
  }
  for (const s of [-1, 1]) {
    const x = s * (w / 2 - 0.41);
    g.box(x, 0.262, 0.845, 0.171, 0.235, 1.753, M.wood, red);
    for (const dx of [-0.084, 0.084])
      g.face([x + dx, -1.61, 0.071], [x + dx, 0.22, 0.071], [x + dx, 0.22, 1.68], null, M.wood, red);
    g.face(
      [x - 0.084, -1.61, 0.071],
      [x + 0.084, -1.61, 0.071],
      [x + 0.084, 0.22, 1.68],
      [x - 0.084, 0.22, 1.68],
      M.wood,
      0x8b4132,
    );
    for (let j = 0; j < 12; j++)
      g.box(x, -1.55 + j * 0.146, 0.166 + j * 0.128, 0.21, 0.08, 0.11, M.wood, 0x742f25);
  }
}

export function rainRow(mesh, world) {
  rain18(mesh, world);
  rain20(mesh, world);
}
