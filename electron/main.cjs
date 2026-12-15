// Executável do Animablocos: abre uma janela que carrega o site gerado pelo Vite (pasta dist).
const { app, BrowserWindow } = require('electron');
const path = require('path');

app.whenReady().then(() => {
  const janela = new BrowserWindow({ width: 1280, height: 800, title: 'Animablocos' });
  janela.removeMenu();
  janela.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
});

app.on('window-all-closed', () => app.quit());
