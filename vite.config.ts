import { defineConfig } from 'vite';
/* a prévia fica em /cloudmotion-filme/ no GitHub Pages */
export default defineConfig(({ command }) => ({ base: command === 'build' ? process.env.BASE || '/cloudmotion-filme/' : '/', build: { target: 'es2022' }, server: { port: 4350 } }));
