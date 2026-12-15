// Versão para computador (executável): o Electron abre uma janela
// com o mesmo site gerado pelo Vite em dist/. Nenhuma lógica nova aqui.
const { app, BrowserWindow } = require('electron');
const path = require('node:path');

app.whenReady().then(() => {
  const janela = new BrowserWindow({ width: 1280, height: 800, autoHideMenuBar: true });
  janela.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
});

app.on('window-all-closed', () => app.quit());
