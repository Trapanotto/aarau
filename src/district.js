import { Frame, M } from './mesh.js';
import { cos, sin, PI, min, max } from './math.js';
const steel = 0x939995,
  dark = 0x343738,
  white = 0xffffff;
export function streetFixture(mesh, world, [type, x, z, a = 0, width, name]) {
  const f = new Frame(mesh, x, world.height(x, z), z, cos(a), sin(a));
  if (type === 'crossing') {
    // Centre each yellow band on the surveyed crossing, following the local road slope.
    const p = (u, v) => {
      const [x, , z] = f.p(u, 0, v);
      return [u, world.height(x, z) - f.y + 0.061, v];
    };
    for (let i = -Math.floor(width * 0.5); i <= Math.floor(width * 0.5); i++) {
      const y = i * 0.936;
      for (let k = -2; k < 2; k++) {
        const l = k * 0.796,
          r = l + 0.796;
        f.face(p(l, y - 0.228), p(r, y - 0.228), p(r, y + 0.228), p(l, y + 0.228), M.paint, 0xefba31);
      }
    }
  } else if (type === 'traffic_signals') {
    f.column(0, -0.248, 0, 0.069, 0.054, 3.96, M.metal, steel, 8);
    for (const side of [-1, 1]) {
      const s = f.at(0, 2.997, 0, (side * PI) / 2);
      s.box(0, 0, 0.128, 0.418, 1.127, 0.214, M.paint, dark);
      for (let j = -1; j <= 1; j++) {
        const y = j * 0.33;
        s.box(0, y + 0.124, 0.317, 0.318, 0.055, 0.231, M.metal, dark);
        const light = (Math.round(x) % 3 === 0 ? 1 : -1) === j;
        const c = j === 1 ? (light ? 0xff3222 : 0x6c1b1c) : j === 0 ? 0x8c6327 : light ? 0x2fca67 : 0x1a4e37;
        for (let i = 0; i < 12; i++) {
          const p = (k) => [0.124 * cos((PI * k) / 6), y + 0.122 * sin((PI * k) / 6), 0.241];
          s.face([0, y, 0.241], p(i), p(i + 1), null, M.paint, c);
        }
      }
    }
    f.box(0, 1.173, 0, 0.183, 0.307, 0.192, M.paint, 0xe9ac21);
  } else if (type === 'bus_stop') {
    f.column(0, -0.216, 0, 0.051, 0.044, 3.446, M.metal, steel, 8);
    for (const angle of [0, PI]) {
      const g = f.at(0, 0, 0, angle);
      g.box(0, 2.971, 0.053, 1.269, 0.471, 0.067, M.metal, 0x273d56);
      g.plane(0, 2.979, 0.095, 1.211, 0.399, M.sign, white, world.uv['stop:' + name]);
      g.box(0, 1.571, 0.056, 0.658, 0.94, 0.076, M.metal, dark);
      g.plane(0, 1.566, 0.102, 0.608, 0.877, M.print, white, world.uv.schedule);
    }
  } else if (type === 'post_box') {
    for (const s of [-1, 1]) f.column(s * 0.193, -0.186, 0, 0.039, 0.04, 1.103, M.metal, steel, 7);
    f.box(0, 1.089, 0, 0.611, 0.748, 0.352, M.paint, 0xffc305);
    f.plane(0, 0.974, 0.182, 0.428, 0.137, M.print, white, world.uv.post);
    f.box(0, 1.277, 0.189, 0.452, 0.069, 0.046, M.metal, dark);
  } else if (type === 'bollard') {
    f.column(0, -0.231, 0, 0.088, 0.078, 1.073, M.metal, steel, 10);
    f.column(0, 0.632, 0, 0.081, 0.081, 0.109, M.paint, 0xc1312a, 10);
  } else if (type === 'fire_hydrant') {
    f.column(0, -0.194, 0, 0.121, 0.113, 0.712, M.metal, 0xb22a1a, 12);
    f.column(0, 0.518, 0, 0.148, 0.161, 0.246, M.paint, 0xce301d, 12);
    f.column(0, 0.764, 0, 0.178, 0.089, 0.112, M.paint, 0xeb3826, 12);
    f.box(0, 0.614, 0, 0.515, 0.135, 0.151, M.metal, steel);
  } else if (type === 'waste_basket') {
    f.column(0, -0.171, 0, 0.183, 0.237, 0.991, M.metal, steel, 14);
    f.column(0, 0.82, 0, 0.241, 0.216, 0.112, M.metal, dark, 14);
    f.column(0, 0.936, 0, 0.238, 0.213, 0.05, M.metal, steel, 14);
  } else if (type === 'bicycle_parking') {
    for (let i = -2; i < 3; i++) {
      const g = f.at(i * 0.71, 0, 0, PI * 0.39);
      for (const s of [-1, 1]) g.column(s * 0.428, -0.12, 0, 0.027, 0.027, 0.887, M.metal, steel, 6);
      g.box(0, 0.765, 0, 0.903, 0.044, 0.046, M.metal, steel);
      if ((i + Math.round(z)) % 3 === 0) continue;
      const color = [0x355566, 0xad3727, 0xc1b79b, 0x393f3e, 0x477474][i + 2];
      for (const s of [-1, 1]) {
        for (let j = 0; j < 18; j++) {
          const p = (k, r) => [s * 0.566 + r * cos((k * PI) / 9), 0.358 + r * sin((k * PI) / 9), 0.087];
          g.face(p(j, 0.355), p(j, 0.314), p(j + 1, 0.314), p(j + 1, 0.355), M.paint, dark);
          if (j % 2 === 0) g.face(p(j, 0), p(j, 0.334), p(j + 0.106, 0.334), null, M.metal, steel);
        }
        g.face(
          [s * 0.567, 0.36, 0.087],
          [s * 0.542, 0.36, 0.087],
          [s * 0.383, 0.84, 0.087],
          [s * 0.42, 0.84, 0.087],
          M.paint,
          color,
        );
        g.face(
          [0, 0.32, 0.087],
          [0, 0.352, 0.087],
          [s * 0.407, 0.853, 0.087],
          [s * 0.407, 0.801, 0.087],
          M.paint,
          color,
        );
      }
      g.box(0, 0.843, 0.087, 0.817, 0.046, 0.05, M.paint, color);
      g.box(-0.394, 0.907, 0.087, 0.24, 0.074, 0.147, M.paint, dark);
      g.box(0.43, 0.962, 0.087, 0.054, 0.052, 0.541, M.metal, steel);
    }
  }
}
export function balconies(f, w, rows, h, pitch, n, bid) {
  if (rows < 3 || rows > 11 || w < 8 || pitch > 4.6 || bid % 3 === 0 || f.ux < -0.32) return;
  const span = min(4.24, pitch * 1.564);
  for (let i = 1; i < n; i += 4) {
    const x = (i - (n - 1) * 0.5) * pitch;
    if (Math.abs(x) > w / 2 - span / 2) continue;
    for (let j = 1; j < rows; j++) {
      const y = (j * h) / rows + 0.141;
      f.box(x, y, 0.759, span, 0.203, 1.506, M.granite, 0xb6ae9e, true);
      f.box(x, y + 1.127, 1.444, span, 0.066, 0.071, M.metal, dark);
      if (bid % 2 === 0) {
        f.box(x, y + 0.56, 1.439, span, 0.928, 0.061, M.paint, 0xd9d7cb, true);
      } else {
        for (let k = 0; k <= 12; k++)
          f.plane(x + (k / 12 - 0.5) * span, y + 0.632, 1.456, 0.039, 1.047, M.metal, dark);
      }
      for (const s of [-1, 1]) {
        const edge = x + s * span * 0.491;
        f.box(edge, y + 1.126, 0.749, 0.068, 0.061, 1.452, M.metal, dark);
        f.box(edge, y + 0.631, 1.452, 0.059, 1.032, 0.059, M.metal, dark);
      }
      if ((i + bid + j) % 3 === 1) {
        f.box(x, y + 0.997, 1.578, 1.2, 0.244, 0.282, M.wood, 0x934129);
        for (let k = -3; k <= 3; k++)
          f.plane(x + k * 0.173, y + 1.176, 1.643, 0.284, 0.287, M.leaf, k % 3 ? 0x4a7331 : 0xbb3727);
      }
    }
  }
}
