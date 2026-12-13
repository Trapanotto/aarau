export const { cos, sin, sqrt, hypot, PI, min, max, abs, atan2, pow } = Math;
export const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
export const mix = (a, b, t) => a + (b - a) * t;
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const mul = (v, x) => [v[0] * x, v[1] * x, v[2] * x];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const unit = (v) => mul(v, 1 / (hypot(...v) || 1));
export const up = [0, 1, 0];
export function rng(n) {
  return () => {
    n = (Math.imul(1664525, n) + 1013904223) >>> 0;
    return n / 4294967296;
  };
}
export function basis(yaw, pitch, roll = 0) {
  const f = [sin(yaw) * cos(pitch), sin(pitch), -cos(yaw) * cos(pitch)];
  const r = unit(cross(f, up)),
    u = cross(r, f);
  return [add(mul(r, cos(roll)), mul(u, sin(roll))), add(mul(u, cos(roll)), mul(r, -sin(roll))), f];
}
export function viewProjection(pos, [r, u, f], aspect, fov, near = 0.055, far = 460) {
  const k = 1 / Math.tan(fov * 0.5);
  return matrix(
    mul(r, k / aspect),
    mul(u, k),
    mul(f, (far + near) / (far - near)),
    f,
    pos,
    (-2 * far * near) / (far - near),
  );
}
function matrix(x, y, z, w, pos, t) {
  return new Float32Array([
    x[0],
    y[0],
    z[0],
    w[0],
    x[1],
    y[1],
    z[1],
    w[1],
    x[2],
    y[2],
    z[2],
    w[2],
    -dot(x, pos),
    -dot(y, pos),
    t - dot(z, pos),
    1 - dot(w, pos) - dot(w, w),
  ]);
}
export function lightMatrix(center, sun, width) {
  const r = unit(cross(up, sun)),
    u = cross(sun, r);
  return matrix(mul(r, 2 / width), mul(u, 2 / width), mul(sun, -1 / 170), [0, 0, 0], center, 0);
}
export function groundMap(data) {
  return (x, z) => {
    x = clamp(x + 256, 0, 383.999);
    z = clamp(z + 256, 0, 383.999);
    const i = (x | 0) + (z | 0) * 385;
    return mix(mix(data[i], data[i + 1], x % 1), mix(data[i + 385], data[i + 386], x % 1), z % 1) * 0.01;
  };
}
