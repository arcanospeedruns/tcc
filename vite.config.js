import { defineConfig } from 'vite';

export default defineConfig({
  // Caminhos relativos: o mesmo build funciona no GitHub Pages (/tcc/)
  // e no executável (arquivo local aberto pelo Electron).
  base: './',
  test: {
    environment: 'node',
  },
});
