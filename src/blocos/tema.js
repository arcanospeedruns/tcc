// Tema com a aparência do Scratch 3: blocos arredondados (renderer "zelos",
// passado no Blockly.inject), blocos de início com "chapéu" e fundo claro.
export function criarTema(Blockly) {
  return Blockly.Theme.defineTheme('scratch', {
    base: Blockly.Themes.Classic,
    startHats: true, // blocos sem encaixe em cima (objeto, câmera) ganham o formato de chapéu
    componentStyles: {
      workspaceBackgroundColour: '#F9F9F9',
      toolboxBackgroundColour: '#FFFFFF',
      flyoutBackgroundColour: '#F9F9F9',
      scrollbarColour: '#CECDCE',
    },
    fontStyle: { family: '"Helvetica Neue", Helvetica, Arial, sans-serif', weight: '500', size: 12 },
  });
}
