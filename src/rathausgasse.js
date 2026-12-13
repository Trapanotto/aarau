import { Frame, M, tint } from './mesh.js';
import { PI, min, max, cos, sin, mix, rng, clamp } from './math.js';
import { shops } from './shops.js';

const iron = 0x2b2a26,
  stone = 0xeee6d8,
  white = 0xffffff;
const dimensions = [
  [560, 747],
  [560, 747],
  [560, 747],
  [780, 780],
  [720, 541],
  [780, 1247],
  [720, 1080],
  [600, 1118],
  [720, 1008],
  [600, 450],
  [780, 544],
  [1080, 720],
  [560, 935],
  [450, 300],
  [450, 300],
  [450, 675],
  [480, 720],
  [560, 443],
  [500, 442],
  [500, 954],
];

// Survey coordinates on the reference images, ordered left to right, floor to roof.
// The changing width of the source quadrilateral compensates for lens perspective.
export function photoUV(i, x0, y0, x1, y1, a = x0, b = x1) {
  const [w, h] = dimensions[i];
  return [x0 / w, y0 / h, x1 / w, y0 / h, b / w, y1 / h, a / w, y1 / h];
}
export function project(f, i, w, y, h, depth, rows) {
  for (let j = 1; j < rows.length; j++) {
    const [t0, left, v, right] = rows[j - 1],
      [t1, a, u, b] = rows[j];
    const p = (s, t) => [(s * w) / 2, y + h * t, depth];
    const line = (t) => [mix(left, a, t), mix(v, u, t), mix(right, b, t)];
    for (let n = 0; n < 5; n++) {
      const [l, y0, r] = line(n / 5),
        [l1, y1, r1] = line((n + 1) / 5);
      const lo = mix(t0, t1, n / 5),
        hi = mix(t0, t1, (n + 1) / 5);
      f.face(p(-1, lo), p(1, lo), p(1, hi), p(-1, hi), 30 + i, white, photoUV(i, l, y0, r, y1, l1, r1));
    }
  }
}
function railing(f, x, y, w, gold = false) {
  f.box(x, y, 0.193, w, 0.087, 0.342, M.granite, stone);
  for (const h of [0.084, 0.491]) f.box(x, y + h, 0.296, w, 0.029, 0.032, M.metal, iron);
  for (const s of [-1, 1]) f.box(x + s * w * 0.484, y + 0.491, 0.186, 0.029, 0.03, 0.269, M.metal, iron);
  const count = Math.ceil(w / 0.169);
  for (let i = 0; i <= count; i++) {
    const a = x + w * (i / count - 0.5);
    f.box(a, y + 0.27, 0.297, 0.017, 0.441, 0.019, M.metal, iron);
    if (i < count)
      for (let j = 0; j < 9; j++) {
        const p = (k, r) => [
          a + (w / count) * (0.5 + r * cos((2 * PI * k) / 9)),
          y + 0.28 + 0.17 * sin((2 * PI * k) / 9),
          0.297,
        ];
        f.face(p(j, 0.42), p(j + 1, 0.42), p(j + 1, 0.34), p(j, 0.34), M.metal, iron);
      }
  }
  if (gold)
    for (let i = 0; i < 10; i++) {
      const point = (j, r) => [x + r * sin((j * PI) / 5), y + 0.27 + r * cos((j * PI) / 5), 0.328];
      f.face(point(i, 0.21), point(i + 0.5, 0.092), point(i + 1, 0.21), point(0, 0), M.gold, 0xffca63);
    }
}
function painted(f, id, w, h, y) {
  const H = h - y;
  if (id === 602) {
    project(f, 0, w, y, H, 0.039, [
      [0, 31, 697, 518],
      [0.056, 40, 650, 512],
      [0.368, 72, 461, 494],
      [0.692, 92, 310, 475],
      [1, 104, 210, 462],
    ]);
    for (const t of [0.056, 0.368, 0.692])
      f.box(0, y + t * H, 0.097, w, 0.093, 0.214, M.granite, stone, true);
    for (const [l, r] of [
      [-0.5, -0.135],
      [0.135, 0.5],
    ]) {
      f.face(
        [l * w, h, 0],
        [r * w, h, 0],
        [r * w, h - 0.28, 1.59],
        [l * w, h - 0.28, 1.59],
        30,
        white,
        photoUV(0, 91, 207, 225, 156, 78, 220),
      );
    }
    f.box(0, h + 0.37, 0.03, w * 0.269, 1.27, 0.17, M.paint, stone);
    f.plane(0, h + 0.464, 0.129, w * 0.24, 0.939, 30, white, photoUV(0, 239, 173, 327, 124));
    f.face(
      [-0.155 * w, h + 1, 0],
      [0.155 * w, h + 1, 0],
      [0.155 * w, h + 0.89, 1.96],
      [-0.155 * w, h + 0.89, 1.96],
      30,
      white,
      photoUV(0, 249, 117, 323, 55, 240, 328),
    );
    f.box(0, h + 1.092, 0.97, w * 0.318, 0.113, 2.03, M.paint, 0x6d5847);
    for (const sign of [-1, 1]) {
      const edge = w * 0.5 * sign,
        middle = w * 0.134 * sign;
      f.face(
        [middle, h - 0.212, 1.61],
        [edge, h - 0.212, 1.61],
        [edge, h + 0.17, -0.54],
        [middle, h + 0.17, -0.54],
        M.roof,
        0x937468,
      );
      f.box((middle + edge) * 0.5, h - 0.238, 1.592, Math.abs(edge - middle), 0.11, 0.114, M.metal, 0x5b493b);
    }
    for (const s of [-1, 1]) f.box(w * s * 0.491, h * 0.5, 0.135, 0.148, h, 0.288, M.granite, stone, true);
  } else if (id === 390) {
    project(f, 1, w, y, H, 0.042, [
      [0, 20, 674, 555],
      [0.33, 44, 465, 525],
      [0.65, 65, 302, 506],
      [1, 86, 174, 478],
    ]);
    for (const [t, xs] of [
      [0.022, [-0.306, 0.023, 0.342]],
      [0.365, [-0.3, 0.019, 0.334]],
      [0.695, [-0.296, 0.018, 0.331]],
    ]) {
      for (const x of xs) railing(f, x * w, y + t * H, w * 0.172, t === 0.365);
    }
    for (const s of [-1, 1]) {
      f.box(s * w * 0.466, h - 0.182, 0.112, 0.29, 0.841, 0.285, M.wood, 0x734630);
      f.plane(
        s * w * 0.456,
        h - 0.377,
        0.264,
        0.536,
        0.91,
        31,
        white,
        s < 0 ? photoUV(1, 87, 230, 121, 161) : photoUV(1, 444, 227, 474, 161),
      );
    }
    f.plane(0, h + 0.509, 0.065, 3.61, 1.21, 31, white, photoUV(1, 189, 165, 376, 108));
    curvedEave(f, w, h, 1.63, 1);
  } else if (id === 319) {
    project(f, 2, w, y, H, 0.05, [
      [0, 116, 681, 402],
      [0.099, 119, 629, 401],
      [0.4, 129, 453, 390],
      [0.69, 144, 309, 378],
      [1, 161, 203, 359],
    ]);
    for (const [t, span] of [
      [0.099, 0.88],
      [0.4, 0.636],
      [0.69, 0.64],
    ]) {
      f.box(0, y + H * t, 0.134, w * span, 0.112, 0.28, M.wood, 0x663a2d);
      for (const s of [-1, 1])
        f.box(s * w * (span - 0.083) * 0.5, y + H * t + 0.906, 0.081, 0.096, 1.73, 0.117, M.paint, 0x683429);
    }
    f.plane(0, h + 0.737, 0.06, w * 0.56, 1.51, 32, white, photoUV(2, 205, 193, 319, 111));
    railing(f, 0, h + 0.21, w * 0.505);
    curvedEave(f, w, h, 1.96, 2);
  }
}
function curvedEave(f, w, h, rise, photo) {
  const depth = photo === 4 ? 2.03 : 1.53;
  const brush = (x, y) => [(397 - 54 * y + (91 + 10 * y) * x) / 600, (392 - 276 * y - 18 * x) / 450];
  const p = (j, z, dy = 0) => {
    const t = j / 12 - 1;
    return [w * 0.502 * t, h + rise * Math.sqrt(Math.max(0, 1 - t * t)) - 0.18 * z + dy, z];
  };
  for (let j = 0; j < 24; j++) {
    const start = j / 24,
      end = (j + 1) / 24;
    const coords =
      photo === 1
        ? photoUV(1, 130 + start * 303, 103, 130 + end * 303, 54)
        : photo === 2
          ? photoUV(2, 182 + start * 149, 103, 182 + end * 149, 57)
          : photoUV(9, 398 + start * 72, 371, 398 + end * 72, 248, 385 + start * 74, 385 + end * 74);
    f.face(
      p(j, 0),
      p(j + 1, 0),
      p(j + 1, depth),
      p(j, depth),
      photo === 4 ? 39 : 30 + photo,
      white,
      photo === 4 ? [...brush(0, start), ...brush(0, end), ...brush(1, end), ...brush(1, start)] : coords,
    );
    f.face(
      p(j, 0),
      p(j + 1, 0),
      [((j + 1 - 12) * w * 0.502) / 12, h - 0.001, 0],
      [((j - 12) * w * 0.502) / 12, h - 0.001, 0],
      M.wood,
      0x7d4235,
    );
    f.face(
      p(j, depth, 0.14),
      p(j + 1, depth, 0.14),
      p(j + 1, -0.6, 0.14),
      p(j, -0.6, 0.14),
      M.roof,
      0x988270,
    );
    f.face(p(j, depth), p(j + 1, depth), p(j + 1, depth, 0.16), p(j, depth, 0.16), M.paint, 0x68332b);
  }
}
// Two measured wall segments share the same half-timbered gable.
function erker(f, w, h) {
  const y = h - 1.81;
  project(f, 4, w, y, 1.82, 0.07, [
    [0, 20, 413, 687],
    [1, 53, 328, 644],
  ]);
  for (let j = 0; j < 16; j++) {
    const p = (k, s) => {
      const t = k / 16;
      const r = Math.sqrt(1 - t * t);
      return [
        [s * r * w * 0.5, h + t * 2.97, 0.071],
        (354 + s * r * (290 - t * 72)) / 720,
        (327 - 143 * t) / 541,
      ];
    };
    const a = p(j, -1),
      b = p(j, 1),
      c = p(j + 1, 1),
      d = p(j + 1, -1);
    f.face(
      a[0],
      b[0],
      c[0],
      d[0],
      34,
      white,
      [a, b, c, d].flatMap((v) => v.slice(1)),
    );
  }
  f.box(0, y, 0.061, w, 0.14, 0.22, M.paint, 0x6c2e25);
  f.box(0, h, 0.08, w, 0.11, 0.184, M.paint, 0x702820);
  curvedEave(f, w, h, 3.1, 4);
}

function merchandise(f, w, id, bottom, uv, style, seed) {
  const r = rng(seed);
  if (style === 'books' || style === 'record' || style === 'market' || style === 'pharmacy') {
    const covers = [0xc1a162, 0x63352d, 0x3e594b, 0xe0d8bf, 0x476685, 0xdbc4ad, 0x967261];
    for (let j = 0; j < 3; j++) {
      const y = bottom + 0.011 + j * 0.352;
      f.box(0, y, 0.183, w * 0.965, 0.029, 0.148, M.wood, 0x765a41);
      for (let x = -w * 0.455; x < w * 0.38;) {
        const a = 0.055 + r() * 0.072,
          h = 0.143 + r() * 0.169;
        if (r() > 0.83 && style === 'books') {
          const u = 476 + Math.floor(r() * 4) * 12,
            top = 500 + Math.floor(r() * 6) * 13;
          f.plane(
            x + 0.072,
            y + 0.145,
            0.231,
            0.166,
            0.247,
            41,
            white,
            photoUV(11, u, top + 18, u + 13, top),
          );
          x += 0.185;
        } else if (r() > 0.83 && style === 'record') {
          f.plane(x + 0.072, y + 0.145, 0.231, 0.16, 0.246, 25, white, uv['print' + Math.floor(r() * 12)]);
          x += 0.185;
        } else {
          f.box(
            x + a / 2,
            y + 0.022 + h * 0.5,
            0.188,
            a - 0.008,
            h,
            0.092,
            M.paint,
            covers[Math.floor(r() * covers.length)],
          );
          f.plane(x + a / 2, y + h * 0.78, 0.237, a * 0.81, 0.02, M.paint, 0xe8dfcd);
          if (style === 'pharmacy' || style === 'market') {
            f.plane(
              x + a / 2,
              y + h * 0.43,
              0.238,
              a * 0.933,
              h * 0.41,
              M.paint,
              style === 'market' ? 0x8b3b25 : 0xeeeadd,
            );
            f.plane(
              x + a / 2,
              y + h * 0.54,
              0.239,
              a * 0.74,
              h * 0.068,
              M.paint,
              style === 'market' ? 0xd1c4b9 : 0x33694c,
            );
          }
          x += a;
        }
      }
    }
  } else if (style === 'optic') {
    for (let i = -1; i <= 1; i++)
      for (let j = 0; j < 4; j++) {
        const x = i * w * 0.266,
          y = bottom + 0.289 + j * 0.307;
        f.box(x, y, 0.182, w * 0.25, 0.016, 0.137, M.metal, 0xd4d0c2);
        const frame = r() > 0.47 ? 0x673d2e : iron;
        for (const side of [-1, 1])
          for (let n = 0; n < 16; n++) {
            const p = (k, t) => [
              x + side * 0.05 + t * 0.042 * cos((k * PI) / 8),
              y + 0.035 + t * 0.03 * sin((k * PI) / 8),
              0.244,
            ];
            f.face(p(n, 1), p(n + 1, 1), p(n + 1, 0.81), p(n, 0.81), M.paint, frame);
          }
        f.box(x, y + 0.043, 0.239, 0.023, 0.007, 0.008, M.paint, frame);
      }
  } else if (style === 'fashion') {
    const shades = [0x402722, 0xdcd4c1, 0x4c5a64, 0x222623, 0x926054];
    f.box(0, 1.893, 0.16, w * 0.82, 0.027, 0.035, M.metal, iron);
    for (let j = 0; j < 6; j++) {
      const g = f.at((j - 2.5) * min(0.195, w * 0.108), 1.82, 0.19, -1.054 + r() * 0.284);
      const c = shades[Math.floor(r() * 5)],
        len = 0.73 + r() * 0.411;
      g.box(0, 0.043, 0, 0.016, 0.12, 0.013, M.metal, iron);
      g.face([-0.238, -len, 0], [0.215, -len, 0], [0.15, -0.053, 0], [-0.169, -0.053, 0], M.cloth, c);
      for (const s of [-1, 1]) {
        g.face(
          [s * 0.19, -0.61, 0.035],
          [s * 0.288, -0.574, 0.053],
          [s * 0.196, -0.077, 0],
          [s * 0.122, -0.061, 0],
          M.cloth,
          tint(c, 0.87),
        );
        g.face(
          [s * 0.186, -0.079, 0.01],
          [s * 0.16, -0.038, 0.01],
          [0, 0, 0.01],
          [0, -0.097, 0.01],
          M.cloth,
          c,
        );
      }
    }
  } else if (style === 'cafe') {
    f.box(0, bottom + 0.04, 0.18, w, 0.128, 0.147, M.wood, 0x5d422a);
    for (let i = -(seed % 3); i <= seed % 3; i++) {
      const x = (i + sin(i * seed) * 0.35) * 0.18;
      f.column(x, bottom + 0.105, 0.182, 0.047, 0.046, 0.194, M.paint, i % 2 === 0 ? 0x453e20 : 0x2b3924, 8);
      f.column(x, bottom + 0.299, 0.182, 0.046, 0.015, 0.042, M.paint, 0x313a27, 8);
      f.column(x, bottom + 0.341, 0.182, 0.015, 0.016, 0.081, M.paint, 0x64604a, 8);
      f.plane(x, bottom + 0.215, 0.231, 0.069, 0.093, M.paint, 0xe8d6ac);
    }
  }
  if (style === 'salon' && w > 1.21) {
    f.plane(0, 1.382, 0.25, 0.74, 1.92, 41, 0xffffff, photoUV(11, 75, 627, 172, 466));
  } else if (!['fashion', 'optic', 'cafe', 'jewels', 'market', 'pharmacy'].includes(style) && w > 1.34) {
    const x = w * (r() > 0.5 ? 0.29 : -0.29);
    f.plane(x, 1.621, 0.269, 0.369, 0.59, 25, white, uv['print' + (seed % 12)]);
    for (const s of [-1, 1]) f.box(x + s * 0.15, 2.148, 0.263, 0.004, 0.476, 0.004, M.metal, iron);
  }
}
export function business(f, w, y, id, uv) {
  const [nr, name, col, , , style] = shops[id];
  const cafe = style === 'cafe',
    jewels = id === 473;
  const trim = jewels
    ? 0x182021
    : id === 638
      ? 0x3d6059
      : id === 646
        ? 0x184242
        : cafe
          ? 0x433128
          : [0x302c27, 0x554c41, 0x293331, 0x53534e][id % 4];
  const sill = cafe ? 0.648 : jewels ? 0.418 : 0.219 + (id % 3) * 0.083;
  const top = y - (cafe ? 0.88 : 0.652);
  const W = w - 0.59,
    door = min(W * 0.394, 1.137);
  const inset = id % 3 === 0 ? 0.59 : 0.74;
  const offset = jewels
    ? -(W - door) * 0.5
    : W > 5
      ? (id % 2 ? 1 : -1) * (W - door) * (inset - 0.5)
      : (id % 2 ? 1 : -1) * (W - door) * 0.5;
  f.box(0, 0.069, 0.084, w, 0.503, 0.236, M.granite, 0xa19b92, true);
  f.box(
    0,
    y / 2,
    0.035,
    w - 0.023,
    y,
    0.089,
    M.plaster,
    id === 602 ? 0xf3eee4 : id === 390 ? 0xcac9c3 : col,
    true,
  );
  f.box(0, top * 0.5, 0.094, W + 0.106, top + 0.06, 0.066, M.paint, trim, true);
  const left = offset - door * 0.5,
    right = offset + door * 0.5;
  f.plane(offset, top * 0.5, 0.142, door, top - 0.107, M.shop + (id % 4), 0x988e80);
  if (jewels) f.plane(offset, 1.229, 0.151, door, 2.37, 57, white, photoUV(7, 325, 942, 391, 815));
  if (id === 215) f.plane(offset, 1.229, 0.151, door, 2.37, 56, white, photoUV(6, 518, 960, 595, 820));
  for (const x of [left, right]) {
    f.box(x, top * 0.5, 0.223, 0.094, top, 0.213, M.paint, trim);
    f.box(x, top * 0.5, 0.333, 0.057, top, 0.013, M.metal, 0x716c60);
  }
  f.box(offset, 0.072, 0.246, door, 0.144, 0.532, M.granite, 0xaca79c);
  f.box(offset, 2.228, 0.18, door, 0.089, 0.095, M.paint, trim);
  f.box(left + 0.169, 1.12, 0.258, 0.029, 0.514, 0.042, M.metal, 0xe0d2b7);
  for (const h of [0.89, 1.35]) f.box(left + 0.169, h, 0.221, 0.031, 0.024, 0.092, M.metal, 0xd8d1c5);
  if (name && !jewels) f.plane(offset, 1.525, 0.188, 0.347, 0.106, 25, white, uv['store' + id]);
  for (const [a, b] of [
    [-W * 0.5, left],
    [right, W * 0.5],
  ]) {
    if (b - a < 0.32) continue;
    const n = jewels || id === 215 ? 1 : Math.ceil((b - a) / (cafe ? 2.54 : 3.13));
    const width = (b - a) / n;
    for (let i = 0; i < n; i++) {
      const x = a + width * (i + 0.5),
        g = f.at(x, 0, 0);
      const mat = M.shop + ((id + i + (a < 0 ? 1 : 2)) % 4);
      g.plane(0, (sill + top) / 2, 0.14, width - 0.023, top - sill, mat, cafe ? 0x908575 : 0xb6aca1);
      g.box(
        0,
        (sill - 0.078) / 2,
        0.222,
        width,
        sill + 0.078,
        0.231,
        M.granite,
        cafe ? stone : tint(trim, 1.27),
        true,
      );
      g.box(0, sill, 0.256, width + 0.025, 0.076, 0.328, M.granite, cafe ? stone : 0x9a9181);
      if (jewels || id === 215) {
        g.plane(
          0,
          (sill + top) / 2,
          0.205,
          width,
          top - sill,
          jewels ? 57 : 56,
          white,
          jewels
            ? f.uz > 0.1
              ? photoUV(7, 140, 926, 290, 849)
              : photoUV(7, 421, 916, 497, 825)
            : photoUV(6, 465, 964, 651, 826),
        );
      } else {
        merchandise(g, width, id, sill, uv, style, id * 59 + 17 * i + (a < 0 ? 2 : 0));
        g.plane(0, top - 0.196, 0.291, width, 0.376, M.glass, 0x8a8a83);
        g.box(0, top - 0.388, 0.309, width, 0.04, 0.057, M.paint, trim);
      }
      for (const s of [-1, 1]) g.box(width * 0.5 * s, top * 0.5, 0.299, 0.084, top, 0.119, M.paint, trim);
      if (cafe)
        for (let k = -1; k <= 1; k++)
          g.box(k * width * 0.251, (sill + top) * 0.5, 0.264, 0.044, top - sill, 0.058, M.wood, trim);
      if (cafe) g.box(0, 1.61, 0.265, width, 0.062, 0.065, M.wood, trim);
    }
  }
  const fascia = id === 473 || id === 646 || id === 638 || id === 673 || id === 293 || id === 215;
  const sw = min(w - 0.51, name.length > 10 ? 3.88 : 2.94);
  const center = jewels ? 0.43 : id === 375 ? -w * 0.21 : 0;
  if (fascia) f.box(0, (y + top) * 0.5, 0.241, W + 0.15, y - top, 0.218, M.paint, trim, true);
  else f.box(0, top, 0.194, W + 0.17, 0.105, 0.321, M.wood, trim);
  if (name && ![390, 373, 673, 50, 646, 198, 111, 58].includes(id))
    f.plane(
      center,
      (y + top) * 0.5,
      fascia ? 0.362 : 0.101,
      sw,
      min(sw * 0.19, y - top - 0.09),
      26,
      white,
      uv['store' + id],
    );
  if (nr) f.plane(w / 2 - 0.159, 2.305, 0.181, 0.184, 0.179, 25, white, uv['addr' + id]);
  f.box(0, y, 0.154, w, 0.108, 0.391, M.granite, stone, true);
}

function canopy(f, w, y, id, uv) {
  const c = id === 373 || id === 50 ? 0x943b35 : id === 646 ? 0x21534c : 0xe9e3d3;
  const d = id === 390 ? 1.77 : id === 373 ? 2.22 : 1.43;
  const a = -w / 2 + 0.22,
    b = -a;
  f.face([a, y - 0.55, d], [b, y - 0.55, d], [b, y, 0.208], [a, y, 0.208], M.cloth, c);
  f.box(0, y - 0.553, d - 0.021, b - a, 0.059, 0.067, M.metal, iron);
  f.plane(0, y - 0.653, d + 0.016, b - a, 0.193, M.cloth, c);
  for (const x of [a + 0.134, b - 0.134]) {
    f.box(x, y - 0.53, d / 2, 0.042, 0.047, d - 0.032, M.metal, 0x837665);
    f.box(x, y - 0.3, 0.264, 0.066, 0.58, 0.098, M.metal, iron);
  }
  f.box(0, y, 0.174, w - 0.307, 0.109, 0.332, M.metal, 0x685e57);
  const length = id === 390 ? 3.219 : id === 673 ? 2.073 : 1.784;
  if (shops[id][1]) f.plane(0, y - 0.655, d + 0.021, length, 0.19, 25, white, uv['store' + id]);
}
function jeweller(f, w, uv, windowUnit) {
  const bay = f.at(-w * 0.5, 0, 0, 0.796);
  bay.column(0, 3.03, 0, 0.62, 1.318, 0.519, M.metal, 0x3f564f, 8);
  bay.column(0, 3.547, 0, 1.404, 1.4, 0.201, M.granite, stone, 8);
  bay.column(0, 3.74, 0, 1.32, 1.32, 2.678, M.plaster, stone, 8);
  for (let k = -2; k <= 2; k++) {
    const pane = bay.at(0, 0, 0, (k * PI) / 4).at(0, 0, 1.321);
    windowUnit(pane, 0, 5.074, 0.695, 1.743, 0, uv);
    pane.box(0, 4.018, 0.053, 0.87, 0.343, 0.113, M.paint, 0xddd8ce);
  }
  bay.column(0, 6.395, 0, 1.468, 1.492, 0.159, M.granite, stone, 8);
  for (let j = 0; j < 8; j++) {
    const point = (i, r, y) => [r * sin((i * PI) / 4), y, r * cos((i * PI) / 4)];
    bay.face(
      point(j, 1.53, 6.55),
      point(j + 1, 1.53, 6.55),
      point(j + 1, 0.433, 7.79),
      point(j, 0.433, 7.79),
      M.roof,
      0x8d7061,
    );
  }
  bay.column(0, 7.736, 0, 0.08, 0.012, 1.074, M.metal, 0x62786b, 8);
  bay.column(0, 8.651, 0, 0.102, 0.074, 0.16, M.gold, 0xc4a168, 9);
  bay.box(0, 1.543, 0.291, 1.539, 3.241, 0.58, M.paint, 0x212524);
  bay.plane(0, 1.47, 0.594, 1.379, 2.931, 57, white, photoUV(7, 323, 942, 397, 804));
}

// Oblique elevations. A grid follows both vanishing points while the shop
// windows, cornices and projecting shutters remain separate surfaces.
function photoGrid(f, index, w, z, rows) {
  const [W, H] = dimensions[index];
  for (let j = 1; j < rows.length; j++) {
    const a = rows[j - 1],
      b = rows[j];
    for (let k = 0; k < 6; k++) {
      const u = k / 6,
        v = (k + 1) / 6;
      const p = (r, t) => [(t - 0.5) * w, r[0], z];
      const st = (r, t) => [mix(r[1], r[3], t) / W, mix(r[2], r[4], t) / H];
      f.face(p(a, u), p(a, v), p(b, v), p(b, u), 30 + index, white, [
        ...st(a, u),
        ...st(a, v),
        ...st(b, v),
        ...st(b, u),
      ]);
    }
  }
}
function saxer(f, w) {
  const course = [
    [-0.082, 96, 409, 393, 404],
    [3.07, 94, 349, 389, 353],
    [6.438, 96, 277, 389, 303],
    [10.21, 103, 216, 392, 252],
  ];
  photoGrid(f, 18, w, 0.055, course);
  const xy = (x, y) => [(x / 295) * w, 10.2 + y, 0.061];
  const gable = [
    [0, 104, 215, 392, 252],
    [2.54, 146, 173, 356, 191],
    [5.15, 189, 128, 331, 143],
    [6.046, 213, 105, 323, 137],
  ];
  for (let k = 1; k < gable.length; k++) {
    const [a, l, t, r, b] = gable[k - 1],
      [y, x, j, u, v] = gable[k];
    const p = (k, s) => xy(s * [147.5, 107, 72, 54][k], gable[k][0]);
    f.face(p(k - 1, -1), p(k - 1, 1), p(k, 1), p(k, -1), 48, white, [
      l / 500,
      t / 442,
      r / 500,
      b / 442,
      u / 500,
      v / 442,
      x / 500,
      j / 442,
    ]);
    for (const s of [-1, 1]) {
      const a = p(k - 1, s),
        b = p(k, s);
      f.face(a, b, [b[0], b[1], 1.31], [a[0], a[1], 1.31], 48, white, photoUV(18, 349, 183, 373, 161));
      f.face(
        [a[0], a[1], 1.32],
        [b[0], b[1], 1.32],
        [b[0], b[1] + 0.174, 1.32],
        [a[0], a[1] + 0.174, 1.32],
        M.paint,
        0x501914,
      );
    }
  }
  for (const s of [-1, 1]) {
    for (let h = 0.354; h < 10.2; h += 0.549)
      f.box(s * (w / 2 - 0.259), h, 0.103, 0.614, 0.542, 0.239, M.granite, 0xa8a092);
  }
  for (let i = -2; i <= 2; i++)
    for (const y of [3.884, 7.036]) {
      f.box(i * w * 0.183, y, 0.155, 1.982, 0.111, 0.321, M.granite, 0x908473);
    }
  f.box(0, 10.257, 0.073, w, 0.192, 0.193, M.wood, 0x54332a);
}
function vorstadt(f, side, w, h, world, parts) {
  const [id, x, z] = side;
  if (id === 268 && x > 10 && z < 84) {
    saxer(f, w);
    return true;
  }
  if (id === 143 || (id === 501 && x > 40)) return true;
  if (id === 473 && f.uz > 0.5) {
    business(f, w, 3.524, id, world.uv);
    photoGrid(f, 7, w, 0.109, [
      [3.52, 84, 774, 374, 755],
      [6.699, 86, 634, 375, 597],
      [9.793, 86, 494, 375, 430],
      [h - 0.218, 85, 384, 375, 266],
    ]);
    for (let j = 0; j < 3; j++)
      for (let i = -1; i < 2; i++) {
        const xx = i * w * 0.291,
          yy = 3.86 + j * 3.106;
        f.box(xx, yy, 0.191, 1.688, 0.095, 0.326, M.granite, stone, true);
      }
    f.box(0, h - 0.193, 0.127, w, 0.295, 0.536, M.granite, stone);
    for (let i = 0.189 - w / 2; i < w / 2; i += 0.337)
      f.box(i, h - 0.385, 0.269, 0.114, 0.163, 0.273, M.granite, stone);
    jeweller(f, w, world.uv, parts.windowUnit);
    parts.flag(f, w * 0.5 - 0.36, 6.62);
    parts.lantern(f, w / 2 - 0.295, 3.228, world.lights);
    return true;
  }
  if (id === 187 && z > 38) {
    if (x < 0) return false;
    if (x > 5) business(f, w, 3.426, id, world.uv);
    else {
      f.box(0, 1.634, 0.061, w, 3.644, 0.165, M.plaster, 0xf8f6ef);
      f.box(w * 0.273, 1.473, 0.119, 3.608, 3.199, 0.186, M.paint, 0x434342);
      f.plane(w * 0.273, 1.514, 0.225, 3.371, 2.961, M.shop + 1, 0x928980);
      f.plane(w * 0.273, 3.463, 0.218, 2.636, 0.564, 26, white, world.uv.store187);
    }
    for (let i = -2; i <= 2; i++) {
      const xx = i * w * 0.19;
      for (let y = 4.828; y < 14; y += 3.315) {
        f.box(xx, y, 0.052, w * 0.178, 1.5, 0.148, M.granite, 0xada79c, true);
        f.plane(xx, y, 0.148, w * 0.163, 1.304, M.glass, 0x858788);
        f.box(xx, y, 0.161, 0.053, 1.351, 0.071, M.metal, stone);
        f.box(xx, y + 0.287, 0.161, w * 0.172, 0.061, 0.089, M.metal, stone);
      }
    }
    if (x > 5) parts.flag(f, w / 2 - 0.29, 6.24);
    return true;
  }
  if (![447, 545, 355, 664].includes(id) || f.uz < 0.78) return false;
  if (id === 355) h = 12.96 - f.y;
  const y = 3.73;
  // Facade 11 is recessed above a single-storey shop in the survey.
  if (id === 355) f.box(0, h * 0.5, -0.277, w, h, 0.554, M.plaster, 0xe8dfbd);
  const data = {
    447: [
      [0, 2, 370, 114, 362],
      [y, 2, 296, 114, 300],
      [7, 2, 211, 114, 237],
      [10, 2, 117, 114, 157],
      [h, 2, 12, 114, 73],
    ],
    545: [
      [0, 116, 361, 271, 354],
      [y, 116, 279, 271, 288],
      [7, 116, 218, 271, 235],
      [10, 116, 151, 271, 181],
      [h, 116, 79, 271, 125],
    ],
    355: [
      [0, 272, 354, 358, 348],
      [y, 272, 292, 358, 298],
      [7, 272, 244, 358, 255],
      [10, 272, 191, 358, 209],
      [h, 272, 134, 358, 165],
    ],
    664: [
      [0, 359, 347, 441, 342],
      [y, 359, 298, 441, 303],
      [7, 359, 249, 441, 262],
      [10, 359, 205, 441, 223],
      [h, 359, 162, 441, 184],
    ],
  };
  // Use only the upper elevation of the older photograph. Rebuild the storefront below.
  photoGrid(f, 17, w, 0.119, data[id].slice(1));
  const label = world.labelFor(...side.slice(1, 5));
  const trim = id === 355 ? 0x236352 : 0x3a3634;
  f.box(0, 1.84, 0.062, w, 3.78, 0.166, M.paint, trim);
  const windows = Math.max(3, Math.round(w / 1.69));
  for (let i = 0; i < windows; i++) {
    const width = (w - 0.33) / windows,
      xx = width * (i - (windows - 1) * 0.5);
    f.plane(xx, 1.59, 0.169, width - 0.072, 2.92, M.shop + ((id + i) % 4), 0xeadfce);
    f.box(xx - width * 0.5, 1.57, 0.198, 0.073, 2.978, 0.115, M.metal, trim);
    if (i === 1) f.box(xx + width * 0.34, 1.21, 0.252, 0.038, 0.582, 0.061, M.metal, 0xbcbcc2);
    else if (id === 355 || id === 664) {
      const display = f.at(xx, 0, 0.064);
      merchandise(
        display,
        width - 0.083,
        id,
        0.42,
        world.uv,
        id === 355 ? 'pharmacy' : 'fashion',
        id + i * 683,
      );
      display.box(0, 0.21, 0.168, width - 0.035, 0.409, 0.22, M.metal, trim);
    } else if (id === 545) {
      for (let row = 0; row < 2; row++) {
        const shelf = 0.63 + row * 0.461;
        f.box(xx, shelf, 0.232, width - 0.115, 0.049, 0.145, M.wood, 0x5f4931);
        for (let j = 0; j < 5; j++) {
          const coin = f.at(xx + (j - 2) * width * 0.159, shelf + 0.111, 0.252);
          coin.box(0, 0, 0, 0.143, 0.164, 0.051, M.paint, 0x3c4045);
          for (let k = 0; k < 12; k++) {
            const p = (t) => [0.057 * cos((t * PI) / 6), 0.057 * sin((t * PI) / 6), 0.031];
            coin.face([0, 0, 0.031], p(k), p(k + 1), null, M.metal, j % 2 ? 0xdebf70 : 0xc6c1b3);
          }
        }
      }
    }
  }
  if (id !== 447) {
    f.box(0, 3.816, 0.166, w, 1.529, 0.101, M.paint, id === 355 ? 0xecf2e6 : 0xeee5da);
    if (label) f.plane(0, 4.165, 0.225, Math.min(w - 0.45, 4.48), 0.635, 26, white, label);
  }
  f.box(0, 0.111, 0.151, w, 0.298, 0.296, M.granite, 0x797370);
  f.box(0, y - 0.023, 0.174, w, 0.114, 0.391, M.metal, 0x50473c);
  f.box(0, h - 0.057, 0.307, w, 0.205, 0.748, M.wood, 0x67452f);
  if (id === 447) {
    f.box(0, y + 0.516, 0.145, w, 0.898, 0.114, M.plaster, 0xf2eddf);
    f.plane(0, y + 0.493, 0.216, 3.874, 0.659, 26, white, world.uv.store447);
    for (let i = -1; i <= 1; i++) {
      f.box(i * 1.568, 1.753, 0.231, 0.083, 3.482, 0.146, M.metal, iron);
      for (let row = 0; row < 2; row++) {
        f.box(i * 1.568 + 0.205, 0.445 + row * 0.286, 0.235, 1.322, 0.181, 0.271, M.wood, 0xcba782);
        for (let k = 0; k < 14; k++)
          f.column(
            i * 1.568 + 0.202 + (k - 6) * 0.084,
            0.532 + row * 0.286,
            0.269,
            0.046,
            0.037,
            0.059,
            M.paint,
            [0xe6a240, 0x84993b, 0xa64a24][(k + row + 1) % 3],
            6,
          );
      }
    }
  }
  for (const [i, row] of data[id].entries()) {
    if (i < 2 || i > 3) continue;
    const yy = row[0] - 0.082;
    f.box(0, yy, 0.102, w, 0.034, 0.054, M.granite, 0xcab896);
  }
  for (const s of [-1, 1]) f.box(s * w * 0.467, 1.845, 0.193, 0.125, 3.67, 0.209, M.metal, iron);
  if (id === 545 || id === 664) {
    const l = -w * 0.443,
      r = id === 664 ? w * 0.44 : w * 0.182;
    f.face([l, 2.866, 1.57], [r, 2.866, 1.57], [r, y, 0.162], [l, y, 0.162], M.cloth, 0xf1e8dd);
    f.box((l + r) / 2, 2.809, 1.583, r - l, 0.25, 0.106, M.cloth, stone);
    if (label) f.plane((l + r) / 2, 2.809, 1.641, Math.min(2.41, r - l), 0.245, 26, white, label);
  }
  if (id === 664) curvedEave(f, w, h - 0.427, 2.21, 1);
  if (id === 355)
    for (const [a, b] of [
      [0.768, 0.246],
      [0.252, 0.799],
    ])
      f.box(-w * 0.39, 3.883, 0.688, a, b, 0.29, M.paint, 0x088154);
  f.column(-w / 2 + 0.094, 0, 0.231, 0.057, 0.057, h, M.metal, 0x625349, 8);
  return true;
}
export function rathausFront(f, side, w, h, world, parts) {
  const [id, x, z, , z2] = side;
  if (vorstadt(f, side, w, h, world, parts)) return true;
  if (!shops[id]) return false;
  if (shops[id][1] && !world.labelFor(...side.slice(1, 5)) && id !== 24) return false;
  const entrance =
    id === 473 ||
    id === 716 ||
    ((id === 490 || id === 394) && f.uz > 0.8) ||
    (id === 187 && x > 5) ||
    (id === 454 && x > 1) ||
    id === 214 ||
    (id === 215 && z > -23) ||
    (id === 660 && x < 9);
  const main =
    (id === 203 || f.z < -28) &&
    Math.abs(f.x - 0.695 * f.z) < 13.3 &&
    Math.abs(z - z2) > 2.06 &&
    (z - z2) * (x - 0.695 * z) < 0;
  if (!entrance && !main && !(id === 375 && z < -94)) return false;
  if (id === 602) {
    f.box(0, h * 0.5, 0.136, w, h, 0.261, M.plaster, 0xd19479, true);
    f = f.at(0, 0, 0.26);
  }
  if (id === 24) {
    if (x < -75) return true;
    w = 9.53;
    f = new Frame(f.mesh, -74.86, f.y, -97.42, -0.607, -0.795).at(0, 0, 0.446);
    f.box(0, 6.36, -0.273, w, 13.468, 0.538, M.plaster, 0xe6dcc6, true);
  }
  if (id === 375 && w < 4) {
    f.box(0, (h + 4.52) * 0.5, 0.048, w, h - 4.52, 0.138, M.plaster, 0xf5efdf, true);
    for (const y of [5.85, 9.034, 11.884]) {
      parts.windowUnit(f, 0, y, 0.943, 1.482, 0, world.uv);
      for (const s of [-1, 1])
        f.plane(s * 0.832, y, 0.161, 0.489, 1.534, 33, white, photoUV(3, 290, 452, 302, 416));
    }
    f.box(0, 2.221, 0.024, w, 4.687, 0.177, M.granite, 0xe5dfd2);
    parts.lantern(f, 0, 3.46, world.lights);
    return true;
  }
  const { uv, lights } = world;
  const [, , col, shutter, columns] = shops[id];
  const y =
    h < 5
      ? min(h, 3.23)
      : id === 390
        ? 3.437
        : id === 319
          ? 3.048
          : id === 473
            ? 3.596
            : 3.307 + (id % 5) * 0.086;
  business(f, w, y, id, uv);
  if (h < 5) return true;
  if ([602, 390, 319].includes(id)) painted(f, id, w, h, y);
  else {
    const H = h - y - (id === 24 ? 1.843 : 0.263);
    const levels = H < 7.6 ? 2 : 3;
    const n = clamp(columns, 1, Math.floor(w / 1.59));
    const pitch = (w - 0.43) / n;
    for (let j = 0; j < levels; j++)
      for (let k = 0; k < n; k++) {
        const xx = (k - (n - 1) / 2) * pitch,
          yy = y + ((j + 0.475) * H) / levels;
        const width = min(pitch * 0.427, id === 473 ? 1.33 : 1.08),
          height = min(1.855, (H / levels) * (j === 2 ? 0.495 : 0.58));
        const hinged = pitch > 2.07 && id !== 375 ? shutter : 0;
        parts.windowUnit(f, xx, yy, width, height, hinged, uv, (k * 3 + j + id) % 6 === 1);
        if ([673, 678, 632, 747].includes(id)) railing(f, xx, yy - height * 0.5, width + 0.145);
        if (id === 375) {
          for (const s of [-1, 1]) {
            f.plane(
              xx + s * (width * 0.752 + 0.103),
              yy,
              0.169,
              width * 0.501,
              height + 0.066,
              33,
              white,
              photoUV(3, 290, 452, 302, 416, 290, 302),
            );
          }
          parts.flowerBox(f, xx, yy - height / 2, rng(17 * k + 415 * j));
        } else if ((k * 11 + id + 3 * j) % 13 === 0 && id !== 473)
          parts.flowerBox(f, xx, yy - height / 2, rng(337 + j));
      }
    if (id === 24) erker(f, w, h);
    else {
      const d = id === 473 ? 0.53 : 1.26;
      f.box(0, h - 0.145, 0.194, w, 0.21, 0.47, M.granite, stone);
      f.face(
        [-w / 2, h - 0.017, 0],
        [w / 2, h - 0.017, 0],
        [w / 2, h - 0.291, d],
        [-w / 2, h - 0.291, d],
        id === 375 ? 33 : M.print,
        white,
        id === 375 ? photoUV(3, 543, 259, 582, 236) : uv['eaves' + (id % 6)],
      );
      f.face(
        [-w / 2, h - 0.196, d],
        [w / 2, h - 0.196, d],
        [w / 2, h + 0.092, -0.174],
        [-w / 2, h + 0.092, -0.174],
        M.roof,
        0xb1927f,
      );
      f.box(0, h - 0.217, d, w, 0.171, 0.125, M.metal, 0x625950);
      const spacing = id === 473 ? 0.408 : 1.365;
      for (let x = 0.321 - w / 2; x < w / 2; x += spacing)
        f.box(x, h - 0.273, 0.488 * d, 0.099, 0.119, d, M.wood, 0xa28d76);
    }
  }
  if ([390, 373, 673, 50, 646, 198, 111, 58].includes(id)) canopy(f, w, y - 0.084, id, uv);
  if ([187, 478].includes(id) || (id === 473 && f.uz > 0)) parts.flag(f, w * 0.5 - 0.475, y + 2.471);
  if (id === 473 && f.uz > 0) jeweller(f, w, uv, parts.windowUnit);
  if (id !== 473 && id % 2)
    f.column(-0.5 * w + 0.09, -0.1, 0.146, 0.051, 0.051, h + 0.04, M.metal, 0x735951, 8);
  if ([58, 602, 747, 473, 215, 740].includes(id)) parts.lantern(f, w / 2 - 0.33, 3.17, lights);
  if (shops[id][1] && [638, 673, 390, 50, 319, 215, 473].includes(id)) {
    const g = f.at(-w * 0.5 + 0.525, y + 0.404, 0.18, PI * 0.5);
    g.box(0.668, 0.445, 0, 1.302, 0.043, 0.051, M.metal, iron);
    g.box(0.073, 0.114, 0, 0.058, 0.861, 0.052, M.metal, iron);
    for (const x of [0.535, 1.094]) g.box(x, 0.32, 0, 0.021, 0.276, 0.025, M.metal, iron);
    if (id === 638) {
      for (const [a, b] of [
        [0.877, 0.309],
        [0.31, 0.86],
      ])
        g.box(0.818, -0.125, 0, a, b, 0.156, M.paint, 0x029464);
    } else if (id === 673) {
      for (const s of [-1, 1]) {
        const a = g.at(0.783, -0.197, 0.046 * s, s < 0 ? PI : 0);
        a.plane(0, 0, 0, 0.951, 1.011, 41, white, photoUV(11, 532, 443, 571, 409));
      }
    } else {
      g.box(0.803, -0.079, 0, 0.937, 0.461, 0.076, M.metal, iron);
      for (const s of [-1, 1]) {
        const sign = g.at(0.803, -0.074, 0.046 * s, s < 0 ? PI : 0);
        sign.plane(0, 0, 0, 0.893, 0.382, 26, white, uv['store' + id]);
      }
    }
  }
  if ([375, 255].includes(id))
    f.plane(-w * 0.5 + 0.87, y + 0.41, 0.143, 1.287, 0.334, M.print, white, uv.plaque);
  return true;
}
