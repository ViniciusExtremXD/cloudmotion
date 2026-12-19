import { startFilm } from './film';
import { startLoops } from './loops';
import { createScene } from './scene';

/* "falar com um especialista": primeiro o assunto, depois o e-mail já começado */
const talk = document.querySelector<HTMLDialogElement>('#falar')!;
document.querySelectorAll('[data-falar]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); talk.showModal(); rule(); }));
talk.addEventListener('click', (e) => { const t = e.target as Element; if (t === talk || t.closest('[data-fechar]')) talk.close(); });
const copy = document.querySelector<HTMLButtonElement>('[data-copiar]')!, mail = copy.textContent!;
copy.addEventListener('click', async () => { try { await navigator.clipboard.writeText(mail); copy.textContent = 'Endereço copiado'; setTimeout(() => { copy.textContent = mail; }, 2200); } catch { getSelection()?.selectAllChildren(copy); } });

/* serviços: o título abre e fecha o texto; quem chega pelo filme já encontra aberto */
const offers = document.querySelector<HTMLElement>('.offers')!, doors = [...offers.querySelectorAll<HTMLButtonElement>('h3 button')];
const set = (b: HTMLButtonElement, open: boolean) => b.setAttribute('aria-expanded', String(open));
doors.forEach((b) => { set(b, false); b.addEventListener('click', () => set(b, b.getAttribute('aria-expanded') !== 'true')); });
/* o traço vai até onde a última linha da palavra vai */
const names = [...document.querySelectorAll<HTMLElement>('.name')];
const rule = () => names.forEach((n) => { const g = document.createRange(); g.selectNodeContents(n); const r = [...g.getClientRects()].pop(); if (r?.width) n.style.setProperty('--w', `${r.width.toFixed(1)}px`); });
rule(); addEventListener('resize', rule); document.fonts?.ready.then(rule);
const openFrom = (hash: string) => { const b = hash.startsWith('#s-') && doors.find((d) => d.closest('article')!.id === hash.slice(1)); if (b) set(b, true); };
document.querySelectorAll<HTMLAnchorElement>('a[href^="#s-"]').forEach((a) => a.addEventListener('click', () => openFrom(a.hash))); openFrom(location.hash);

/* o miolo entra aos poucos, conforme chega à tela. Só existe com o filme ligado:
   sem ele, nada recebe .wait e a página já nasce pronta. */
/** separa as palavras para subirem uma a uma; no fim, o texto volta a ser o original */
function split(el: HTMLElement) { const was = el.innerHTML, walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), list: Text[] = []; let i = 0; while (walk.nextNode()) list.push(walk.currentNode as Text); for (const t of list) { const f = document.createDocumentFragment(); for (const p of t.data.split(/(\s+)/)) { if (!p.trim()) { f.append(p); continue; } const s = document.createElement('span'); s.className = 'w'; s.style.setProperty('--i', String(i++)); s.textContent = p; f.append(s); } t.replaceWith(f); } return { ms: i * 45 + 800, back: () => { el.innerHTML = was; } }; }
function enter() {
  const $ = (q: string) => [...document.querySelectorAll<HTMLElement>(q)], first = doors[0].closest('article')!; let shown = false;
  const words = $('.sheet h2, .is-big blockquote'), blocks = $('.steps li, .cases article, .voices figure:not(.is-big), .is-big figcaption, .proofs > div, .sheet .rows li, .sheet .head .lead, .is-split > div > :not(h2), .after'), people = new Set($('.voices figure:not(.is-big), .is-big figcaption, .proofs > div'));
  const done = (el: HTMLElement, ms: number) => setTimeout(() => el.classList.remove('wait', 'is-in', 'is-block', 'is-self'), ms);
  for (const el of [...offers.querySelectorAll('article')]) el.classList.add('wait'); for (const el of words) el.classList.add('wait', 'is-words'); for (const el of blocks) { el.classList.add('wait', el.matches('.lead, .acts, .loop, .after') ? 'is-self' : 'is-block'); if (people.has(el)) el.classList.remove('under'); }
  const see = new IntersectionObserver((list) => { let k = 0; for (const e of list) { if (!e.isIntersecting) continue; const el = e.target as HTMLElement; see.unobserve(el);
    if (el.classList.contains('is-words')) { const s = split(el), q = el.closest('figure'); q?.classList.add('late'); el.classList.add('is-in'); setTimeout(() => { s.back(); el.classList.remove('wait', 'is-in', 'is-words'); if (q) { void el.offsetWidth; q.classList.remove('late'); } }, s.ms); continue; }
    const d = k++ * 0.09; el.style.setProperty('--d', `${d.toFixed(2)}s`); el.classList.add('is-in'); done(el, 1500 + d * 1000);
    if (people.has(el)) setTimeout(() => el.classList.add('under'), 950 + d * 1000); // o traço nasce ao lado e corre para baixo do nome
    if (!shown && el === first) { shown = true; setTimeout(() => { if (!doors.some((b) => b.getAttribute('aria-expanded') === 'true')) set(doors[0], true); }, 850); } } }, { rootMargin: '0px 0px -8% 0px' });
  [...offers.querySelectorAll<HTMLElement>('article'), ...words, ...blocks].forEach((a) => see.observe(a));
  // sem mouse para apontar, o traço corre na linha que passa pelo meio da tela
  if (matchMedia('(hover: none)').matches) { const mid = new IntersectionObserver((list) => list.forEach((e) => e.target.classList.toggle('at', e.isIntersecting)), { rootMargin: '-50% 0px -49.9% 0px' }); $('.sheet .rows li').forEach((r) => mid.observe(r)); }
}

/* o filme entra depois que a página parada já está na tela; quem prefere sem
   movimento desliga no rodapé, e a escolha fica guardada */
const KEY = 'cloudmotion-parado', calm = document.querySelector<HTMLButtonElement>('[data-calm]')!;
let still = false; try { still = localStorage.getItem(KEY) === '1'; } catch { /* janela privada */ }
const offer = () => { calm.hidden = false; calm.textContent = still ? 'Ver com movimento' : 'Ver sem movimento'; calm.onclick = () => { try { still ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, '1'); } catch { /* tudo bem */ } scrollTo(0, 0); location.reload(); }; };
const force = new URLSearchParams(location.search).has('filme'), low = innerWidth <= 860 || matchMedia('(pointer: coarse)').matches;
const begin = () => { if (startFilm()) { offer(); enter(); startLoops(createScene, low, force); } else set(doors[0], true); };
const idle = (window as Window & { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
if (still) { offer(); set(doors[0], true); } else { const go = () => (idle ? idle(begin, { timeout: 400 }) : setTimeout(begin, 80)); document.readyState === 'complete' ? go() : addEventListener('load', go, { once: true }); }
