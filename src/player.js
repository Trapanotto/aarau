import { PI, sin, cos, clamp, hypot, mix, min, max } from './math.js';
import { move } from './world.js';

const home = { x: 11, z: 51, yaw: -0.298, pitch: 0.332 };
export class Player {
  constructor(world, audio) {
    this.world = world;
    this.audio = audio;
    this.reset();
  }
  reset() {
    Object.assign(this, home, {
      vx: 0,
      vz: 0,
      phase: 0,
      bob: 0,
      tilt: 0,
      surge: 0,
      impact: 0,
      impactVelocity: 0,
      stride: 0,
      side: 1,
      lookYaw: home.yaw,
      lookPitch: home.pitch,
      height: this.world.height(home.x, home.z),
    });
  }
  look(dx, dy, sensitivity) {
    this.lookYaw += dx * 0.00191 * sensitivity;
    this.lookPitch = clamp(this.lookPitch - dy * 0.00191 * sensitivity, -1.445, 1.513);
  }
  update(dt, keys, input, settings) {
    const down = (...ids) => Number(ids.some((id) => keys.has(id)));
    const forward = down('KeyW', 'ArrowUp') - down('KeyS', 'ArrowDown') + input.forward;
    const right = down('KeyD') - down('KeyA') + input.right;
    const fast = down('ShiftLeft', 'ShiftRight');
    this.lookYaw += (down('ArrowRight') - down('ArrowLeft')) * dt * 1.56;
    this.lookPitch = clamp(this.lookPitch + (down('PageUp') - down('PageDown')) * dt * 1.16, -1.445, 1.513);
    const a = 1 - Math.exp(-dt * 42);
    const turn = this.lookYaw - this.yaw;
    this.yaw += a * turn;
    this.pitch += a * (this.lookPitch - this.pitch);
    const speed = (fast ? 3.94 : 1.94) / max(1, hypot(forward, right));
    const vx = speed * (forward * sin(this.yaw) + right * cos(this.yaw));
    const vz = speed * (-forward * cos(this.yaw) + right * sin(this.yaw));
    const accel = 1 - Math.exp(-dt * (forward || right ? 11 : 16));
    const forwardDelta = (vx - this.vx) * sin(this.yaw) - (vz - this.vz) * cos(this.yaw);
    this.surge = mix(this.surge, clamp(forwardDelta * 0.008, -0.018, 0.018), 1 - Math.exp(-dt * 9));
    this.vx = mix(this.vx, vx, accel);
    this.vz = mix(this.vz, vz, accel);
    const x0 = this.x,
      z0 = this.z;
    if (hypot(this.vx, this.vz) > 0.007) {
      const steps = Math.ceil(dt / 0.024);
      for (let i = 0; i < steps; i++)
        [this.x, this.z] = move(this.world, this.x, this.z, (this.vx * dt) / steps, (this.vz * dt) / steps);
    }
    const delta = hypot(this.x - x0, this.z - z0),
      v = delta / max(0.0001, dt);
    this.tilt = mix(this.tilt, clamp(-right * 0.012 - turn * 0.14, -0.036, 0.036), 1 - Math.exp(-dt * 9));
    this.height = mix(this.height, this.world.height(this.x, this.z), 1 - Math.exp(-dt * 18));
    this.bob = mix(this.bob, min(1.37, v * 0.53), 1 - Math.exp(-dt * 11));
    const step = delta / (fast ? 1.202 : 0.909);
    // Damped chest mount. Solve in small time steps even when the frame rate drops.
    for (let t = dt; t > 0; t -= 0.008) {
      const tick = min(t, 0.008);
      this.impactVelocity -= (280 * this.impact + 18 * this.impactVelocity) * tick;
      this.impact += this.impactVelocity * tick;
    }
    this.phase += step * PI;
    this.stride += step;
    if (this.stride >= 1) {
      this.stride -= 1;
      this.side *= -1;
      this.impactVelocity -= min(0.49, v * 0.126) * (1 + 0.072 * this.side);
      this.audio.step(v, settings.weather === 0 || settings.weather === 3, this.side);
    }
    this.audio.update(this.x, this.z, this.yaw, this.world.fountains, settings.weather);
    return (
      (this.x <= -173.98 || this.x >= 72.98 || this.z <= -179.98 || this.z >= 85.98) && hypot(vx, vz) > 1
    );
  }
  camera(t, settings, intro = false) {
    const p = this.phase,
      b = this.bob,
      scale = settings.camera;
    const offset = (sin(p - 0.43) * 0.031 + sin(3 * p) * 0.003) * b * scale;
    const drift = sin(0.93 * t + sin(1.77 * t) * 0.28) * 0.00146 + sin(6.2 * t + 0.81) * 0.00026;
    const breath = scale * sin(t * 1.495) * 0.0031;
    const eye = [
      this.x + offset * cos(this.yaw),
      this.height + 1.61 + scale * (this.impact + b * (-0.024 * cos(2 * p - 0.51) + 0.005 * sin(p))) + breath,
      this.z + offset * sin(this.yaw),
    ];
    const roll =
      scale === 0
        ? 0
        : scale * (this.tilt + b * (0.009 * sin(p - 0.41) + 0.0016 * sin(3 * p + 0.84)) + drift);
    const pitch =
      this.pitch +
      scale * (b * 0.0045 * sin(2 * p - 0.39) + this.impact * 0.33 - this.surge + 0.36 * drift) +
      breath * 0.59;
    const yaw = this.yaw + scale * (0.0052 * b * sin(p + 0.376) + drift + 0.11 * this.tilt);
    const fov = (intro ? 1.376 : 1.23) + max(0, b - 1) * 0.061 * scale;
    return { eye, yaw, pitch, roll, fov };
  }
}
