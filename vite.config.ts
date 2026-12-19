import { defineConfig } from 'vite';
/* a prévia fica em /cloudmotion/ no GitHub Pages */
export default defineConfig(({ command }) => ({ base: command === 'build' ? process.env.BASE || '/cloudmotion/' : '/', build: { target: 'es2022' }, server: { port: 4350 } }));
