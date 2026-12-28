import { execFileSync } from 'node:child_process';
import { defineConfig } from 'vite';
import { version } from './package.json';

/** Which commit is being built. Without git the version goes without it. */
function commit(): string | null {
  try { return execFileSync('git', ['rev-parse', '--short=7', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return null; }
}

export default defineConfig(({ command }) => ({
  base: './', // relative paths, so that the game also runs from a subfolder, as on GitHub Pages
  define: { // `npm run dev` stays open while commits come and go, so it names none
    __VERSION__: JSON.stringify([`Version ${version}`, command === 'build' ? commit() : 'development'].filter(Boolean).join(' · ')),
  },
}));
