/* As peças, feitas por conta: o cubo, o arco, a esteira e o símbolo da marca.
   Unidade: o lado de um cubo. k (0 … 1) diz a ordem em que a peça se desenha. */
import earcut from 'earcut';
import logo from './logo.json';

export interface Geo { v: Float32Array; n: Float32Array; k: Float32Array; idx: Uint32Array }
type Ring = [number, number][];
const { sin, cos, PI, hypot, max, min, abs, sign, atan2 } = Math;
const clamp = (x: number, a = 0, b = 1) => min(b, max(a, x));

/** cubo de lado 1 com as quinas arredondadas */
export function cube(steps: number, r = 0.055): Geo {
  const line: number[] = []; for (let i = 0; i <= steps; i++) line.push(-0.5 + r * (1 - cos((i / steps) * (PI / 2)))); const P = [...line, ...line.map((x) => -x).reverse()], m = P.length;
  const v: number[] = [], n: number[] = [], idx: number[] = [], q = 0.5 - r;
  for (let ax = 0; ax < 3; ax++) for (const s of [1, -1]) {
    const b = v.length / 3, u = (ax + 1) % 3, w = (ax + 2) % 3;
    for (const a of P) for (const c of P) { const p = [0, 0, 0]; p[ax] = 0.5 * s; p[u] = a * s; p[w] = c; const i = p.map((x) => clamp(x, -q, q)), d = p.map((x, j) => x - i[j]), l = hypot(d[0], d[1], d[2]) || 1; for (let j = 0; j < 3; j++) { v.push(i[j] + (d[j] / l) * r); n.push(d[j] / l); } }
    for (let i = 0; i < m - 1; i++) for (let j = 0; j < m - 1; j++) { const a = b + i * m + j; idx.push(a, a + m, a + 1, a + 1, a + m, a + m + 1); }
  }
  return { v: new Float32Array(v), n: new Float32Array(n), k: new Float32Array(v.length / 3), idx: new Uint32Array(idx) };
}

/** uma barra de seção quadrada e macia, ao longo de um caminho */
function sweep(path: (t: number) => { p: number[]; side: number[]; up: number[] }, nu: number, a: number, b: number, soft: number, nv: number): Geo {
  const v: number[] = [], n: number[] = [], k: number[] = [], idx: number[] = [], S: number[][] = [];
  for (let j = 0; j < nv; j++) { // retângulo arredondado
    const g = (j / nv) * 2 * PI + PI / 4, x = cos(g), y = sin(g), m = max(abs(x), abs(y)); let X = (x / m) * a, Y = (y / m) * b; const ix = clamp(X, soft - a, a - soft), iy = clamp(Y, soft - b, b - soft), dx = X - ix, dy = Y - iy, l = hypot(dx, dy) || 1; S.push([ix + (dx / l) * soft, iy + (dy / l) * soft, dx / l, dy / l]);
  }
  for (let i = 0; i <= nu; i++) { const t = i / nu, c = path(t); for (const s of S) { for (let d = 0; d < 3; d++) { v.push(c.p[d] + c.side[d] * s[0] + c.up[d] * s[1]); n.push(c.side[d] * s[2] + c.up[d] * s[3]); } k.push(t); } }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const q = i * nv + j, r = i * nv + ((j + 1) % nv); idx.push(q, q + nv, r, r, q + nv, r + nv); }
  return { v: new Float32Array(v), n: new Float32Array(n), k: new Float32Array(k), idx: new Uint32Array(idx) };
}

export const ARCH = { w: 1.78, h: 3.5 };
/** o portão por onde as peças passam; o plano dele olha para z */
export function arch(low: boolean): Geo {
  const { w, h } = ARCH, r = 1.25, up = h - r + 0.6, arc = (PI / 2) * r, top = 2 * (w - r), L = 2 * up + 2 * arc + top;
  return sweep((t) => {
    let s = t * L, x: number, y: number, a: number;
    if (s < up) { x = -w; y = -0.6 + s; a = PI / 2; } else if ((s -= up) < arc) { const g = s / r; x = -w + r - r * cos(g); y = h - r + r * sin(g); a = PI / 2 - g; } else if ((s -= arc) < top) { x = -w + r + s; y = h; a = 0; } else if ((s -= top) < arc) { const g = s / r; x = w - r + r * sin(g); y = h - r + r * cos(g); a = -g; } else { s -= arc; x = w; y = h - r - s; a = -PI / 2; }
    return { p: [x, y, 0], side: [-sin(a), cos(a), 0], up: [0, 0, 1] };
  }, low ? 44 : 80, 0.2, 0.36, 0.11, 20);
}

/** a esteira: s anda de trás para a frente, em curva leve */
export const LANE = { a: -22, b: 46 };
export const lane = (s: number): [number, number, number] => [2.6 * sin(s * 0.085) - 1.2 * sin(s * 0.03), 0, -s];
export const laneYaw = (s: number) => { const a = lane(s - 0.1), b = lane(s + 0.1); return atan2(-(b[0] - a[0]), -(b[2] - a[2])); };
export const belt = (low: boolean): Geo => sweep((t) => { const s = LANE.a + (LANE.b - LANE.a) * t, p = lane(s), y = laneYaw(s); return { p: [p[0], 0.15, p[2]], side: [cos(y), 0, -sin(y)], up: [0, 1, 0] }; }, low ? 90 : 170, 1.02, 0.13, 0.12, 20);

/* ------------------------------------------------------- o símbolo */
const area = (r: Ring) => r.reduce((s, a, i) => { const b = r[(i + 1) % r.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;
function extrude(ring: Ring, depth: number, bevel: number, order: (x: number, y: number) => number, steps: number): Geo {
  const R = area(ring) > 0 ? ring : [...ring].reverse(), N = R.length, v: number[] = [], n: number[] = [], k: number[] = [], idx: number[] = [], z = depth / 2;
  // normal de cada lado e, por vértice, a média (curva) ou a do próprio lado (quina)
  const E = R.map((a, i) => { const b = R[(i + 1) % N], l = hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; });
  const J = R.map((_, i) => { const a = E[(i + N - 1) % N], b = E[i], d = a[0] * b[0] + a[1] * b[1], m = [a[0] + b[0], a[1] + b[1]], l = hypot(m[0], m[1]) || 1; return { soft: d > 0.8, n: [m[0] / l, m[1] / l], push: 1 / max(0.45, l / 2) }; });
  // nas pontas finas o chanfro encolhe, para um lado não atravessar o outro
  const room = R.map((p, i) => { let best = 9; const d = [-J[i].n[0], -J[i].n[1]]; for (let j = 0; j < N; j++) { if (j === i || j === (i + N - 1) % N) continue; const a = R[j], b = R[(j + 1) % N], e = [b[0] - a[0], b[1] - a[1]], q = d[0] * e[1] - d[1] * e[0]; if (abs(q) < 1e-9) continue; const t = ((a[0] - p[0]) * e[1] - (a[1] - p[1]) * e[0]) / q, u = ((a[0] - p[0]) * d[1] - (a[1] - p[1]) * d[0]) / q; if (t > 1e-4 && u >= 0 && u <= 1) best = min(best, t); } return best; });
  const tips = R.map((p, i) => { let m = min(1, (room[i] * 0.4) / bevel); R.forEach((o, j) => { const a = E[(j + N - 1) % N], b = E[j]; if (a[0] * b[0] + a[1] * b[1] < -0.2) m = min(m, 0.04 + hypot(p[0] - o[0], p[1] - o[1]) * 1.6); }); return clamp(m, 0.02, 1); });
  const inset = (d: number) => R.map((p, i) => [p[0] - J[i].n[0] * d * J[i].push * tips[i], p[1] - J[i].n[1] * d * J[i].push * tips[i]] as [number, number]);
  const rings = Array.from({ length: steps + 1 }, (_, i) => { const a = (i / steps) * (PI / 2); return { r: inset(bevel * (1 - cos(a))), z: z - bevel + bevel * sin(a), nr: cos(a), nz: sin(a) }; });
  const put = (p: [number, number], zz: number, a: number, b: number, c: number) => { v.push(p[0], p[1], zz); n.push(a, b, c); k.push(order(p[0], p[1])); };
  const top = rings[steps].r, tri = earcut(top.flat());
  for (const s of [1, -1]) { const b = v.length / 3; top.forEach((p) => put(p, z * s, 0, 0, s)); for (let i = 0; i < tri.length; i += 3) idx.push(b + tri[i], b + tri[i + 1], b + tri[i + 2]); }
  const band = (A: typeof rings[0], B: typeof rings[0], sa: number, sb: number) => { for (let i = 0; i < N; i++) { const j = (i + 1) % N, b = v.length / 3, na = J[i].soft ? J[i].n : E[i], nb = J[j].soft ? J[j].n : E[i]; put(A.r[i], A.z * sa, na[0] * A.nr, na[1] * A.nr, A.nz * sa); put(A.r[j], A.z * sa, nb[0] * A.nr, nb[1] * A.nr, A.nz * sa); put(B.r[i], B.z * sb, na[0] * B.nr, na[1] * B.nr, B.nz * sb); put(B.r[j], B.z * sb, nb[0] * B.nr, nb[1] * B.nr, B.nz * sb); idx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); } };
  band(rings[0], rings[0], -1, 1); for (let i = 0; i < steps; i++) { band(rings[i], rings[i + 1], 1, 1); band(rings[i], rings[i + 1], -1, -1); }
  return { v: new Float32Array(v), n: new Float32Array(n), k: new Float32Array(k), idx: new Uint32Array(idx) };
}
function join(...g: Geo[]): Geo {
  const o: Geo = { v: new Float32Array(g.reduce((s, a) => s + a.v.length, 0)), n: new Float32Array(g.reduce((s, a) => s + a.n.length, 0)), k: new Float32Array(g.reduce((s, a) => s + a.k.length, 0)), idx: new Uint32Array(g.reduce((s, a) => s + a.idx.length, 0)) };
  let a = 0, b = 0; for (const x of g) { o.v.set(x.v, a * 3); o.n.set(x.n, a * 3); o.k.set(x.k, a); for (let i = 0; i < x.idx.length; i++) o.idx[b + i] = x.idx[i] + a; a += x.k.length; b += x.idx.length; } return o;
}
/** no celular, metade dos pontos do contorno; as quinas ficam */
const thin = (r: Ring, low: boolean): Ring => (low ? r.filter((p, i) => { const a = r[(i + r.length - 1) % r.length], b = r[(i + 1) % r.length], u = [p[0] - a[0], p[1] - a[1]], w = [b[0] - p[0], b[1] - p[1]]; return i % 3 === 0 || (u[0] * w[0] + u[1] * w[1]) / (hypot(u[0], u[1]) * hypot(w[0], w[1]) || 1) < 0.93; }) : r);
/** a nuvem se desenha da esquerda para a direita, por cima */
export const cloud = (low: boolean): Geo => join(...(logo.cloud as Ring[]).map((r) => extrude(thin(r, low), 1.0, 0.12, (x, y) => clamp(0.02 + 0.96 * (1 - atan2(y - 1.1, x) / PI)), low ? 2 : 5)));
export const ribbon = (low: boolean): Geo => extrude(thin(logo.ribbon as Ring, low), 1.3, 0.06, (x) => clamp((x + 4.8) / 9.6), low ? 2 : 4);
/** x, y, largura e altura de cada quadradinho */
export const SQUARES = logo.squares as [number, number, number, number][];
void sign;
