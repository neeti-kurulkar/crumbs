import { findPath, free, nearestFree, type P } from "./nav";

/** Standing eye height, a little above most of the animals. */
export const EYE = 1.45;
/** Eye height for looking closely at something: crouch for low things, stretch for high ones. */
export const eyeFor = (y: number) => Math.min(2.1, Math.max(0.62, y < 1.1 ? y + 0.5 : y < 1.6 ? EYE + 0.1 : y + 0.28));

const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const smooth = (t: number) => t * t * t * (t * (6 * t - 15) + 10);

interface Glide { path: P[]; lengths: number[]; total: number; t: number; time: number; from: { eye: number; yaw: number; pitch: number }; to: { eye: number; yaw: number; pitch: number }; then: (() => void) | null }

/** The player: a pair of eyes that glides from place to place. */
export class Visitor {
  x: number;
  z: number;
  eye = EYE;
  yaw = 0;
  pitch = 0;
  private glide: Glide | null = null;
  private spin = { yaw: 0, pitch: 0 };
  private pace: P = [0, 0];
  constructor(at: P, look: [number, number, number], readonly calm: boolean) {
    [this.x, this.z] = at;
    Object.assign(this, this.aim(look, at, EYE));
  }
  get busy() {
    return !!this.glide;
  }
  get position(): P {
    return [this.x, this.z];
  }

  private aim(look: [number, number, number], from: P, eye: number) {
    const dx = look[0] - from[0], dz = look[2] - from[1];
    return { yaw: Math.atan2(-dx, -dz), pitch: Math.max(-1.3, Math.min(1, Math.atan2(look[1] - eye, Math.hypot(dx, dz)))) };
  }

  /** One smooth move: travel, height and gaze all start and finish together. */
  goTo(to: P, eye: number, look: [number, number, number] | null, others: { at: P; r: number }[] = [], then: (() => void) | null = null, slower = 1) {
    const start: P = free(this.x, this.z) ? this.position : (nearestFree(this.x, this.z) ?? this.position);
    const near = Math.hypot(to[0] - this.x, to[1] - this.z) < 0.06;
    const path = near ? [to] : (findPath(start, to, others) ?? findPath(start, to));
    if (!path) return false;
    path.unshift(this.position);
    const lengths = path.map((p, i) => (i ? Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1]) : 0));
    const total = lengths.reduce((a, c) => a + c, 0);
    const aim = look ? this.aim(look, to, eye) : { yaw: this.yaw, pitch: this.pitch * 0.4 };
    const turn = angle(aim.yaw - this.yaw);
    // Unhurried, and never a fast spin
    const time = this.calm ? 0.001 : slower * Math.min(2.6, Math.max(0.55, 0.35 + total / 2.3, Math.abs(turn) / 1.7, Math.abs(eye - this.eye) / 1.1));
    this.spin.yaw = this.spin.pitch = 0;
    this.glide = { path, lengths, total, t: 0, time, from: { eye: this.eye, yaw: this.yaw, pitch: this.pitch }, to: { eye, yaw: this.yaw + turn, pitch: aim.pitch }, then };
    return true;
  }

  drag(dx: number, dy: number) {
    if (this.glide) {
      // Looking around mid-move takes over the gaze but not the walk
      const g = this.glide;
      g.from.yaw += dx;
      g.to.yaw += dx;
      g.from.pitch += dy;
      g.to.pitch += dy;
      return;
    }
    this.yaw = angle(this.yaw + dx);
    this.pitch = Math.max(-1.35, Math.min(1.1, this.pitch + dy));
    this.spin = { yaw: dx, pitch: dy };
  }

  update(dt: number, push: P, dragging: boolean) {
    const g = this.glide;
    if (g && (push[0] || push[1])) this.glide = null;
    else if (g) {
      g.t = Math.min(1, g.t + dt / g.time);
      const k = smooth(g.t);
      let left = k * g.total;
      for (let i = 1; i < g.path.length; i++) {
        if (left <= g.lengths[i] || i === g.path.length - 1) {
          const s = g.lengths[i] ? Math.min(1, left / g.lengths[i]) : 1;
          const x = g.path[i - 1][0] + (g.path[i][0] - g.path[i - 1][0]) * s, z = g.path[i - 1][1] + (g.path[i][1] - g.path[i - 1][1]) * s;
          // Rounds off the corners of the route
          const soft = g.t === 1 || this.calm ? 1 : Math.min(1, dt * (9 + 30 * g.t * g.t));
          this.x += (x - this.x) * soft;
          this.z += (z - this.z) * soft;
          break;
        }
        left -= g.lengths[i];
      }
      this.eye = g.from.eye + (g.to.eye - g.from.eye) * k;
      this.yaw = g.from.yaw + (g.to.yaw - g.from.yaw) * k;
      this.pitch = Math.max(-1.35, Math.min(1.1, g.from.pitch + (g.to.pitch - g.from.pitch) * k));
      if (g.t === 1) {
        this.glide = null;
        g.then?.();
      }
      return;
    }
    // A flick keeps turning for a moment
    if (!dragging && !this.calm) {
      const fade = Math.exp(-dt * 9);
      this.yaw = angle(this.yaw + this.spin.yaw * dt * 30);
      this.pitch = Math.max(-1.35, Math.min(1.1, this.pitch + this.spin.pitch * dt * 30));
      this.spin.yaw *= fade;
      this.spin.pitch *= fade;
    }
    const ramp = Math.min(1, dt * 7);
    this.pace = [this.pace[0] + (push[0] * 1.9 - this.pace[0]) * ramp, this.pace[1] + (push[1] * 1.9 - this.pace[1]) * ramp];
    if (push[0] || push[1]) this.eye += (EYE - this.eye) * Math.min(1, dt * 4);
    const [vx, vz] = this.pace;
    if (Math.hypot(vx, vz) > 0.02) {
      if (free(this.x + vx * dt, this.z)) this.x += vx * dt;
      if (free(this.x, this.z + vz * dt)) this.z += vz * dt;
    }
  }
}
