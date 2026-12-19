/* O palco: lê a rolagem, mostra os capítulos, troca a página parada pelo filme.
   x conta capítulos (1,5 = metade do segundo); q vai de 0 a 1 no trecho final. */
import { basis, createScene, type Frame, type Scene, type V3 } from './scene';
import { clamp, max, min, abs, dot, ramp } from './math';

export interface Disc { x: number; y: number; r: number }
interface Chapter { el: HTMLElement; foot: number; stay: boolean; out: number[] }
export interface Stage {
  scene: Scene; w: number; h: number; wide: boolean; x: number; q: number; t: number; mx: number; my: number; plain: boolean;
  chapters: Chapter[];
  /** centro e meia largura de um elemento em repouso, px */
  disc(el: Element): Disc;
  /** fim do texto do capítulo i, px */
  foot(i: number): number;
}
export interface Film { compose(S: Stage): Frame; last(S: Stage): Frame; start?(S: Stage): Promise<unknown>; measure?(S: Stage): void; write?(S: Stage, atEnd: boolean): void; day(x: number, n: number): boolean; rest(S: Stage): Disc }

const root = document.documentElement;

/** põe um ponto da cena na tela, em px */
export const project = (f: Frame, p: V3): [number, number, number] => {
  const B = basis(f.eye, f.to), d: V3 = [p[0] - f.eye[0], p[1] - f.eye[1], p[2] - f.eye[2]], w = max(0.01, dot(d, B.z));
  return [f.cx + (f.focal * dot(d, B.x)) / w, f.cy - (f.focal * dot(d, B.y)) / w, w];
};

export function play(film: Film): boolean {
  const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s);
  const reel = $('.film')!, sheet = $('.sheet')!, last = $('.last')!, bar = $('.bar i');
  const asked = new URLSearchParams(location.search), force = asked.has('filme');
  const low = innerWidth <= 860 || matchMedia('(pointer: coarse)').matches;
  let spot: Element | null = null;
  try { spot = location.hash.length > 1 ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null; } catch { /* endereço estranho */ }
  const reading = scrollY > 60 ? spot || [...document.querySelectorAll('section')].filter((s) => s.getBoundingClientRect().top < innerHeight * 0.5).pop() : undefined;
  const made = createScene($('.scene') as unknown as HTMLCanvasElement, low, force);
  if (!made) return false;
  const scene = made; root.classList.add('is-live');

  const lens: [number[], number[]] = [[], []];
  const chapters: Chapter[] = [...document.querySelectorAll<HTMLElement>('.chapter')].map((el) => { lens[0].push(+(el.dataset.len || 1.4)); lens[1].push(+(el.dataset.lenM || el.dataset.len || 1.1)); return { el, foot: 0, stay: false, out: (el.dataset.out || '0.84 0.96').split(' ').map(Number) }; });
  const n = chapters.length; lens[0].push(+(reel.dataset.tail || 0)); lens[1].push(+(reel.dataset.tailM || reel.dataset.tail || 0));
  const sum = (a: number[]) => a.reduce((s, v) => s + v, 0);
  const R = { raw: 0, yFilm: 1, yLast: 1, hLast: 1, scale: 1, tmx: 0, tmy: 0 };
  const read = (k: number) => { const L = lens[S.wide ? 0 : 1]; let y = k * sum(L); for (let i = 0; i < L.length; i++) { if (y <= L[i] && L[i] > 0) return i + y / L[i]; y -= L[i]; } return n + 1; };
  const write = (x: number) => { const L = lens[S.wide ? 0 : 1], i = min(L.length - 1, Math.floor(x)); return clamp((sum(L.slice(0, i)) + L[i] * (x - i)) / max(0.001, sum(L))); };
  const S: Stage = {
    scene, w: 1, h: 1, wide: true, x: 0, q: 0, t: 0, mx: 0, my: 0, plain: asked.get('filme') === 'limpo', chapters,
    disc(el) { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, r: r.width / 2 }; },
    foot: (i) => chapters[min(n - 1, max(0, i))].foot,
  };
  function measure() {
    S.w = innerWidth; S.h = scene.canvas.clientHeight || innerHeight; S.wide = S.w > 860 || S.w > S.h * 1.45;
    reel.style.height = `${((sum(lens[S.wide ? 0 : 1]) + 1) * S.h).toFixed(0)}px`;
    R.yFilm = reel.offsetHeight; R.yLast = last.offsetTop; R.hLast = last.offsetHeight;
    for (const c of chapters) { const keep = c.el.style.transform; c.el.style.transform = ''; const e = [...c.el.children].filter((k) => !k.matches('picture') && k.getClientRects().length).pop(); c.foot = e ? e.getBoundingClientRect().bottom : 0; c.el.style.transform = keep; }
    film.measure?.(S);
    const O = film.rest(S); root.style.setProperty('--ox', `${O.x}px`); root.style.setProperty('--oy', `${O.y}px`); root.style.setProperty('--or', `${O.r}px`);
  }
  let sized = '';
  const resize = () => { measure(); const k = `${S.w}x${S.h}`; if (k !== sized) { sized = k; scene.resize(S.w, S.h, R.scale); } };
  const readP = () => clamp(scrollY / max(1, R.yFilm - S.h)), readQ = () => clamp((scrollY - (R.yLast - S.h)) / max(1, R.hLast));
  const place = (x: number) => write(x) * (R.yFilm - S.h);
  const Q: Record<string, number> = { final: 1 };
  const go = (id: string, behavior: ScrollBehavior): boolean => {
    const i = chapters.findIndex((c) => c.el.id === id);
    if (i >= 0) { scrollTo({ top: place(i ? i + 0.34 : 0), behavior }); return true; }
    if (id in Q) { scrollTo({ top: R.yLast - S.h + Q[id] * R.hLast, behavior }); return true; }
    return false;
  };
  document.addEventListener('click', (e) => {
    const a = (e.target as Element).closest<HTMLAnchorElement>('a[href^="#"]');
    if (a && !e.defaultPrevented && go(a.hash.slice(1), 'smooth')) e.preventDefault();
  });
  addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { R.tmx = e.clientX / S.w - 0.5; R.tmy = e.clientY / S.h - 0.5; } }, { passive: true });

  R.scale = min(devicePixelRatio || 1, low ? 2 : 1.75); resize();
  addEventListener('resize', resize); let later = 0; new ResizeObserver(() => { clearTimeout(later); later = window.setTimeout(measure, 160); }).observe(sheet); // um texto que se abre muda a altura a cada quadro: mede quando parar
  if (reading && !go(reading.id, 'instant')) reading.scrollIntoView({ behavior: 'instant', block: 'start' });
  R.raw = readP(); S.x = read(R.raw); S.q = readQ(); texts(false);
  Promise.resolve(document.fonts?.ready).then(measure);
  let open = false;
  const begin = () => { if (!scene.ready) { setTimeout(begin, 100); return; } Promise.race([Promise.resolve(film.start?.(S)), new Promise((r) => setTimeout(r, 8000))]).then(() => { open = true; }); };
  begin();
  if (force) (window as unknown as { __film?: object }).__film = { ready: () => open, seek: (x: number) => scrollTo({ top: place(x), behavior: 'instant' }), close: (q: number) => scrollTo({ top: R.yLast - S.h + q * R.hLast, behavior: 'instant' }), rest: () => film.rest(S), film, S };

  function texts(atEnd: boolean) {
    const { x, wide } = S;
    chapters.forEach((c, i) => {
      const a = i ? ramp(x, i + 0.06, i + 0.2) : 1, z = ramp(x, i + c.out[0], i + c.out[1]), o = atEnd ? 0 : a * (1 - z);
      c.el.style.visibility = o > 0.01 ? 'visible' : 'hidden'; c.el.style.opacity = o.toFixed(3); c.el.inert = o < 0.5;
      c.el.style.transform = `translate3d(0, ${((1 - a - z) * (wide ? 40 : 20)).toFixed(1)}px, 0)`;
    });
    film.write?.(S, atEnd);
    bar?.style.setProperty('--p', (atEnd ? 1 : clamp(x / (n + 1))).toFixed(4));
    const b = sheet.getBoundingClientRect(), covered = b.top < 40 && b.bottom > 60;
    root.classList.toggle('is-day', covered || (!atEnd && film.day(x, n))); root.classList.toggle('is-sheet', covered); root.classList.toggle('is-moving', x > 0.05);
  }
  let prev = 0, slow = 0, raf = 0, shown = false;
  function frame(now: number) {
    raf = 0; if (document.hidden) return;
    const ms = prev ? now - prev : 16, dt = min(0.05, ms / 1000); prev = now; S.t += dt;
    if (open) { if (ms > 27) slow += ms > 120 ? 6 : 1; else slow = max(0, slow - 0.5); if (slow > 18 && R.scale > 0.6) { slow = 0; R.scale *= 0.82; scene.resize(S.w, S.h, R.scale); } }
    const P = readP(), Qn = readQ(), ease = 1 - Math.exp(-dt * (S.wide ? 5.5 : 9) * (1 + min(1.6, abs(P - R.raw) * 8)));
    R.raw = abs(P - R.raw) < 0.00004 ? P : R.raw + (P - R.raw) * ease; S.x = read(R.raw);
    S.q = abs(Qn - S.q) < 0.0002 ? Qn : S.q + (Qn - S.q) * ease;
    S.mx += (R.tmx - S.mx) * (1 - Math.exp(-dt * 3)); S.my += (R.tmy - S.my) * (1 - Math.exp(-dt * 3));
    const b = sheet.getBoundingClientRect(), atEnd = b.bottom <= S.h * 1.02 && b.top < 0;
    texts(atEnd);
    if (b.top > 0 || b.bottom < S.h) scene.draw(atEnd || b.top < 0 ? film.last(S) : film.compose(S));
    if (open && !shown) { shown = true; root.classList.add('is-ready'); }
    raf = requestAnimationFrame(frame);
  }
  const wake = () => { if (!raf && !document.hidden) { prev = 0; raf = requestAnimationFrame(frame); } };
  document.addEventListener('visibilitychange', wake);
  scene.onLost(() => { cancelAnimationFrame(raf); raf = -1; root.classList.remove('is-live', 'is-ready', 'is-day', 'is-sheet', 'is-moving'); reel.style.height = ''; });
  wake(); return true;
}
