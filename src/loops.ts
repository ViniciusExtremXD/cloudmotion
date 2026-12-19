/* Os quadros do miolo, em laço: as mesmas peças do filme, devagar e sem emenda.
   u vai de 0 a 1 e o fim encosta no começo. */
import type { Frame, Item, Mood, Puff, Quat, V3 } from './scene';
import { PI, abs, add, cos, exp, lin, max, min, mix, mix3, qmul, ramp, rnd, sin, spin, turn } from './math';

const O: V3 = [0.905, 0.235, 0.036], C: V3 = [0.012, 0.335, 0.66], I: V3 = [0.040, 0.052, 0.285], S: V3 = [0.050, 0.056, 0.076], WALL: V3 = [0.40, 0.45, 0.52], ID: Quat = [0, 0, 0, 1], P: V3 = [245 / 255, 247 / 255, 247 / 255];
const PAPER: Mood = { top: P, mid: P, low: P, hor: 0.5, glow: [0, 0, 0], day: 1, key: [-0.50, 0.80, 0.44], keyCol: [1.2, 1.14, 1.05], up: [0.46, 0.49, 0.53], down: [0.30, 0.32, 0.35], shade: 0.22, mirror: 0.10, pool: [0, 0, 0], haze: [200, 400], puffLit: [1, 1, 1], puffDark: [0.62, 0.76, 0.86] };
const go = (u: number, a: number, b: number) => { const t = lin(u, a, b); return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2; };
const wave = (u: number, k = 1) => sin(u * 2 * PI * k);
/** peça apoiada em y */
const cube = (x: number, y: number, z: number, col: V3 = O, s: number | V3 = 1, q = ID, o: Partial<Item> = {}): Item => { const k: V3 = typeof s === 'number' ? [s, s, s] : s; return { mesh: 'cube', c: [x, y + k[1] / 2, z], s: k, q, col, gloss: 0.6, ...o }; };
const slab = (x: number, z: number, w: number, d: number): Item => cube(x, 0, z, I, [w, 0.26, d], ID, { gloss: 0.7 });
const gate = (x: number, z: number, k = 1, emit = 0, y = 0): Item => ({ mesh: 'arch', c: [x, y, z], s: [k, k, k], q: turn(PI / 2), col: C, gloss: 0.75, emit });
const near = (d: number) => exp(-d * d * 1.8);

interface Cast { items: Item[]; puffs?: Puff[]; yaw?: number }
export interface Loop { w: number; h: number; /** segundos por volta */ T: number; /** o instante da imagem parada */ still: number; to: V3; yaw: number; pitch: number; fit: [number, number]; r: number; cast(u: number): Cast }

/* três ferramentas viram uma: giros de fatia, como num cubo mágico */
const TURNS: { axis: 0 | 1 | 2; a: number; b: number }[] = [{ axis: 1, a: 0.16, b: 0.32 }, { axis: 0, a: 0.31, b: 0.47 }, { axis: 2, a: 0.46, b: 0.62 }];
const about = (axis: number, a: number): Quat => { const q: Quat = [0, 0, 0, cos(a / 2)]; q[axis] = sin(a / 2); return q; };
function magic(u: number): Cast {
  const open = go(u, 0.06, 0.18) * (1 - go(u, 0.62, 0.76)), g = 1 + 0.34 * open, items: Item[] = [], one = go(u, 0.22, 0.60);
  for (let i = 0; i < 27; i++) {
    let p: V3 = [(i % 3) - 1, (Math.floor(i / 3) % 3) - 1, Math.floor(i / 9) - 1], q = ID; const born = p[1];
    for (const t of TURNS) { const side = Math.round(p[t.axis]), k = go(u, t.a, t.b); if (!side || !k) continue; const r = about(t.axis, side * k * PI / 2); p = spin(r, p); q = qmul(r, q); if (k >= 1) p = p.map(Math.round) as V3; }
    const tone = (y: number): V3 => [I, O, C][Math.round(y) + 1], back = ramp(u, 0.85 + 0.035 * (p[1] + 1), 0.895 + 0.035 * (p[1] + 1));
    const mine = ramp(one, rnd(i) * 0.84, rnd(i) * 0.84 + 0.16), col = back > 0 ? mix3(O, tone(p[1]), back) : mix3(tone(born), O, mine);
    items.push({ mesh: 'cube', c: [p[0] * g, 1.5 + p[1] * g + 1.0 * open, p[2] * g], s: [1, 1, 1], q, col, gloss: 0.6 });
  }
  return { items, yaw: 0.62 + 0.10 * wave(u) };
}

/* o sistema antigo sai do prédio pelo teto e vai morar na nuvem */
const HOME: V3 = [-2.75, 0, 0], NEST: V3 = [2.45, 2.35, 0.1], ROOF = 3.75;
function move(u: number): Cast {
  const items: Item[] = [], puffs: Puff[] = [], lid = go(u, 0.06, 0.14) * (1 - go(u, 0.34, 0.42));
  items.push(cube(HOME[0], 0, 0, WALL, [2.7, ROOF, 2.4], ID, { gloss: 0.3 }), cube(HOME[0], ROOF - 0.01, 0, [0.02, 0.024, 0.034], [2.05, 0.05, 1.9], ID, { gloss: 0.1 }));
  for (const s of [-1, 1]) items.push(cube(HOME[0] + s * (0.55 + 0.98 * lid), ROOF + 0.05, 0, mix3(WALL, [0.6, 0.65, 0.72], 0.6), [1.08, 0.11, 1.98], ID, { gloss: 0.4 }));
  for (let y = 0; y < 4; y++) { // janelas; algumas acesas
    for (let x = 0; x < 3; x++) { if (y || x !== 1) { const on = rnd(y * 3 + x + 2) > 0.62; items.push(cube(HOME[0] + (x - 1) * 0.78, 0.36 + y * 0.84, 1.2, on ? O : [0.05, 0.08, 0.14], [0.50, 0.52, 0.07], ID, { gloss: 0.95, emit: on ? 0.14 : 0 })); } }
    for (let z = 0; z < 2; z++) items.push(cube(HOME[0] + 1.35, 0.36 + y * 0.84, (z - 0.5) * 1.0, [0.05, 0.08, 0.14], [0.07, 0.52, 0.56], ID, { gloss: 0.95 }));
  }
  items.push(cube(HOME[0], 0, 1.2, I, [0.62, 0.92, 0.1], ID, { gloss: 0.6 }));
  // a nuvem chega, espera, recebe o bloco e segue viagem
  const come = go(u, 0.0, 0.18), leave = go(u, 0.74, 0.98), land = ramp(u, 0.53, 0.60), bob = 0.10 * sin(u * 2 * PI * 3) - 0.32 * land * exp(-max(0, u - 0.58) * 26) * cos(max(0, u - 0.58) * 60), seen = ramp(come, 0.15, 0.8) * (1 - ramp(leave, 0.15, 0.8));
  const at: V3 = [NEST[0] + 4.6 * (1 - come) + 4.6 * leave, NEST[1] - 0.5 * (1 - come) + 1.3 * leave + bob, NEST[2]];
  for (const [x, y, z, s, t, f] of [[-0.75, 0.10, -1.2, 1.9, 1, 1], [0.95, 0.18, -1.3, 2.0, 0, -1], [0.05, 0.05, 0.9, 2.15, 0, 1], [-1.0, -0.25, 1.2, 1.55, 2, 1], [1.15, -0.2, 1.25, 1.6, 1, -1]]) puffs.push({ c: add(at, [x, y, z]), s, tile: t, a: seen, flip: f });
  // o bloco: sobe pelo teto, faz o arco e pousa inteiro
  const rise = go(u, 0.10, 0.30), fly = go(u, 0.28, 0.57), inside: V3 = [HOME[0], 1.7, 0], above: V3 = [HOME[0], ROOF + 1.35, 0], nest = add(at, [0, 0.72, 0.05]);
  const c = mix3(mix3(inside, above, rise), nest, fly); c[1] += 0.5 * sin(fly * PI); const q = turn(0.5 * fly + 0.16 * sin(fly * PI), 0, -0.22 * sin(fly * PI)), g = 0.56 * (1 + 0.16 * sin(fly * PI));
  if (u < 0.985) for (let i = 0; i < 27; i++) { const k = 0.7 + 0.8 * rnd(i + 60), p: V3 = [((i % 3) - 1) * g, ((Math.floor(i / 3) % 3) - 1) * g, (Math.floor(i / 9) - 1) * g]; items.push({ mesh: 'cube', c: add(c, spin(q, p)), s: [0.56, 0.56, 0.56], q, col: [S[0] * k, S[1] * k, S[2] * k], gloss: 0.6, fade: fly > 0 ? 1 - seen : 0 }); }
  return { items, puffs };
}

/* artigos: a página do meio se escreve, e a fila anda uma casa */
const LINES: [number, number, V3][] = [[1.25, 0.30, O], [1.80, 0.13, I], [1.62, 0.13, I], [1.80, 0.13, I], [1.10, 0.13, I]], LEFT = -0.92;
const write = (a: number, b: number, yaw: number) => (u: number): Cast => {
  const items: Item[] = [], step = go(u, 0.74, 0.97), n = LINES.length, at = (j: number) => 2.56 - j * 0.46 - (j ? 0.10 : 0);
  for (let i = a; i <= b; i++) {
    const x = (i - step) * 3.15, lift = i === 0 ? 0.10 * ramp(u, 0, 0.08) * (1 - ramp(u, 0.66, 0.74)) : 0; items.push(cube(x, lift, 0, [0.58, 0.64, 0.71], [2.45, 3.15, 0.16], ID, { gloss: 0.35 }));
    LINES.forEach(([w, h, col], j) => { const k = i < 0 ? 1 : i > 0 ? 0 : ramp(u, 0.05 + j * 0.125, 0.05 + j * 0.125 + 0.105); if (k > 0.01) items.push(cube(x + LEFT + (w * k) / 2, at(j) + lift, 0.11, col, [w * k, h, 0.12], ID, { gloss: 0.5 })); });
  }
  // a peça que escreve: corre a linha, volta e desce para a próxima
  const j = min(n - 1, max(0, Math.floor((u - 0.05) / 0.125))), from = 0.05 + j * 0.125, k = ramp(u, from, from + 0.105), next = j < n - 1 ? ramp(u, from + 0.095, from + 0.135) : 0, w = LINES[j][0];
  const back = ramp(u, 0.70, 0.80), home = ramp(u, 0.86, 0.99), tip: V3 = [LEFT + mix(w * k + 0.16, 0.1, next), mix(at(j), at(min(n - 1, j + 1)), next), 0.42 + 0.30 * sin(next * PI)], c = mix3(mix3(tip, [0.3, 3.1, 1.3], back), [LEFT + 0.1, at(0), 0.42], home);
  items.push(cube(c[0], c[1], c[2], O, 0.36, turn(0.5 * PI * back + 0.5 * PI * home, 0, 0), { emit: 0.10, gloss: 0.7 }));
  return { items, yaw: yaw + 0.05 * wave(u) };
};

/* contato: o bloco que estava parado ganha cor e sai rolando; chega o próximo */
function roll(u: number): Cast {
  const s = 1.5, lit = go(u, 0.14, 0.30), n = 5, g = lin(u, 0.34, 0.88) * n, i = min(n - 1, Math.floor(g)), t = go(g - i, 0, 1), a = (t * PI) / 2, items: Item[] = [cube(0, 0, 0, I, [17, 0.22, 2.3], ID, { gloss: 0.7 })];
  // gira sobre a quina da frente, como um cubo de verdade
  const x0 = -2.4 + i * s, px = x0 + s / 2, r = s / Math.SQRT2, c: V3 = [px + r * cos((3 * PI) / 4 - a), 0.22 + r * sin((3 * PI) / 4 - a), 0];
  if (u < 0.88) items.push({ mesh: 'cube', c, s: [s, s, s], q: turn(0, 0, -a), col: mix3(S, O, lit), gloss: 0.6, emit: 0.16 * near((u - 0.22) * 14) });
  const drop = lin(u, 0.86, 0.97); if (drop > 0) { const h = 4.6 * (1 - drop * drop), b = drop >= 1 ? 0.10 * sin(lin(u, 0.97, 1) * PI) : 0; items.push(cube(-2.4, 0.22 + h + b, 0, S, s * ramp(u, 0.86, 0.90))); }
  return { items, yaw: -0.40 + 0.05 * wave(u) };
}

export const LOOPS: Record<string, Loop> = {
  // a luz passa e mede cada peça
  'etapa-1': { w: 720, h: 540, T: 9, still: 0.2, to: [0, 1.75, 0], yaw: -0.55, pitch: 0.24, fit: [6.6, 5.4], r: 6, cast(u) {
    const g = 1.14 + 0.10 * wave(u - 0.1), a = mix(-2.6, 2.8, go(u, 0.04, 0.44)), b = mix(-2.6, 2.8, go(u, 0.54, 0.94)), items: Item[] = [];
    for (let x = -1; x <= 1; x++) for (let y = 0; y < 3; y++) for (let z = 0; z < 2; z++) { const on = ramp(a, x - 0.4, x + 0.8) * (1 - ramp(b, x - 0.4, x + 0.8)), e = near(a - x - 0.2) + near(b - x - 0.2); items.push(cube(x * g, y * g + 0.12 * (g - 1.04), (z - 0.5) * g, mix3(S, O, on), 1, ID, { emit: 0.20 * min(1, e) })); }
    return { items, yaw: -0.55 + 0.12 * wave(u) };
  } },
  // as peças trocam de lugar até achar o arranjo
  'etapa-2': { w: 720, h: 540, T: 8, still: 0.02, to: [0, 1.3, 0], yaw: -0.5, pitch: 0.28, fit: [6.6, 5.2], r: 6, cast(u) {
    const A: V3 = [-1.8, 0, -1.0], B: V3 = [-0.85, 0.26, 0.9], k = u < 0.5 ? go(u, 0.08, 0.40) : go(u, 0.58, 0.90), hop = (p: V3, q: V3, h: number, r0: number, r1: number) => { const c = mix3(p, q, k); return cube(c[0], c[1] + h * sin(k * PI), c[2], O, 0.92, turn(mix(r0, r1, k), 0.5 * sin(k * PI))); };
    return { items: [gate(1.55, -0.4 + 0.5 * wave(u, 2) * 0.35, 0.82), slab(-0.5, 0.9, 3.0, 1.5), hop(A, B, 1.9, 0, 0.5 + PI / 2), hop(B, A, 0.7, 0.5, PI / 2)], yaw: -0.5 + 0.06 * wave(u) };
  } },
  // um projeto só faz o caminho inteiro
  'etapa-3': { w: 720, h: 540, T: 7, still: 0.27, to: [0, 1.6, 0], yaw: -0.62, pitch: 0.24, fit: [7.6, 5.4], r: 6, cast(u) {
    const x = mix(mix(-2.7, 0.6, go(u, 0.05, 0.46)), 2.7, go(u, 0.56, 0.94)), s = min(ramp(u, 0, 0.08), 1 - ramp(u, 0.92, 1));
    return { items: [slab(0, 0, 6.4, 1.9), gate(0.6, 0, 1, 0.34 * near(x - 0.6)), cube(x, 0.26, 0, O, max(0.001, s))] };
  } },
  // e o time inteiro entra no ritmo
  'etapa-4': { w: 720, h: 540, T: 3, still: 0.1, to: [0, 1.5, 0], yaw: -0.62, pitch: 0.24, fit: [7.8, 5.1], r: 7, cast(u) {
    const items: Item[] = [slab(0, 0, 9.4, 1.9)]; let e = 0;
    for (let i = 0; i < 7; i++) { const x = -5.2 + (i + u) * 1.5, s = min(ramp(x, -4.9, -4.1), 1 - ramp(x, 4.0, 4.7)); if (s > 0) items.push(cube(x, 0.26, 0, O, max(0.001, s))); e = max(e, near(x - 0.6)); }
    items.push(gate(0.6, 0, 1, 0.26 * e)); return { items };
  } },
  'caso-1': { w: 900, h: 640, T: 13, still: 0.2, to: [0, 2.35, 0], yaw: 0.62, pitch: 0.26, fit: [8.6, 7.1], r: 8.6, cast: magic },
  // a procura sobe, o portal cresce; a procura cai, ele encolhe
  'caso-2': { w: 900, h: 640, T: 10, still: 0.5, to: [0, 2.5, 0], yaw: -0.46, pitch: 0.17, fit: [9.6, 7.0], r: 9, cast(u) {
    const items: Item[] = []; [1, 1, 2, 4, 5, 3, 1, 1].forEach((n, x) => { for (let y = 0; y < n; y++) { const a = y ? go(u, 0.04 + 0.055 * y + 0.016 * abs(x - 4), 0.17 + 0.055 * y + 0.016 * abs(x - 4)) : 1, b = y ? go(u, 0.60 + 0.055 * (4 - y), 0.73 + 0.055 * (4 - y)) : 0, s = a * (1 - b); if (s > 0.06) items.push(cube((x - 3.5) * 1.04, y * 1.02 + 1.7 * (1 - a) + 1.1 * b, 0, O, s, turn(0.8 * (1 - s)))); } });
    return { items, yaw: -0.46 + 0.06 * wave(u) };
  } },
  'caso-3': { w: 900, h: 640, T: 13, still: 0.42, to: [0.15, 2.95, 0], yaw: 0.36, pitch: 0.13, fit: [10.9, 7.3], r: 8.4, cast: move },
  artigos: { w: 900, h: 560, T: 11, still: 0.5, to: [0, 1.72, 0], yaw: -0.42, pitch: 0.16, fit: [8.2, 5.1], r: 7, cast: write(-2, 3, -0.42) },
  'artigos-largo': { w: 1500, h: 380, T: 11, still: 0.5, to: [0, 1.66, 0], yaw: -0.22, pitch: 0.12, fit: [17, 4.5], r: 11.5, cast: write(-4, 5, -0.22) },
  contato: { w: 900, h: 560, T: 9, still: 0.5, to: [0, 1.35, 0], yaw: -0.40, pitch: 0.22, fit: [8.8, 4.9], r: 7, cast: roll },
};

/** o quadro pronto para a cena desenhar */
export function frame(L: Loop, u: number, dpr: number): Frame {
  const k = L.cast(u), yaw = k.yaw ?? L.yaw, focal = max(L.h * 2.1, L.w * 1.1), d = focal * max(L.fit[0] / L.w, L.fit[1] / L.h), c = cos(L.pitch);
  return { w: L.w, h: L.h, dpr, grain: 0, t: 0, to: L.to, eye: [L.to[0] + sin(yaw) * c * d, L.to[1] + sin(L.pitch) * d, L.to[2] + cos(yaw) * c * d], focal, cx: L.w / 2, cy: L.h / 2, mood: PAPER, glowAt: [0, 0, 1], sun: { c: [0, 1.8, 0], r: L.r }, items: k.items, puffs: k.puffs ?? [], floor: true, veil: 0, veilCol: P, spin: 0 };
}

/** a faixa larga do computador vira um quadro comum no celular */
const pick = (name: string) => (innerWidth > 860 && LOOPS[`${name}-largo`]) || LOOPS[name];

/** põe os laços na página: uma cena só, pequena, que desenha apenas o que está na tela */
export function startLoops(create: (c: HTMLCanvasElement, low: boolean, force: boolean, shadow?: number) => import('./scene').Scene | null, low: boolean, force: boolean) {
  const spots = [...document.querySelectorAll<HTMLElement>('[data-loop]')].map((el) => ({ el, L: pick(el.dataset.loop!), on: false, ready: false, out: document.createElement('canvas'), t: 0 }));
  const gl = document.createElement('canvas'); let scene: import('./scene').Scene | null = null, raf = 0, last = 0, gap = 14, slow = 0, clouds = false;
  const wake = () => { if (!raf && !document.hidden && spots.some((s) => s.on)) { last = 0; raf = requestAnimationFrame(tick); } };
  const boot = () => { if (scene) return; scene = create(gl, low, force, 1024); if (!scene) { see.disconnect(); return; } scene.onLost(() => { see.disconnect(); spots.forEach((s) => { s.on = false; s.el.classList.remove('is-drawn'); }); }); fetch(`${import.meta.env.BASE_URL}img/nuvens.webp`).then((r) => r.blob()).then((b) => createImageBitmap(b, { premultiplyAlpha: 'premultiply' })).then((b) => { const put = () => { if (scene!.ready) { scene!.setPuffs(b); clouds = true; } else setTimeout(put, 60); }; put(); }).catch(() => { /* fica a imagem parada */ }); };
  const see = new IntersectionObserver((list) => { for (const e of list) { const s = spots.find((x) => x.el === e.target)!; s.on = e.isIntersecting; } if (spots.some((s) => s.on)) boot(); wake(); }, { rootMargin: '12% 0px' });
  for (const s of spots) { s.out.setAttribute('aria-hidden', 'true'); s.el.append(s.out); see.observe(s.el); }
  document.addEventListener('visibilitychange', wake); addEventListener('resize', () => spots.forEach((s) => { s.L = pick(s.el.dataset.loop!); }));
  function tick(now: number) {
    raf = 0; if (document.hidden || !spots.some((s) => s.on)) return; raf = requestAnimationFrame(tick);
    if (!scene?.ready || !clouds || (last && now - last < gap)) return;
    const ms = last ? now - last : 16, dt = min(0.05, ms / 1000); last = now; if (ms > gap + 22) { if (++slow > 12) { gap = 30; slow = 0; } } else slow = max(0, slow - 0.3);
    const live = spots.filter((s) => s.on), cut = min(devicePixelRatio || 1, 2), size = (s: typeof spots[0]) => { const w = min(s.L.w > 1000 ? 1900 : 1100, Math.round(s.el.clientWidth * cut)); return [w, Math.round((w * s.L.h) / s.L.w)]; };
    const W = max(...live.map((s) => size(s)[0])), H = max(...live.map((s) => size(s)[1])); if (gl.width < W || gl.height < H) scene.resize(max(W, gl.width), max(H, gl.height), 1);
    for (const s of live) {
      const [w, h] = size(s); if (!w) continue; s.t = (s.t + dt / s.L.T) % 1; scene.draw(frame(s.L, (s.t + s.L.still) % 1, w / s.L.w), [w, h]);
      if (s.out.width !== w || s.out.height !== h) { s.out.width = w; s.out.height = h; }
      s.out.getContext('2d')!.drawImage(gl, 0, gl.height - h, w, h, 0, 0, w, h); if (!s.ready) { s.ready = true; s.el.classList.add('is-drawn'); }
    }
  }
}
