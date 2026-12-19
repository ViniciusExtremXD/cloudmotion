import { startFilm } from './film';

/* "falar com um especialista": primeiro o assunto, depois o e-mail já começado */
const talk = document.querySelector<HTMLDialogElement>('#falar')!;
document.querySelectorAll('[data-falar]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); talk.showModal(); }));
talk.addEventListener('click', (e) => { const t = e.target as Element; if (t === talk || t.closest('[data-fechar]')) talk.close(); });
const copy = document.querySelector<HTMLButtonElement>('[data-copiar]')!, mail = copy.textContent!;
copy.addEventListener('click', async () => { try { await navigator.clipboard.writeText(mail); copy.textContent = 'Endereço copiado'; setTimeout(() => { copy.textContent = mail; }, 2200); } catch { getSelection()?.selectAllChildren(copy); } });

/* o filme entra depois que a página parada já está na tela; quem prefere sem
   movimento desliga no rodapé, e a escolha fica guardada */
const KEY = 'cloudmotion-parado', calm = document.querySelector<HTMLButtonElement>('[data-calm]')!;
let still = false; try { still = localStorage.getItem(KEY) === '1'; } catch { /* janela privada */ }
const offer = () => { calm.hidden = false; calm.textContent = still ? 'Ver com movimento' : 'Ver sem movimento'; calm.onclick = () => { try { still ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, '1'); } catch { /* tudo bem */ } scrollTo(0, 0); location.reload(); }; };
const begin = () => { if (startFilm()) offer(); };
const idle = (window as Window & { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
if (still) offer(); else { const go = () => (idle ? idle(begin, { timeout: 400 }) : setTimeout(begin, 80)); document.readyState === 'complete' ? go() : addEventListener('load', go, { once: true }); }
