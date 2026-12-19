/* Contas pequenas. Giros em quatérnios. */
import type { Quat, V3 } from './scene';

export const { PI, sin, cos, min, max, abs, hypot, floor, exp } = Math;
export const TAU = PI * 2;
export const clamp = (x: number, a = 0, b = 1) => min(b, max(a, x));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const mix3 = (a: V3, b: V3, t: number): V3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const times = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export const lin = (x: number, a: number, b: number) => clamp((x - a) / (b - a));
export const ramp = (x: number, a: number, b: number) => { const t = lin(x, a, b); return t * t * (3 - 2 * t); };
export const unit = (v: V3): V3 => { const l = hypot(...v); return [v[0] / l, v[1] / l, v[2] / l]; };
export const rnd = (n: number) => { const x = sin(n * 127.1 + 11.7) * 43758.5453; return x - floor(x); };

export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const qmul = (a: Quat, b: Quat): Quat => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
/** giro em y, depois em x, depois em z */
export const turn = (yaw: number, pitch = 0, roll = 0): Quat => qmul(qmul([0, sin(yaw / 2), 0, cos(yaw / 2)], [sin(pitch / 2), 0, 0, cos(pitch / 2)]), [0, 0, sin(roll / 2), cos(roll / 2)]);
export const spin = (q: Quat, v: V3): V3 => { const [x, y, z, w] = q, a = y * v[2] - z * v[1] + w * v[0], b = z * v[0] - x * v[2] + w * v[1], c = x * v[1] - y * v[0] + w * v[2]; return [v[0] + 2 * (y * c - z * b), v[1] + 2 * (z * a - x * c), v[2] + 2 * (x * b - y * a)]; };
/** de um giro a outro, pelo caminho curto */
export const qmix = (a: Quat, b: Quat, t: number): Quat => { const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1, q = a.map((v, i) => mix(v, b[i] * s, t)), l = hypot(q[0], q[1], q[2], q[3]) || 1; return q.map((v) => v / l) as Quat; };
