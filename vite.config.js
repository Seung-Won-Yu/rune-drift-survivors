import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const repositoryName = process.env.GITHUB_REPOSITORY?.split('/')[1] ?? 'rune-drift-survivors';
const page = fileURLToPath(new URL('./index.html', import.meta.url));

// Both addresses open the same game, so there is one page to keep.
const onePage = {
  name: 'one-page',
  transformIndexHtml: { order: 'pre', handler: (html, { filename }) => filename === page ? html : readFileSync(page, 'utf8') }
};

export default defineConfig({
  base: process.env.GITHUB_PAGES === 'true' ? `/${repositoryName}/` : '/',
  plugins: [onePage],
  build: {
    rollupOptions: {
      input: { main: page, survivor: fileURLToPath(new URL('./survivor/index.html', import.meta.url)) }
    }
  }
});
