import { defineConfig } from 'vite';

export default defineConfig({
  base: './', // caminhos relativos: funciona no executável (file://) e no GitHub Pages
  test: {
    environment: 'node',
  },
});
