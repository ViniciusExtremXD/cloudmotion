/* As peças, feitas por conta: o cubo, o arco, a esteira e o símbolo da marca.
   Unidade: o lado de um cubo. k (0 … 1) diz a ordem em que a peça se desenha. */
import earcut from 'earcut';
import logo from './logo.json';

export interface Geo { v: Float32Array; n: Float32Array; k: Float32Array; idx: Uint32Array }
type Ring = [number, number][];
const { sin, cos, PI, hypot, max, min, abs, atan2 } = Math;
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
/** O contorno já vem com as quinas arredondadas. O chanfro acompanha a largura:
    onde a peça afina, ele afina junto e nunca passa da metade dela. */
function extrude(ring: Ring, depth: number, bevel: number, order: (x: number, y: number) => number, steps: number): Geo {
  const R = area(ring) > 0 ? ring : [...ring].reverse(), N = R.length, v: number[] = [], n: number[] = [], k: number[] = [], idx: number[] = [], z = depth / 2;
  const E = R.map((a, i) => { const b = R[(i + 1) % N], l = hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; });
  const J = E.map((b, i) => { const a = E[(i + N - 1) % N], x = a[0] + b[0], y = a[1] + b[1], l = hypot(x, y) || 1; return [x / l, y / l]; });
  // o maior círculo que encosta neste ponto por dentro diz quanto chanfro cabe
  const room = R.map((p, i) => { let t = 9; for (const q of R) { const x = p[0] - q[0], y = p[1] - q[1], d = x * J[i][0] + y * J[i][1]; if (d > 1e-6) t = min(t, (x * x + y * y) / (2 * d)); } return min(1, (t * 0.92) / bevel); });
  const layer = (a: number, s: number) => R.forEach((p, i) => { const m = room[i], d = bevel * m * (1 - cos(a)), l = hypot(cos(a), m * sin(a)); v.push(p[0] - J[i][0] * d, p[1] - J[i][1] * d, s * (z - bevel + bevel * sin(a))); n.push((J[i][0] * cos(a)) / l, (J[i][1] * cos(a)) / l, (s * m * sin(a)) / l); k.push(order(p[0], p[1])); });
  for (let i = steps; i >= 0; i--) layer((i / steps) * (PI / 2), -1); for (let i = 0; i <= steps; i++) layer((i / steps) * (PI / 2), 1);
  const last = (2 * steps + 1) * N, tri = earcut(v.slice(last * 3), undefined, 3); for (let i = 0; i < tri.length; i += 3) idx.push(tri[i], tri[i + 1], tri[i + 2], last + tri[i], last + tri[i + 1], last + tri[i + 2]);
  for (let r = 0; r < 2 * steps + 1; r++) for (let i = 0; i < N; i++) { const j = (i + 1) % N, a = r * N + i, b = r * N + j; idx.push(a, b, a + N, a + N, b, b + N); }
  return { v: new Float32Array(v), n: new Float32Array(n), k: new Float32Array(k), idx: new Uint32Array(idx) };
}
function join(...g: Geo[]): Geo {
  const o: Geo = { v: new Float32Array(g.reduce((s, a) => s + a.v.length, 0)), n: new Float32Array(g.reduce((s, a) => s + a.n.length, 0)), k: new Float32Array(g.reduce((s, a) => s + a.k.length, 0)), idx: new Uint32Array(g.reduce((s, a) => s + a.idx.length, 0)) };
  let a = 0, b = 0; for (const x of g) { o.v.set(x.v, a * 3); o.n.set(x.n, a * 3); o.k.set(x.k, a); for (let i = 0; i < x.idx.length; i++) o.idx[b + i] = x.idx[i] + a; a += x.k.length; b += x.idx.length; } return o;
}
/** a nuvem se desenha da esquerda para a direita, por cima; a ponta de baixo, à esquerda, é o começo */
const sweepAt = (x: number, y: number) => { const a = atan2(y - 1.1, x); return clamp(0.02 + 0.96 * (1 - (a < -PI / 2 ? a + 2 * PI : a) / PI)); };
export const cloud = (low: boolean): Geo => join(...(logo.cloud as Ring[]).map((r) => extrude(r, 1.0, 0.1, sweepAt, low ? 3 : 5)));
export const ribbon = (low: boolean): Geo => extrude(logo.ribbon as Ring, 1.3, 0.06, (x) => clamp((x + 4.8) / 9.6), low ? 2 : 4);
/** x, y, largura e altura de cada quadradinho */
export const SQUARES = logo.squares as [number, number, number, number][];
