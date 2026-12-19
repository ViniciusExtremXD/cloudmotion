/* Os quadros parados do miolo da página, feitos com as mesmas peças do filme. */
import { createScene, type Frame, type Item, type Mood, type Puff, type Quat, type V3 } from '../../src/scene';
import { turn } from '../../src/math';
const O: V3 = [0.905, 0.235, 0.036], C: V3 = [0.012, 0.335, 0.66], I: V3 = [0.040, 0.052, 0.285], S: V3 = [0.050, 0.056, 0.076], ID: Quat = [0, 0, 0, 1], P: V3 = [245 / 255, 247 / 255, 247 / 255];
const PAPER: Mood = { top: P, mid: P, low: P, hor: 0.5, glow: [0, 0, 0], day: 1, key: [-0.55, 0.78, 0.42], keyCol: [1.2, 1.14, 1.05], up: [0.46, 0.49, 0.53], down: [0.30, 0.32, 0.35], shade: 0.26, mirror: 0.10, pool: [0, 0, 0], haze: [200, 400], puffLit: [1, 1, 1], puffDark: [0.66, 0.78, 0.86] };
const cube = (x: number, y: number, z: number, col: V3 = O, s: V3 = [1, 1, 1], q = ID): Item => ({ mesh: 'cube', c: [x, y + s[1] / 2, z], s, q, col, gloss: 0.6 });
const slab = (x: number, z: number, w: number, d: number, q = ID): Item => ({ mesh: 'cube', c: [x, 0.13, z], s: [w, 0.26, d], q, col: I, gloss: 0.7 });
const arch = (x: number, z: number, k = 1): Item => ({ mesh: 'arch', c: [x, 0, z], s: [k, k, k], q: turn(Math.PI / 2), col: C, gloss: 0.75 });
const grid = (nx: number, ny: number, nz: number, g: number, col: (x: number, y: number, z: number) => V3, lift = 0): Item[] => { const o: Item[] = []; for (let x = 0; x < nx; x++) for (let y = 0; y < ny; y++) for (let z = 0; z < nz; z++) o.push(cube((x - (nx - 1) / 2) * g, y * g + lift, (z - (nz - 1) / 2) * g, col(x, y, z))); return o; };
const puff = (x: number, y: number, z: number, s: number, t: number, f = 1): Puff => ({ c: [x, y, z], s, tile: t, a: 1, flip: f });
interface Shot { w: number; h: number; items: Item[]; to: V3; yaw: number; pitch: number; fit: [number, number]; puffs?: Puff[]; r?: number }
const SHOTS: Record<string, Shot> = {
  'etapa-1': { w: 720, h: 540, items: grid(3, 3, 2, 1.22, (x) => (x ? S : O)), to: [0, 1.6, 0], yaw: -0.55, pitch: 0.26, fit: [6.4, 5.3] },
  'etapa-2': { w: 720, h: 540, items: [arch(1.55, -0.4, 0.82), slab(-0.5, 0.9, 3.0, 1.5), cube(-1.75, 0, -1.0), cube(-0.95, 0.26, 0.9, O, [0.8, 0.8, 0.8], turn(0.5))], to: [0, 1.2, 0], yaw: -0.5, pitch: 0.28, fit: [6.4, 4.9] },
  'etapa-3': { w: 720, h: 540, items: [slab(0, 0, 6.4, 1.9), arch(0.6, 0), cube(-1.1, 0.26, 0)], to: [0, 1.5, 0], yaw: -0.62, pitch: 0.24, fit: [6.2, 4.6] },
  'etapa-4': { w: 720, h: 540, items: [slab(0, 0, 9.4, 1.9), arch(0.6, 0), ...[-3.8, -2.3, -0.8, 0.7, 2.2, 3.7].map((x) => cube(x, 0.26, 0))], to: [0, 1.45, 0], yaw: -0.62, pitch: 0.24, fit: [7.4, 4.8] },
  'caso-1': { w: 900, h: 640, items: grid(3, 3, 3, 1, (_, y) => [I, O, C][y]), to: [0, 1.4, 0], yaw: 0.66, pitch: 0.30, fit: [7.2, 5.5], r: 10 },
  'caso-2': { w: 900, h: 640, items: [1, 1, 2, 4, 5, 3, 1, 1].flatMap((n, x) => Array.from({ length: n }, (_, y) => cube((x - 3.5) * 1.04, y * 1.02, 0, O))), to: [0, 2.35, 0], yaw: -0.46, pitch: 0.17, fit: [9.2, 6.5], r: 9 },
  'caso-3': { w: 900, h: 640, items: grid(3, 3, 3, 1, () => S, -0.55), to: [0, 0.75, 0], yaw: 0.62, pitch: 0.12, fit: [8.2, 5.9], puffs: [puff(-2.6, -0.3, 1.6, 2.9, 0), puff(2.4, -0.5, 1.9, 3.0, 1), puff(0, -0.9, 2.6, 2.7, 2), puff(-3.4, 0.3, -3, 3.4, 1, -1), puff(3.3, 0.2, -3.2, 3.5, 0, -1)] },
};
const canvas = document.querySelector('canvas')!, scene = createScene(canvas, false, true)!;
Object.assign(window, {
  names: Object.keys(SHOTS),
  prepare: async () => { const b = await (await fetch('/img/nuvens.webp')).blob(); const i = await createImageBitmap(b, { premultiplyAlpha: 'premultiply' }); while (!scene.ready) await new Promise((r) => setTimeout(r, 50)); scene.setPuffs(i); },
  shoot: (name: string) => {
    const s = SHOTS[name], focal = s.h * 2.1, d = focal * Math.max(s.fit[0] / s.w, s.fit[1] / s.h), c = Math.cos(s.pitch); scene.resize(s.w, s.h, 2);
    const f: Frame = { w: s.w, h: s.h, t: 0, to: s.to, eye: [s.to[0] + Math.sin(s.yaw) * c * d, s.to[1] + Math.sin(s.pitch) * d, s.to[2] + Math.cos(s.yaw) * c * d], focal, cx: s.w / 2, cy: s.h / 2, mood: PAPER, glowAt: [0, 0, 1], sun: { c: [0, 1.5, 0], r: s.r ?? 6 }, items: s.items, puffs: s.puffs ?? [], floor: !s.puffs, veil: 0, veilCol: P, spin: 0 };
    scene.draw(f); return canvas.toDataURL('image/png');
  },
});
