/* As imagens paradas do miolo: um instante de cada laço de src/loops.ts. */
import { createScene } from '../../src/scene';
import { LOOPS, frame } from '../../src/loops';
const canvas = document.querySelector('canvas')!, scene = createScene(canvas, false, true)!;
Object.assign(window, {
  names: Object.keys(LOOPS),
  prepare: async () => { const b = await (await fetch('/img/nuvens.webp')).blob(); const i = await createImageBitmap(b, { premultiplyAlpha: 'premultiply' }); while (!scene.ready) await new Promise((r) => setTimeout(r, 50)); scene.setPuffs(i); },
  shoot: (name: string, u?: number, k = 2) => { const L = LOOPS[name]; scene.resize(L.w, L.h, k); scene.draw(frame(L, u ?? L.still, k)); return canvas.toDataURL('image/png'); },
});
