// Tema com a aparência do Scratch 3: blocos arredondados (renderer "zelos",
// passado no Blockly.inject), blocos de início com "chapéu"; fundo escuro,
// combinando com src/estilo.css.
export function criarTema(Blockly) {
  return Blockly.Theme.defineTheme('scratch', {
    base: Blockly.Themes.Classic,
    startHats: true, // blocos sem encaixe em cima (objeto, câmera) ganham o formato de chapéu
    componentStyles: {
      workspaceBackgroundColour: '#1F1E25',
      toolboxBackgroundColour: '#2B2A33',
      toolboxForegroundColour: '#ECEAF4',
      flyoutBackgroundColour: '#26252D',
      flyoutForegroundColour: '#ECEAF4',
      scrollbarColour: '#4A4955',
    },
    fontStyle: { family: '"Segoe UI Variable", "Segoe UI", system-ui, Roboto, Arial, sans-serif', weight: '500', size: 12 },
  });
}
