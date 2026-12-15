import { defineConfig } from 'vite';

export default defineConfig({
  // Caminhos relativos: o mesmo build funciona no GitHub Pages (/tcc/)
  // e aberto como arquivo local (executável).
  base: './',
  test: {
    environment: 'node',
  },
});
