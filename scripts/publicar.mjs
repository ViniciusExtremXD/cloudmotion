/* Publica dist/ no branch gh-pages, sem guardar histórico dele. */
import { execSync } from 'node:child_process';
import { rmSync, writeFileSync } from 'node:fs';
const run = (c, cwd) => execSync(c, { cwd, stdio: 'inherit' });
const remote = execSync('git remote get-url origin').toString().trim(), rev = execSync('git rev-parse --short HEAD').toString().trim();
writeFileSync('dist/.nojekyll', ''); rmSync('dist/.git', { recursive: true, force: true });
run('git init -q -b gh-pages', 'dist'); run('git add -A', 'dist'); run(`git -c user.name="site" -c user.email="site@users.noreply.github.com" commit -q -m "Site ${rev}"`, 'dist'); run(`git push -q -f "${remote}" gh-pages`, 'dist');
rmSync('dist/.git', { recursive: true, force: true }); console.log('publicado', rev);
