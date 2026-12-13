import { cross, dot, sub, unit, up, hypot, sin, cos, PI, clamp } from './math.js';

export const M = {
  paving: 0,
  cobbles: 1,
  stone: 2,
  plaster: 3,
  roof: 4,
  granite: 5,
  wood: 6,
  slate: 7,
  paint: 8,
  metal: 9,
  glass: 10,
  shop: 11,
  print: 15,
  sign: 16,
  lamp: 17,
  leaf: 18,
  water: 19,
  street: 20,
  gold: 21,
  cloth: 22,
  litGlass: 23,
  canopy: 29,
  hedge: 83,
  wire: 84,
};
const scale = [0.4, 0.5, 0.245, 0.29, 0.4, 0.63, 0.42, 0.35];
export const tint = (color, f) =>
  (clamp(Math.round((color >> 16) * f), 0, 255) << 16) |
  (clamp(Math.round(((color >> 8) & 255) * f), 0, 255) << 8) |
  clamp(Math.round((color & 255) * f), 0, 255);
const defaultUV = [0, 1, 1, 1, 1, 0, 0, 0];

// The vertex layout is xyz, normal, uv, material, and packed sRGB tint + local visibility.
export class Mesh {
  constructor() {
    this.v = new Float32Array(40960);
    this.c = new Uint32Array(this.v.buffer);
    this.i = new Uint32Array(8192);
    this.n = this.count = 0;
  }
  room() {
    if (this.n * 10 + 40 >= this.v.length) {
      const next = new Float32Array(this.v.length * 2);
      next.set(this.v);
      this.v = next;
      this.c = new Uint32Array(next.buffer);
    }
    if (this.count + 6 >= this.i.length) {
      const next = new Uint32Array(this.i.length * 2);
      next.set(this.i);
      this.i = next;
    }
  }
  vertex(p, n, u, v, m, c, ao) {
    let k = this.n++ * 10,
      a = this.v;
    a[k++] = p[0];
    a[k++] = p[1];
    a[k++] = p[2];
    a[k++] = n[0];
    a[k++] = n[1];
    a[k++] = n[2];
    a[k++] = u;
    a[k++] = v;
    a[k++] = m;
    this.c[k] = (c >> 16) | (c & 0xff00) | ((c & 255) << 16) | (Math.round(255 * ao) << 24);
  }
  face(a, b, c, d, m = 8, col = 0xffffff, uv = null, ao = 1, normal = null) {
    const e = sub(b, a),
      f = sub(d || c, a);
    const n = normal || unit(cross(e, f));
    if (!uv && m < 8) {
      let w = hypot(...e) * scale[m],
        h = hypot(...f) * scale[m];
      uv = [0, h, w, h, w, 0, 0, 0];
    }
    uv = uv || defaultUV;
    this.room();
    const i = this.n,
      idx = this.i;
    this.vertex(a, n, uv[0], uv[1], m, col, ao);
    this.vertex(b, n, uv[2], uv[3], m, col, ao);
    this.vertex(c, n, uv[4], uv[5], m, col, ao);
    idx[this.count++] = i;
    idx[this.count++] = i + 1;
    idx[this.count++] = i + 2;
    if (d) {
      this.vertex(d, n, uv[6], uv[7], m, col, ao);
      idx[this.count++] = i;
      idx[this.count++] = i + 2;
      idx[this.count++] = i + 3;
    }
  }
  surface(a, b, c, roof, color) {
    const n = unit(cross(sub(b, a), sub(c, a)));
    if (roof && n[1] < 0) for (let k = 0; k < 3; k++) n[k] *= -1;
    const u = Math.abs(n[1]) > 0.998 ? [1, 0, 0] : unit(cross(up, n));
    const v = cross(n, u),
      m = roof ? 4 : 3;
    const uv = [a, b, c].flatMap((p) => [dot(u, p) * scale[m], -dot(v, p) * scale[m]]);
    this.face(a, b, c, null, m, color, uv, 1, n);
  }
  upload(gl) {
    if (!this.count) return null;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const buffers = [];
    for (const [target, data] of [
      [gl.ARRAY_BUFFER, this.v.subarray(0, this.n * 10)],
      [gl.ELEMENT_ARRAY_BUFFER, this.i.subarray(0, this.count)],
    ]) {
      const buf = gl.createBuffer();
      gl.bindBuffer(target, buf);
      gl.bufferData(target, data, gl.STATIC_DRAW);
      buffers.push(buf);
    }
    [3, 3, 2, 1, 4].forEach((size, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(
        i,
        size,
        i === 4 ? gl.UNSIGNED_BYTE : gl.FLOAT,
        i === 4,
        40,
        [0, 12, 24, 32, 36][i],
      );
    });
    gl.bindVertexArray(null);
    const count = this.count;
    return {
      count,
      draw() {
        gl.bindVertexArray(vao);
        gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, 0);
      },
      dispose() {
        gl.deleteVertexArray(vao);
        buffers.forEach((buf) => gl.deleteBuffer(buf));
      },
    };
  }
}

// Façade coordinates: X runs along a wall, Z points out into the street.
export class Frame {
  constructor(mesh, x, y, z, ux = 1, uz = 0) {
    Object.assign(this, { mesh, x, y, z, ux, uz });
  }
  p(x, y, z) {
    return [this.x + x * this.ux - z * this.uz, this.y + y, this.z + x * this.uz + z * this.ux];
  }
  at(x, y, z, a = 0) {
    const c = cos(a),
      s = sin(a);
    return new Frame(this.mesh, ...this.p(x, y, z), this.ux * c - this.uz * s, this.uz * c + this.ux * s);
  }
  face(a, b, c, d, m, color, uv, ao) {
    this.mesh.face(this.p(...a), this.p(...b), this.p(...c), d ? this.p(...d) : null, m, color, uv, ao);
  }
  plane(x, y, z, w, h, m, col, uv, ao) {
    this.mesh.face(
      this.p(x - w / 2, y - h / 2, z),
      this.p(x + w / 2, y - h / 2, z),
      this.p(x + w / 2, y + h / 2, z),
      this.p(x - w / 2, y + h / 2, z),
      m,
      col,
      uv,
      ao,
    );
  }
  // Centred box. Wall details can omit their back faces.
  box(x, y, z, w, h, d, m, col, open = false) {
    const x0 = x - w * 0.5,
      x1 = x + w * 0.5,
      y0 = y - h * 0.5,
      y1 = y + h * 0.5,
      z0 = z - d * 0.5,
      z1 = z + d * 0.5;
    const a = this.p(x0, y0, z1),
      b = this.p(x1, y0, z1),
      c = this.p(x1, y1, z1),
      e = this.p(x0, y1, z1);
    const f = this.p(x0, y0, z0),
      g = this.p(x1, y0, z0),
      j = this.p(x1, y1, z0),
      k = this.p(x0, y1, z0);
    const mesh = this.mesh;
    mesh.face(a, b, c, e, m, col);
    mesh.face(b, g, j, c, m, col);
    mesh.face(f, a, e, k, m, col);
    mesh.face(e, c, j, k, m, col);
    mesh.face(f, g, b, a, m, col, null, 0.74);
    if (!open) mesh.face(g, f, k, j, m, col);
  }
  column(x, y, z, r, top, h, m, col, sides = 10, cap = true) {
    for (let j = 0; j < sides; j++) {
      const a = (j * 2 * PI) / sides,
        b = ((j + 1) * 2 * PI) / sides;
      const p = [x + r * sin(a), y, z + r * cos(a)],
        q = [x + r * sin(b), y, z + r * cos(b)];
      const t = [x + top * sin(b), y + h, z + top * cos(b)],
        s = [x + top * sin(a), y + h, z + top * cos(a)];
      this.face(p, q, t, s, m, col);
      if (cap && top) this.face(s, t, [x, y + h, z], null, m, col);
    }
  }
}
