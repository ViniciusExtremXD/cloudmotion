/* node scripts/quadros.mjs, com o "npm run dev" aberto. Refaz as imagens paradas:
   os quadros do miolo, as cenas da versão sem movimento e a imagem de compartilhar.
   Precisa de puppeteer-core e sharp (PEÇAS aponta para uma pasta que os tenha). */
import { createRequire } from 'node:module';
const R = createRequire(process.env.PECAS || import.meta.url), puppeteer = R('puppeteer-core'), sharp = R('sharp');
const O = 'http://localhost:4350/', only = process.argv[2] || '', wait = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--hide-scrollbars'] });
const todo = [], save = (buf, name, w, q = 82) => todo.push(() => sharp(buf).resize(w).webp({ quality: q, effort: 6 }).toFile(`public/img/${name}.webp`)); // só grava no fim: gravar em public/ recarrega a página
const quadros = async () => { const p = await b.newPage(); p.on('console', (m) => console.log(m.text())); await p.goto(O + 'scripts/quadros/index.html'); await p.evaluate(() => prepare()); for (const n of await p.evaluate(() => names)) await save(Buffer.from((await p.evaluate((x) => shoot(x), n)).split(',')[1], 'base64'), n, n.startsWith('etapa') ? 560 : n.endsWith('largo') ? 1500 : 900, 90); };
const SCENES = [['abertura', 0], ['bloco', 1.5], ['pecas', 2.54], ['esteira', 3.5], ['nuvem', 4.78], ['premio', 5.5]];
const film = async (wide) => {
  const [w, h, k] = wide ? [1440, 900, 1.6] : [390, 844, 2]; const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({ width: w, height: h, deviceScaleFactor: k, isMobile: !wide, hasTouch: !wide });
  await p.goto(O + '?filme', { waitUntil: 'load' }); await p.waitForFunction(() => window.__film?.ready(), { timeout: 30000 }); await wait(1200);
  for (const [n, x] of SCENES) {
    await p.evaluate((v) => __film.seek(v), x); await wait(1600);
    const r = await p.evaluate(() => __film.rest()), foot = await p.evaluate((id) => { const e = [...document.getElementById(id).children].filter((c) => !c.matches('picture') && c.getClientRects().length).pop(); return e.getBoundingClientRect().bottom; }, { abertura: 'topo' }[n] || n);
    const s = await p.addStyleTag({ content: 'body > :not(canvas), .chapter, .gates { visibility: hidden !important; } .chapter * { visibility: hidden !important; }' }); if (n === 'esteira') await p.addStyleTag({ content: '.is-live .gates, .gates li { visibility: visible !important; }' });
    const top = Math.min(foot + 12, h * 0.74), cy = top + (h - top - 14) / 2, H = n === 'esteira' ? 560 : 336; let c = wide ? { x: w * 0.44, y: 0, width: w * 0.56, height: h } : { x: 0, y: Math.max(0, Math.min(h - H, cy - H / 2)), width: w, height: H };
    if (n === 'abertura') c = { x: r.x - r.r * 1.1, y: r.y - r.r * 0.86, width: r.r * 2.2, height: r.r * 2.2 * (560 / 720) };
    const all = await p.screenshot({ type: 'png', captureBeyondViewport: false }), q = Object.fromEntries(Object.entries({ left: c.x, top: c.y, width: c.width, height: c.height }).map(([a, v]) => [a, Math.round(v * k)])); await save(await sharp(all).extract(q).png().toBuffer(), `${n}-${wide ? 1200 : 720}`, wide ? 1200 : 720); await s.evaluate((e) => e.remove()); await p.evaluate(() => document.querySelectorAll('style').forEach((e) => /gates li \{ visibility: visible/.test(e.textContent) && e.remove()));
  }
};
const og = async () => { const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({ width: 1200, height: 630, deviceScaleFactor: 1 }); await p.goto(O + '?filme', { waitUntil: 'load' }); await p.waitForFunction(() => window.__film?.ready(), { timeout: 30000 }); await p.addStyleTag({ content: '.hint, .bar, .top nav, .top .quick, .top .btn, #topo .acts { display: none !important; }' }); await wait(1800); const shot = await p.screenshot({ type: 'png' }); todo.push(() => sharp(shot).jpeg({ quality: 86 }).toFile('public/og.jpg')); };
await Promise.all([[quadros, 'quadros'], [() => film(true), 'largo'], [() => film(false), 'celular'], [og, 'og']].filter(([, n]) => !only || only.split(',').includes(n)).map(([f]) => f())); await b.close(); await Promise.all(todo.map((f) => f())); console.log('pronto', todo.length);
