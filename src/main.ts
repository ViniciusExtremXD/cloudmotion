import { startFilm } from './film';
import { startLoops } from './loops';
import { createScene } from './scene';

/* "falar com um especialista": primeiro o assunto, depois o e-mail já começado */
const talk = document.querySelector<HTMLDialogElement>('#falar')!;
document.querySelectorAll('[data-falar]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); talk.showModal(); }));
talk.addEventListener('click', (e) => { const t = e.target as Element; if (t === talk || t.closest('[data-fechar]')) talk.close(); });
const copy = document.querySelector<HTMLButtonElement>('[data-copiar]')!, mail = copy.textContent!;
copy.addEventListener('click', async () => { try { await navigator.clipboard.writeText(mail); copy.textContent = 'Endereço copiado'; setTimeout(() => { copy.textContent = mail; }, 2200); } catch { getSelection()?.selectAllChildren(copy); } });

/* serviços: o título abre e fecha o texto; quem chega pelo filme já encontra aberto */
const offers = document.querySelector<HTMLElement>('.offers')!, doors = [...offers.querySelectorAll<HTMLButtonElement>('h3 button')];
const set = (b: HTMLButtonElement, open: boolean) => b.setAttribute('aria-expanded', String(open));
doors.forEach((b) => { set(b, false); b.addEventListener('click', () => set(b, b.getAttribute('aria-expanded') !== 'true')); });
/* o traço vai até onde a última linha do título vai */
const rule = () => doors.forEach((b) => { const n = b.querySelector<HTMLElement>('.name')!, g = document.createRange(); g.selectNodeContents(n); const r = [...g.getClientRects()].pop(); if (r) n.style.setProperty('--w', `${r.width.toFixed(1)}px`); });
rule(); addEventListener('resize', rule); document.fonts?.ready.then(rule);
const openFrom = (hash: string) => { const b = hash.startsWith('#s-') && doors.find((d) => d.closest('article')!.id === hash.slice(1)); if (b) set(b, true); };
document.querySelectorAll<HTMLAnchorElement>('a[href^="#s-"]').forEach((a) => a.addEventListener('click', () => openFrom(a.hash))); openFrom(location.hash);

/** cada serviço entra quando chega à tela, e o primeiro já se abre para mostrar como funciona */
function enter() {
  const all = [...offers.querySelectorAll('article')]; all.forEach((a) => a.classList.add('wait')); let shown = false;
  const see = new IntersectionObserver((list) => { let k = 0; for (const e of list) { if (!e.isIntersecting) continue; const el = e.target as HTMLElement; el.style.setProperty('--d', `${(k++ * 0.09).toFixed(2)}s`); el.classList.add('is-in'); see.unobserve(el); setTimeout(() => el.classList.remove('wait', 'is-in'), 1500 + k * 90); if (!shown && el === doors[0].closest('article')) { shown = true; setTimeout(() => { if (!doors.some((d) => d.getAttribute('aria-expanded') === 'true')) set(doors[0], true); }, 850); } } }, { rootMargin: '0px 0px -8% 0px' });
  all.forEach((a) => see.observe(a));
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
