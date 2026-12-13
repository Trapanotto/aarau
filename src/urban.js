import { Frame, M, tint } from './mesh.js';
import { mix, hypot, min } from './math.js';
import { inSquare } from './station-data.js';

// Split long map segments over the same streamed cells as the streets. Store
// a ground-following profile, not a single flat height for a whole street.
export function distributeLines(lines, get, sample) {
  for (const [kind, h, pts] of lines) {
    for (let i = 1; i < pts.length; i++) {
      const [x, z] = pts[i - 1],
        [u, v] = pts[i];
      const length = hypot(u - x, v - z);
      if (length < 0.08) continue;
      const n = Math.ceil(length / (kind === 'tree_row' ? 7 : 20));
      for (let j = 0; j < n; j++) {
        const a = j / n,
          b = (j + 1) / n,
          t = (a + b) * 0.5;
        const mx = mix(x, u, t),
          mz = mix(z, v, t);
        if (inSquare(mx, mz) || (mx > -188 && mx < 86 && mz > -195 && mz < 122)) continue;
        if (kind === 'tree_row') {
          if (sample(mx, mz) === 128 || sample(mx, mz) === 130) get(mx, mz).points.push(['tree', mx, mz]);
          continue;
        }
        get(mx, mz).borders.push([kind, h, mix(x, u, a), mix(z, v, a), mix(x, u, b), mix(z, v, b)]);
      }
    }
  }
}
export function borders(m, c, world) {
  const dark = 0x62635f;
  for (const [k, h, x, z, u, v] of c.borders) {
    const curb = k === 'kerb',
      hedge = k === 'hedge',
      fence = k === 'fence';
    const length = hypot(u - x, v - z);
    const n = Math.ceil(length / (curb ? 1.72 : fence ? 2.41 : 2));
    const r = curb ? 0.089 : hedge ? 0.324 : 0.114;
    const f = new Frame(m, x, 0, z, (u - x) / length, (v - z) / length);
    const height = (i) => world.height(mix(x, u, i / n), mix(z, v, i / n));
    let ya = height(0);
    for (let i = 1; i <= n; i++) {
      const yb = height(i);
      const a = ((i - 1) * length) / n,
        b = (i * length) / n;
      const l = ya + h,
        e = yb + h;
      if (fence) {
        f.box(a, ya + h * 0.48, 0, 0.052, h * 1.09, 0.052, M.metal, dark);
        f.face([a, ya, 0], [b, yb, 0], [b, e, 0], [a, l, 0], M.wire, 0x686d67, [
          0,
          0,
          b - a,
          0,
          b - a,
          h,
          0,
          h,
        ]);
        f.face([a, l - 0.039, 0], [b, e - 0.039, 0], [b, e, 0], [a, l, 0], M.metal, dark);
      } else {
        const mat = hedge ? M.hedge : M.granite;
        const color = hedge ? 0x597335 : curb ? 0xbab7ad : 0xb0a99b;
        for (const s of [-r, r])
          f.face([a, ya - 0.16, s], [b, yb - 0.16, s], [b, e, s], [a, l, s], mat, color);
        f.face([a, l, r], [b, e, r], [b, e, -r], [a, l, -r], mat, tint(color, 1.1));
        if (hedge) {
          const count = Math.ceil((b - a) / 0.345);
          for (let j = 0; j < count; j++) {
            const t = (j + 0.5) / count;
            const offset = (j % 2 === 0 ? 1 : -1) * 0.264;
            f.plane(mix(a, b, t), mix(l, e, t) - 0.114, offset, 0.537, 0.398, M.canopy, 0x688342);
          }
        }
        if (!curb) {
          for (const [t, y] of [
            [a, ya],
            [b, yb],
          ])
            f.face([t, y - 0.16, -r], [t, y - 0.16, r], [t, y + h, r], [t, y + h, -r], mat, color);
          if (!hedge)
            f.face(
              [a, l + 0.021, r + 0.033],
              [b, e + 0.021, r + 0.033],
              [b, e + 0.021, -r - 0.033],
              [a, l + 0.021, -r - 0.033],
              M.stone,
              0xb5afa6,
            );
        } else if (b - a > 0.82) {
          f.face(
            [a, l + 0.005, r],
            [a + 0.016, l + 0.005, r],
            [a + 0.016, l + 0.005, -r],
            [a, l + 0.005, -r],
            M.paint,
            0x6b6863,
          );
        }
      }
      ya = yb;
    }
  }
}

// Building use comes from intersecting OSM polygons with the survey. Only
// create typology-specific details for confident matches.
export function industrialFront(f, w, h, style, detail, front, window) {
  const small = style === 'outbuilding';
  const top = min(h - 0.18, small ? 2.21 : 3.76);
  const trim = 0x686e70;
  if (front && w > 2.8) {
    const dw = min(w - 0.48, small ? 2.763 : 4.106);
    f.plane(0, top * 0.5, 0.052, dw + 0.192, top + 0.176, M.paint, 0x36393a);
    f.plane(0, top * 0.5, 0.072, dw, top, M.metal, 0xadafa8);
    if (detail) {
      for (let y = 0.235; y < top; y += 0.248) f.plane(0, y, 0.079, dw, 0.019, M.paint, 0x535756);
      f.box(0, 1, 0.109, 0.254, 0.059, 0.067, M.metal, 0x373737);
      f.box(0, top + 0.128, 0.196, dw + 0.43, 0.133, 0.459, M.metal, trim);
    }
  }
  if (!small && w > 4 && h > 3.34) {
    const n = Math.floor(w / 2.27),
      step = (w - 0.818) / n;
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) * 0.5) * step;
      if (front && h < 5.7 && Math.abs(x) < 3.2) continue;
      f.plane(
        x,
        h - 1.49,
        0.056,
        step - 0.07,
        1.29,
        detail ? M.glass : M.print,
        0x929e9d,
        detail ? null : window,
      );
      if (detail) f.box(x + step * 0.5, h - 1.49, 0.089, 0.084, 1.57, 0.137, M.metal, trim);
    }
  }
  if (detail && w > 3.32) {
    f.box(0, h - 0.087, 0.064, w, 0.179, 0.22, M.metal, trim);
    f.column(-w * 0.5 + 0.118, -0.196, 0.106, 0.061, 0.061, h + 0.17, M.metal, trim, 6, false);
  }
}

export function entry(f, x, style, detail) {
  const glass = style === 'business' || style === 'public';
  const w = glass ? 1.918 : 1.272;
  const frame = glass ? 0x464d50 : 0x564638;
  f.plane(x, 1.084, 0.076, w, 2.38, glass ? M.metal : M.wood, glass ? 0x6f7474 : 0x785e45);
  f.plane(x, glass ? 1.19 : 1.513, 0.091, w - 0.223, glass ? 2.082 : 0.846, M.glass, 0xfdfae9);
  if (!detail) return;
  for (const j of [-1, 1]) f.box(x + j * w * 0.5, 1.15, 0.11, 0.087, 2.32, 0.143, M.metal, frame, true);
  f.box(x, 2.31, 0.12, w + 0.185, 0.12, 0.146, M.metal, frame, true);
  if (glass) f.box(x, 1.157, 0.121, 0.077, 2.287, 0.078, M.metal, frame, true);
  f.box(x + (glass ? 0.125 : 0.481), 1.071, 0.186, 0.041, 0.422, 0.094, M.metal, 0xe2e1d9);
  f.box(x, 0.057, 0.227, w + 0.33, 0.135, 0.456, M.granite, 0xb8b4aa, true);
  f.box(x, 2.513, 0.485, w + 0.796, 0.106, 1.039, M.metal, 0x686c6b);
  f.box(x, 2.446, 0.468, 0.46, 0.019, 0.175, M.lamp, 0xffecc4);
  if (style === 'flats') {
    f.box(x - w * 0.5 - 0.257, 1.261, 0.129, 0.331, 0.55, 0.154, M.metal, 0x807e74, true);
    for (let i = 0; i < 5; i++)
      f.plane(x - w * 0.5 - 0.257, 1.071 + i * 0.09, 0.21, 0.237, 0.047, M.paint, 0xe4ddcd);
  }
}

export function shuttersAndTrim(f, x, y, w, h, style, trim) {
  const business = style === 'business' || style === 'public';
  if (!business && style !== 'house' && style !== 'flats') return;
  for (const s of [-1, 1]) f.box(x + s * w * 0.5, y, 0.111, 0.071, h + 0.118, 0.121, M.metal, trim, true);
  f.box(x, y + h * 0.5, 0.11, w + 0.134, 0.064, 0.121, M.metal, trim, true);
  if (business) f.box(x, y + h * 0.5 + 0.113, 0.154, w + 0.219, 0.149, 0.243, M.metal, 0x727575, true);
}
