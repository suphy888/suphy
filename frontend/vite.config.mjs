import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

const out = fileURLToPath(new URL('../assets/shell/', import.meta.url));
const pages = ['../index.html'].map(path => fileURLToPath(new URL(path, import.meta.url)));

// The shell is committed under assets/shell/ with fixed names, so Cloudflare Pages serves it
// without a build step. After each build the pages get a new ?v= so browsers fetch the new files.
function stampPages() {
  return {
    name: 'suphy-stamp-pages',
    writeBundle() {
      const hash = createHash('sha256');
      for (const file of ['shell.js', 'shell.css']) hash.update(readFileSync(out + file));
      const version = hash.digest('hex').slice(0, 10);
      for (const page of pages) {
        const html = readFileSync(page, 'utf8');
        writeFileSync(page, html.replace(/(\/assets\/shell\/shell\.(?:js|css))\?v=[\w-]+/g, '$1?v=' + version));
      }
    }
  };
}

export default defineConfig({
  plugins: [vue(), stampPages()],
  base: '/assets/shell/',
  build: {
    outDir: out,
    emptyOutDir: true,
    target: 'es2022',
    cssCodeSplit: false,
    modulePreload: false,
    rollupOptions: {
      input: fileURLToPath(new URL('src/main.js', import.meta.url)),
      output: { entryFileNames: 'shell.js', assetFileNames: 'shell[extname]', inlineDynamicImports: true }
    }
  }
});
