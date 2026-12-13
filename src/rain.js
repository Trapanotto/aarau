import { M, tint } from './mesh.js';
import { sin, cos, PI } from './math.js';

// Shared entrance at Rain 16. The aluminium directory, door and jewellery displays
// are a modelled interpretation. No source claims a particular floor for the studio.
export function rainEntrance(f, w, h, uv) {
  const steel = 0xb8b4af,
    frame = 0x26282a,
    stone = 0xe6dac5,
    metal = 0xa89573,
    white = 0xffffff;
  const left = -w * 0.5 + 0.131,
    entry = left + 1.298,
    top = h - 0.59;
  const stud = (g, x, y, z, r, col) => {
    const p = (a) => [x + cos(a) * r, y + sin(a) * r, z];
    for (let j = 0; j < 12; j++)
      g.face([x, y, z + 0.004], p((j * PI) / 6), p(((j + 1) * PI) / 6), null, M.metal, col);
  };
  f.box(0, h * 0.5, 0.024, w - 0.062, h, 0.084, M.granite, stone);
  for (const s of [-1, 1]) {
    f.box(s * (w / 2 - 0.075), h * 0.5, 0.092, 0.157, h, 0.29, M.granite, stone);
    for (let k = 1; k < 7; k++)
      f.box(s * (w / 2 - 0.075), k * 0.531, 0.24, 0.162, 0.008, 0.012, M.paint, 0x988674);
  }
  // The recessed entry has its own reveal, brass fittings, threshold and headlight.
  const g = f.at(entry, 0, 0.078);
  g.box(0, 1.276, 0.037, 1.239, 2.548, 0.067, M.wood, 0x58453b);
  g.plane(0, 1.286, 0.083, 1.079, 2.173, M.shop + 1, 0x8b8984);
  g.plane(0, 2.575, 0.089, 1.173, 0.37, M.glass, 0xc1c0b3);
  g.box(0, 2.411, 0.165, 1.201, 0.087, 0.151, M.metal, frame);
  for (const s of [-1, 1]) {
    g.box(0.594 * s, 1.433, 0.132, 0.073, 2.845, 0.178, M.metal, frame);
    g.box(0.528 * s, 1.301, 0.109, 0.049, 2.267, 0.068, M.metal, 0x615145);
    g.box(0.499 * s, 1.304, 0.116, 0.008, 2.198, 0.064, M.metal, metal);
  }
  for (const y of [0.254, 2.354]) g.box(0, y, 0.114, 1.113, 0.056, 0.085, M.metal, frame);
  g.box(0, 0.149, 0.116, 1.111, 0.157, 0.104, M.metal, 0x696158);
  g.box(0, 0.046, 0.209, 1.273, 0.121, 0.527, M.granite, 0xcfc7b7);
  g.box(0, 0.105, 0.271, 1.161, 0.019, 0.204, M.metal, steel);
  for (const y of [0.816, 1.48]) g.box(-0.387, y, 0.211, 0.036, 0.046, 0.154, M.metal, metal);
  g.column(-0.387, 0.739, 0.291, 0.022, 0.022, 0.818, M.metal, 0xd2af74, 14);
  stud(g, -0.462, 0.682, 0.159, 0.028, metal);
  for (const y of [0.333, 1.288, 2.142]) g.column(0.553, y, 0.187, 0.022, 0.022, 0.103, M.metal, steel, 10);
  const sign = f.at(left + 0.335, 0, 0.263);
  sign.box(0, top * 0.5, -0.13, 0.685, top, 0.255, M.granite, 0xdee0d7);
  sign.box(0, 1.554, 0.012, 0.621, 0.738, 0.051, M.metal, 0x6a6760);
  sign.box(0, 1.553, 0.042, 0.607, 0.72, 0.022, M.metal, 0x9d9a8d);
  sign.box(0, 1.755, 0.059, 0.552, 0.222, 0.012, M.paint, 0x242424);
  sign.plane(0, 1.755, 0.067, 0.542, 0.154, M.print, white, uv.mk);
  for (const s of [-1, 1]) for (const y of [1.223, 1.888]) stud(sign, s * 0.269, y, 0.058, 0.007, 0x5c5b56);
  // Perforated brass intercom, speaker grille, backplate and illuminated pushbutton.
  sign.box(0, 1.419, 0.052, 0.544, 0.298, 0.022, M.metal, 0x5b5851);
  sign.box(0, 1.419, 0.065, 0.527, 0.282, 0.013, M.metal, 0x9b958a);
  for (let i = 0; i < 9; i++)
    sign.box(-0.094, 1.333 + i * 0.022, 0.073, 0.244, 0.008, 0.004, M.paint, 0x413d36);
  stud(sign, 0.148, 1.423, 0.077, 0.068, 0x3e3e3b);
  stud(sign, 0.148, 1.423, 0.083, 0.057, 0xd7d2b6);
  stud(sign, 0.148, 1.423, 0.087, 0.043, 0x867c69);
  sign.box(0.148, 1.332, 0.076, 0.047, 0.005, 0.004, M.lamp, 0xffcc94);
  sign.box(0, 2.309, 0.003, 0.321, 0.281, 0.032, M.paint, 0x2d383c);
  sign.plane(0, 2.309, 0.026, 0.293, 0.26, M.print, white, uv.rain16);
  for (let j = 0; j < 6; j++) sign.box(0, 0.604 + j * 0.055, 0.003, 0.468, 0.019, 0.023, M.metal, 0x615d54);

  const l = left + 1.941,
    r = w * 0.5 - 0.141,
    n = 3,
    dx = (r - l) / n;
  for (let j = 0; j < n; j++) {
    const a = f.at(l + (j + 0.5) * dx, 0, 0);
    a.plane(0, 1.547, 0.108, dx, 2.483, M.shop + 1, 0x77645e);
    a.box(-dx * 0.5, top * 0.5, 0.155, 0.069, top, 0.188, M.metal, frame);
    a.box(0, 0.164, 0.194, dx, 0.369, 0.283, M.granite, 0xc8b7a0);
    a.box(0, 0.428, 0.223, dx, 0.173, 0.216, M.wood, 0x58483f);
    a.box(0, 0.531, 0.198, dx, 0.039, 0.282, M.paint, 0xe4d7c2);
    a.box(0, 2.369, 0.205, dx, 0.052, 0.076, M.metal, frame);
    for (let k = -1; k <= 1; k++) {
      const x = k * dx * 0.31,
        y = 0.589 + (k === 0 ? 0.195 : 0);
      a.box(x, (y + 0.526) / 2, 0.22, 0.343, y - 0.526, 0.246, M.wood, 0x8d7253);
      a.box(x, y, 0.231, 0.327, 0.045, 0.225, M.paint, 0xd6c3ac);
      const c = [0xeae1cc, 0x3f3c3d, 0xcfb89c][(j + k + 4) % 3];
      a.column(x, y + 0.021, 0.203, 0.126, 0.146, 0.189, M.paint, tint(c, 0.93), 14);
      a.column(x, y + 0.21, 0.203, 0.146, 0.062, 0.07, M.paint, c, 14);
      a.column(x, y + 0.28, 0.203, 0.062, 0.058, 0.079, M.paint, c, 14);
      for (let i = -7; i <= 7; i++)
        stud(a, x + i * 0.014, y + 0.131 + Math.abs(i) * 0.016, 0.353, 0.009, 0xfad078);
      stud(a, x, y + 0.11, 0.355, 0.018, 0xfbd060);
      a.column(x, 2.216, 0.237, 0.051, 0.054, 0.135, M.metal, frame, 12);
      a.box(x, 2.218, 0.237, 0.075, 0.015, 0.071, M.lamp, 0xffe2ac);
    }
  }
  f.box(0, h - 0.301, 0.171, w - 0.115, 0.602, 0.264, M.paint, 0x313332);
  f.plane((l + r) / 2, h - 0.304, 0.315, 3.38, 0.511, M.print, white, uv.bottoni);
  f.box(0, h - 0.032, 0.251, w, 0.069, 0.49, M.metal, 0x53534f);
}
