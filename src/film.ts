/* =========================================================================
   CloudMotion: os quadradinhos do logo contam a história.

     0  abertura   o símbolo em 3D, de dia
     1  o bloco    as peças travam umas nas outras e viram um bloco pesado
     2  as peças   o bloco se abre; a luz passa e cada peça volta a ter cor
     3  a esteira  em fila, elas cruzam cinco portões: do código à produção
        (mergulho) a câmera segue pela esteira e atravessa as nuvens
     4  a nuvem    cada serviço põe um pedaço da nuvem no lugar
     5  o prêmio   as mesmas peças escrevem 2020
     final         elas voltam para o logo
   ========================================================================= */
import { play, project, type Disc, type Film, type Stage } from './stage';
import type { Frame, Item, Mood, Puff, Quat, V3 } from './scene';
import { ARCH, LANE, SQUARES, lane, laneYaw } from './shapes';
import { PI, abs, add, clamp, cos, exp, lin, max, min, mix, mix3, qmix, qmul, ramp, rnd, sin, spin, turn } from './math';

const N = 48, GATES = 5, ORANGE: V3 = [0.905, 0.235, 0.036], CYAN: V3 = [0.012, 0.335, 0.66], INDIGO: V3 = [0.040, 0.052, 0.285], STONE: V3 = [0.050, 0.056, 0.076];
const rgb = (s: string): V3 => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16) / 255) as V3;

/* ------------------------------------------------------------- as luzes */
const DAY: Mood = { top: rgb('#dbe4e9'), mid: rgb('#f4f6f6'), low: rgb('#e4e9ec'), hor: 0.62, glow: [0.03, 0.03, 0.03], day: 1, key: [-0.42, 0.80, 0.46], keyCol: [1.02, 0.99, 0.93], up: [0.50, 0.53, 0.57], down: [0.30, 0.31, 0.33], shade: 0.30, mirror: 0.20, pool: [0, 0, 0], haze: [34, 70], puffLit: [1, 1, 1], puffDark: rgb('#b9cbd6') };
const NIGHT: Mood = { top: rgb('#090b12'), mid: rgb('#10131e'), low: rgb('#0c0e17'), hor: 0.5, glow: [0.035, 0.045, 0.075], day: 0, key: [-0.46, 0.80, 0.40], keyCol: [1.30, 1.24, 1.14], up: [0.100, 0.115, 0.160], down: [0.030, 0.034, 0.050], shade: 0.62, mirror: 0.34, pool: [0.050, 0.056, 0.078], haze: [26, 62], puffLit: rgb('#3a4560'), puffDark: rgb('#141a28') };
const SKY: Mood = { top: rgb('#7cc3e6'), mid: rgb('#d3ebf6'), low: rgb('#f6fafb'), hor: 0.66, glow: [0.10, 0.08, 0.05], day: 1, key: [-0.66, 0.66, 0.36], keyCol: [1.42, 1.28, 1.10], up: [0.40, 0.47, 0.54], down: [0.34, 0.38, 0.44], shade: 0, mirror: 0, pool: [0, 0, 0], haze: [40, 110], puffLit: [1, 1, 1], puffDark: rgb('#a9c8dc') };
const blend = (a: Mood, b: Mood, t: number): Mood => { if (t <= 0) return a; if (t >= 1) return b; const o = {} as Record<string, unknown>; for (const k of Object.keys(a) as (keyof Mood)[]) { const p = a[k], q = b[k]; o[k] = typeof p === 'number' ? mix(p, q as number, t) : p.map((v, i) => mix(v, (q as number[])[i], t)); } return o as unknown as Mood; };

/* ------------------------------------------------------ onde cada peça fica */
interface Pose { c: V3; s: V3; q: Quat; col: V3; emit?: number; gloss?: number; fade?: number }
const ID: Quat = [0, 0, 0, 1], ONE: V3 = [1, 1, 1];
/** no símbolo: um quadradinho para cada uma das oito primeiras; o resto espera fora da cena */
const DEEP = [0.5, -0.35, 0.95, 0.15, -0.4, 0.55, 0.2, -0.25];
function inLogo(i: number, t: number, loose: number): Pose {
  if (i >= SQUARES.length) { const a = rnd(i) * 6.283, r = 17 + rnd(i + 50) * 9; return { c: [cos(a) * r, 5 + rnd(i + 90) * 9, 6 + sin(a) * r * 0.5], s: ONE, q: turn(a, a * 2), col: ORANGE, fade: 1 }; }
  const [x, y, w, h] = SQUARES[i], k = loose * (0.5 + 0.5 * sin(t * 0.42 + i * 1.9)), up = (x + y * 0.6 - 1.5) * 0.09;
  return { c: [x + k * up, y + k * up * 0.9 + 0.03 * loose * sin(t * 0.9 + i * 2.3), DEEP[i] * (0.35 + 0.65 * loose) + 0.16 * k], s: [w, h, 0.5 * (w + h) * 0.92], q: turn(0.05 * loose * sin(t * 0.5 + i), 0.05 * loose * cos(t * 0.43 + i * 2)), col: ORANGE };
}
/** o bloco: 4 × 4 × 3; gap = quanto ele se abriu */
const cell = (i: number): V3 => [(i % 4) - 1.5, Math.floor(i / 4) % 4, Math.floor(i / 16) - 1];
function inBlock(i: number, gap: number, yaw: number, lift: number): Pose { const [x, y, z] = cell(i), g = 1 + gap, q = turn(yaw); return { c: add(spin(q, [x * g, 0, z * g]), [0, 0.5 + y * g + lift, 0]), s: ONE, q, col: STONE }; }
/** em fila, sobre a esteira */
const STEP = 1.95, LAP = STEP * N, gateAt = (g: number) => 0.5 + g * 6.2;
const wrap = (s: number) => { const a = LANE.a + 1; return ((((s - a) % LAP) + LAP) % LAP) + a; };
function inLane(i: number, flow: number): Pose & { at: number } { const s = wrap(16 - i * STEP + flow), p = lane(s); return { at: s, c: [p[0], 0.28 + 0.5, p[2]], s: ONE, q: turn(laneYaw(s)), col: ORANGE, fade: max(ramp(s, 30, 42), 1 - ramp(s, LANE.a + 1, LANE.a + 6)) }; }
/** a nuvem de peças, em pixels: a silhueta e um relevo na frente */
const CLOUD: V3[] = (() => { const o: V3[] = []; const put = (rows: string[], z: number) => rows.forEach((r, k) => [...r].forEach((c, x) => { if (c === '1') o.push([x - 4.5, rows.length - 1 - k, z]); })); put(['0011100000', '0111110110', '0111111111', '1111111111', '0111111110'], 0); put(['0011110000', '0011111000', '0001100000'], 1); return o.sort((p, q) => p[0] - q[0] || p[1] - q[1] || p[2] - q[2]); })();
/** 2020, em 46 peças; as duas que sobram viram a base */
const DIGITS: V3[] = (() => { const o: V3[] = []; const F: Record<string, string[]> = { 2: ['111', '001', '111', '100', '111'], 0: ['111', '101', '101', '101', '111'] }; [...'2020'].forEach((d, k) => F[d].forEach((r, y) => [...r].forEach((b, x) => { if (b === '1') o.push([k * 4 + x - 7, 4 - y, 0]); }))); return o.sort((p, q) => p[0] - q[0] || p[1] - q[1]); })();
/** nenhuma pedra é igual à outra */
const stone = (i: number): V3 => { const k = 0.62 + 0.95 * rnd(i + 140); return [STONE[0] * k, STONE[1] * k, STONE[2] * k]; };
const SERVICE = (i: number) => Math.floor((i / N) * 5);

/** de uma pose a outra, num arco */
function go(a: Pose, b: Pose, t: number, arc: number, roll = 0): Pose {
  if (t <= 0) return a; if (t >= 1) return b;
  const c = mix3(a.c, b.c, t); c[1] += sin(t * PI) * arc;
  return { c, s: mix3(a.s, b.s, t), q: qmul(qmix(a.q, b.q, t), turn(0, roll * sin(t * PI) * 0.8, roll * t * (1 - t) * 4)), col: mix3(a.col, b.col, t), emit: mix(a.emit ?? 0, b.emit ?? 0, t), gloss: mix(a.gloss ?? 0.6, b.gloss ?? 0.6, t), fade: mix(a.fade ?? 0, b.fade ?? 0, t) };
}
const ease = (x: number, a: number, b: number) => { const t = lin(x, a, b); return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2; };

/* ------------------------------------------------------------ as câmeras */
interface Shot { to: V3; yaw: number; pitch: number; /** o que precisa caber: largura e altura */ fit: [number, number] }
interface Room { cx: number; cy: number; w: number; h: number }
let mark: Disc = { x: 0, y: 0, r: 1 }, gates: HTMLElement[] = [], items: HTMLElement[] = [], hot = -1; const heat = [0, 0, 0, 0, 0];
/** o espaço livre ao lado (ou abaixo) do texto do capítulo i */
const room = (S: Stage, i: number): Room => { if (S.wide) { const flat = S.h < 520; return { cx: 0.715 * S.w, cy: (flat ? (i === 3 ? 0.66 : 0.56) : 0.52) * S.h, w: 0.50 * S.w, h: (flat ? 0.64 : 0.76) * S.h }; } const top = min(S.foot(i) + (i === 3 ? 40 : 12), S.h * 0.74), free = S.h - top - 14; return { cx: S.w / 2, cy: top + free / 2, w: S.w * (i ? 0.94 : 0.9), h: free }; };
const shoot = (focal: number, k: Shot, r: Room): { eye: V3; to: V3 } => { const d = focal * max(k.fit[0] / r.w, k.fit[1] / r.h), c = cos(k.pitch); return { to: k.to, eye: [k.to[0] + sin(k.yaw) * c * d, k.to[1] + sin(k.pitch) * d, k.to[2] + cos(k.yaw) * c * d] }; };

function rest(S: Stage): Disc { const r = room(S, 0); return { x: r.cx, y: r.cy, r: min(r.w / 2, (r.h / 2) * 1.486) }; }

const puff = (c: V3, s: number, tile: number, a = 1, flip = 1): Puff => ({ c, s, tile, a, flip });
/** o mar de nuvens, sempre o mesmo */
const SEA: Puff[] = Array.from({ length: 54 }, (_, i) => { const z = 5 - 62 * (i / 53) ** 1.2, far = -z / 60; return puff([(((i * 0.618) % 1) - 0.5 + 0.1 * (rnd(i * 3 + 1) - 0.5)) * (44 + 60 * far) - 3, -3.6 - 1.2 * rnd(i + 7) - 1.6 * far, z], 5.2 + 3.4 * rnd(i + 31) + 5 * far, i % 4, 1, rnd(i + 77) > 0.5 ? 1 : -1); });
const HIGH: Puff[] = [puff([-30, 13, -70], 14, 0, 0.55), puff([26, 18, -76], 17, 1, 0.5, -1), puff([6, 9, -82], 13, 0, 0.45, -1), puff([-9, 20, -90], 15, 1, 0.35)];

const film: Film = {
  rest, day: (x) => x < 0.93 || x > 4,

  async start(S) { const b = await (await fetch(`${import.meta.env.BASE_URL}img/nuvens.webp`)).blob(); S.scene.setPuffs(await createImageBitmap(b, { premultiplyAlpha: 'premultiply' }));
    for (const x of [3.97, 4.6]) S.scene.draw(film.compose({ ...S, x })); }, // ensaia as cenas pesadas antes de a cortina abrir
  measure(S) {
    const r = document.querySelector('[data-mark]')!.getBoundingClientRect(); mark = { x: r.left + r.width / 2, y: r.top + r.height / 2, r: r.width / 2 };
    gates = [...document.querySelectorAll<HTMLElement>('[data-portao]')]; items = [...document.querySelectorAll<HTMLElement>('[data-servico]')]; void S;
  },
  write(S, atEnd) {
    const e = atEnd ? ramp(S.q, 0.80, 0.92) : 0, E = document.querySelector<HTMLElement>('.end')!, st = document.documentElement.style;
    st.setProperty('--end', e.toFixed(3)); E.style.visibility = e > 0.01 ? 'visible' : 'hidden'; E.inert = e < 0.5;
    items.forEach((li, i) => li.style.setProperty('--on', (atEnd ? 0 : ramp(S.x, 4.16 + i * 0.085, 4.25 + i * 0.085)).toFixed(3)));
    if (atEnd || S.x < 2.9 || S.x > 4) gates.forEach((g) => { g.style.visibility = 'hidden'; });
  },

  compose(S) {
    const { w, h, wide, x, t } = S, focal = h * 1.55, look = S.mx * 0.34, nod = S.my * 0.16, above = x > 4.02, n = S.chapters.length;
    const f: Frame = { w, h, t, focal, eye: [0, 3, 12], to: [0, 2, 0], cx: w / 2, cy: h / 2, mood: DAY, glowAt: [w / 2, h / 2, h * 0.6], sun: { c: [0, 2.4, 0], r: 8 }, items: [], puffs: [], floor: !above, veil: 0, veilCol: [0.97, 0.985, 0.99], spin: S.mx * 0.5 + 0.10 * sin(t * 0.23) };

    /* ---------- os enquadramentos ---------- */
    const open = ease(x, 1.84, 2.34), shots: Shot[] = [
      { to: [0, 2.95, 0], yaw: -0.34 + look + 0.05 * sin(t * 0.21) + x * 0.22, pitch: 0.085 + nod, fit: [10.4, 7.0] },
      { to: [0, 2.0, 0], yaw: 0.80 + look - (x - 1) * 0.36, pitch: 0.17 + nod, fit: [7.0 - 0.8 * ramp(x, 1.2, 1.9), 6.6 - 0.8 * ramp(x, 1.2, 1.9)] },
      { to: [0, 3.0, 0], yaw: 0.30 + look - (x - 2) * 0.42, pitch: 0.24 + nod, fit: [9.4, 9.0] },
      { to: wide ? [-0.6, 1.0, -9.0] : [0.1, 1.9, -9.4], yaw: (wide ? -0.60 : -0.42) + look * 0.6, pitch: (wide ? 0.42 : 0.62) + nod, fit: wide ? [16.6, 11.8] : [12.5, 16.6] },
    ];
    const high: Shot[] = [
      { to: [0, 2.1, 0.3], yaw: -0.40 + look + 0.05 * sin(t * 0.2) + (x - 4) * 0.24, pitch: 0.07 + nod * 0.6, fit: [11.6, 7.6] },
      { to: [0, 2.3, 0], yaw: 0.20 + look - (x - 5) * 0.16, pitch: 0.05 + nod * 0.6, fit: [16.4, 8.4] },
    ];
    const put = (A: ReturnType<typeof shoot>, ra: Room, B?: ReturnType<typeof shoot>, rb?: Room, k = 0) => { f.eye = B ? mix3(A.eye, B.eye, k) : A.eye; f.to = B ? mix3(A.to, B.to, k) : A.to; f.cx = rb ? mix(ra.cx, rb.cx, k) : ra.cx; f.cy = rb ? mix(ra.cy, rb.cy, k) : ra.cy; };
    const dive = lin(x, 3.80, 4.02);
    if (!above) {
      const i = min(2, max(0, Math.floor(x - 0.78))), k = ease(x, i + 0.80, i + 1.28), ra = room(S, i), rb = room(S, i + 1);
      put(shoot(focal, shots[i], ra), ra, shoot(focal, shots[i + 1], rb), rb, x < 0.78 ? 0 : k);
      if (dive > 0) { // a câmera entra na esteira e atravessa os portões
        const k1 = ramp(dive, 0, 0.5), s = mix(-9, 34, ramp(dive, 0.05, 1.1) ** 1.5), p = lane(s), q = lane(s + 9), e: V3 = [p[0], 2.15, p[2]], to: V3 = [q[0], 1.9, q[2]];
        f.eye = mix3(f.eye, e, k1); f.to = mix3(f.to, to, k1); f.cx = mix(f.cx, w / 2, k1); f.cy = mix(f.cy, h / 2, k1);
      }
    } else {
      const k = ease(x, 4.84, 5.26), ra = room(S, 4), rb = room(S, 5), rise = 1 - ease(x, 4.02, 4.28);
      const A = shoot(focal, high[0], ra), B = shoot(focal, high[1], rb); put(A, ra, B, rb, k); f.eye[1] -= rise * 5; f.to[1] -= rise * 3.4; f.cx = mix(f.cx, w / 2, 0); f.eye[2] += rise * 3;
    }

    /* ---------- a luz ---------- */
    const dusk = ease(x, 0.74, 1.14); f.mood = above ? SKY : blend(DAY, NIGHT, dusk); f.glowAt = [f.cx, f.cy - h * 0.06, max(w, h) * (above ? 0.42 : 0.34)];
    if (!above && x > 2.8) f.mood = { ...f.mood, haze: [mix(26, 34, ramp(x, 2.8, 3)), mix(62, 66, ramp(x, 2.8, 3))] };

    /* ---------- as peças ---------- */
    const flow = (x - 3) * 24 + t * 1.25, scan = mix(-5.4, 5.4, ease(x, 2.26, 2.70)), yaw = 0, push: V3[] = []; void push;
    for (let i = 0; i < N; i++) {
      let p: Pose;
      if (!above) {
        const r1 = rnd(i + 3), lo = cell(i)[1]; // de baixo para cima, como quem empilha
        const a1 = ease(x, 0.62 + lo * 0.085 + r1 * 0.10, 0.98 + lo * 0.10 + r1 * 0.10), a3 = ease(x, 2.80 + rnd(i + 9) * 0.12, 3.12 + rnd(i + 9) * 0.10);
        const block = inBlock(i, 0.62 * open, yaw, 0.35 * open); block.gloss = mix(0.55, 0.7, open);
        // a luz passa: o que era pedra volta a ter cor
        const lit = ramp(scan, block.c[0] - 0.3, block.c[0] + 1.1), edge = open * exp(-((scan - block.c[0] - 0.1) ** 2) * 2.2) * (1 - ramp(x, 2.68, 2.74));
        block.col = mix3(stone(i), ORANGE, lit); block.emit = edge * 0.28; block.c = [block.c[0], block.c[1] + 0.05 * open * sin(t * 1.1 + i * 1.7), block.c[2]];
        if (x < 1.9) { p = go(inLogo(i, t, 1 - ramp(x, 0.55, 0.8)), block, a1, 2.6 + r1 * 2, (r1 - 0.5) * 3); p.col = mix3(ORANGE, stone(i), ramp(a1, 0.86, 1)); p.fade = i < SQUARES.length ? 0 : 1 - ramp(a1, 0.05, 0.3); }
        else { const L = inLane(i, flow); p = go(block, L, a3, 1.6, (r1 - 0.5) * 2); if (a3 >= 1) { let g = 0; for (let j = 0; j < GATES; j++) g = max(g, exp(-((L.at - gateAt(j)) ** 2) * 0.9)); p.emit = 0.16 * g; } }
      } else {
        const sv = SERVICE(i), [cx, cy, cz] = CLOUD[i], at = 4.10 + sv * 0.085 + rnd(i + 5) * 0.04, a = ease(x, at, at + 0.17), k = heat[sv], r = rnd(i + 21);
        const bob = 0.07 * sin(t * 0.7 + cx * 0.5), home: Pose = { c: [cx * 1.02, cy * 1.02 + bob + 0.16 * k, cz * 1.02 + 0.5 * k], s: ONE, q: ID, col: ORANGE, gloss: 0.6, emit: 0.10 * k };
        const from: Pose = { c: [cx * 1.5 + (r - 0.5) * 5, -9 - r * 4, cz * 2 - 2], s: ONE, q: turn(r * 4, r * 3), col: ORANGE, gloss: 0.6 };
        const d = DIGITS[i], b = ease(x, 4.86 + r * 0.12, 5.18 + r * 0.12), end: Pose = d ? { c: [d[0] * 1.02, d[1] * 1.02 + 0.2 + 0.05 * sin(t * 0.7 + d[0] * 0.4), 0], s: ONE, q: ID, col: ORANGE, gloss: 0.6 } : { c: [(i - 46.5) * 34, 1, -18], s: ONE, q: turn(2, 1), col: ORANGE, fade: 1 };
        p = go(go(from, home, a, 1.2, (r - 0.5) * 3), end, b, 1.2 + r * 1.6, (r - 0.5) * 3);
      }
      f.items.push({ mesh: 'cube', ...p });
    }

    /* ---------- o símbolo, que recua para o escuro ---------- */
    const back = ease(x, 0.66, 1.12);
    if (back < 1) { const off = -22 * back; f.items.push({ mesh: 'cloud', c: [0, 0, off], s: ONE, q: ID, col: CYAN, gloss: 0.7, fade: ramp(back, 0.25, 0.95) }, { mesh: 'ribbon', c: [0, 0, off], s: ONE, q: ID, col: INDIGO, gloss: 0.7, fade: ramp(back, 0.25, 0.95) }); }

    /* ---------- a esteira e os portões ---------- */
    if (!above && x > 2.74) {
      f.items.push({ mesh: 'belt', c: [0, 0, 0], s: ONE, q: ID, col: INDIGO, gloss: 0.75, cut: ease(x, 2.76, 3.16) });
      for (let g = 0; g < GATES; g++) {
        const up = ease(x, 2.90 + g * 0.045, 3.12 + g * 0.045), s = gateAt(g), p = lane(s), q = laneYaw(s); if (up <= 0) continue;
        let near = 0; for (let i = 0; i < N; i++) near = max(near, exp(-((wrap(16 - i * STEP + flow) - s) ** 2) * 2.4));
        f.items.push({ mesh: 'arch', c: [p[0], -4.2 * (1 - up), p[2]], s: ONE, q: turn(q), col: CYAN, gloss: 0.75, emit: 0.30 * near * up });
        const el = gates[g]; if (!el) continue;
        const [X, Y] = project(f, [p[0], ARCH.h + 0.5, p[2]]), o = up * (1 - ramp(x, 3.76, 3.82)) * ramp(x, 2.98 + g * 0.045, 3.12 + g * 0.045);
        el.style.visibility = o > 0.01 ? 'visible' : 'hidden'; el.style.opacity = o.toFixed(3); el.style.transform = `translate(${X.toFixed(1)}px, ${(Y - 8).toFixed(1)}px) translate(-50%, -100%)`;
      }
      const mid = dive > 0.02 ? -clamp(-f.eye[2] + 6, 8, 30) : -8; f.sun = { c: [0, 1.5, mid], r: mix(9, 19, ramp(x, 2.8, 3.05)) };
    }

    /* ---------- a passagem pelas nuvens ---------- */
    if (dive > 0.2 && !above) for (let i = 0; i < 12; i++) { const s = 27 + i * 1.5, p = lane(s); f.puffs.push(puff([p[0] + (rnd(i) - 0.5) * 9, 2 + (rnd(i + 8) - 0.5) * 5, p[2]], 4.5 + rnd(i + 4) * 2.5, i % 4, ramp(dive, 0.2, 0.6), i % 2 ? 1 : -1)); }
    f.veil = above ? 1 - ramp(x, 4.025, 4.15) : ramp(x, 3.955, 4.015);
    if (!above && dive > 0.4) { const k = ramp(dive, 0.4, 1); f.mood = { ...f.mood, puffLit: mix3(NIGHT.puffLit, [1, 1, 1], k), puffDark: mix3(NIGHT.puffDark, SKY.puffDark, k) }; }
    if (above) {
      const drift = t * 0.10; f.sun = { c: [0, 1.6, 0], r: 8.6 };
      SEA.forEach((p, i) => { if (wide || i % 2 === 0) f.puffs.push({ ...p, c: [p.c[0] + drift * (0.4 + p.s * 0.06) - (x - 4) * 1.4, p.c[1] + 0.12 * sin(t * 0.25 + p.c[0]), p.c[2]], s: p.s * (wide ? 1 : 1.18) }); });
      for (const p of HIGH) f.puffs.push({ ...p, c: [p.c[0] + drift * 0.6, p.c[1], p.c[2]] });
      for (let s = 0; s < 5; s++) heat[s] += ((hot === s ? 1 : 0) - heat[s]) * 0.14;
      // o fim: o céu clareia até virar a página
      const out = ramp(x, n + 0.10, n + 0.80); if (out > 0) { f.veil = out; f.veilCol = rgb('#f5f7f7'); }
    }
    return f;
  },

  last(S) {
    const { w, h, q, t } = S, focal = h * 1.55, look = S.mx * 0.30, nod = S.my * 0.14, draw = ease(q, 0.30, 0.62);
    const k: Shot = { to: [0, 2.95, 0], yaw: look + (1 - ease(q, 0.25, 0.85)) * -0.7, pitch: 0.05 + nod + 0.12 * (1 - ease(q, 0.3, 0.85)), fit: [9.7, 5.9] }, r: Room = { cx: mark.x, cy: mark.y, w: mark.r * 2, h: mark.r * 2 * 0.62 };
    const f: Frame = { w, h, t, focal, ...shoot(focal, k, r), cx: r.cx, cy: r.cy, mood: { ...NIGHT, haze: [60, 120], key: [-0.40, 0.62, 0.70], keyCol: [1.55, 1.48, 1.38], mirror: 0.13 }, glowAt: [r.cx, r.cy, max(w, h) * 0.34], sun: { c: [0, 2.6, 0], r: 7.4 }, items: [], puffs: [], floor: true, veil: 0, veilCol: [0, 0, 0], spin: S.mx * 0.6 + 0.12 * sin(t * 0.23) };
    f.items.push({ mesh: 'cloud', c: [0, 0, 0], s: ONE, q: ID, col: CYAN, gloss: 0.7, cut: draw * 1.02 }, { mesh: 'ribbon', c: [0, 0, 0], s: ONE, q: ID, col: [0.055, 0.076, 0.40], gloss: 0.75, cut: ease(q, 0.22, 0.50) * 1.02 });
    SQUARES.forEach((_, i) => { const a = ease(q, 0.44 + i * 0.035, 0.66 + i * 0.035), P = inLogo(i, t, 0.35), from: Pose = { ...P, c: [P.c[0] + 5 + i, P.c[1] + 11 + i * 1.3, P.c[2] + 3], q: turn(2 + i, 1.4) }; f.items.push({ mesh: 'cube', ...go(from, P, a, 0, 1.5) } as Item); });
    return f;
  },
};

document.querySelectorAll<HTMLElement>('[data-servico]').forEach((e, i) => { for (const on of ['pointerenter', 'focusin']) e.addEventListener(on, () => { hot = i; }); for (const off of ['pointerleave', 'focusout']) e.addEventListener(off, () => { hot = -1; }); });
void abs;
export const startFilm = () => play(film);
