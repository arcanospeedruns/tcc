// Ponto de entrada dos blocos. A implementação dos blocos dos princípios
// da animação entra aqui (definições, toolbox e conversão workspace -> AST).

export const definicoes = [];

export const toolbox = { kind: 'categoryToolbox', contents: [] };

export function registrarBlocos(Blockly) {
  Blockly.common.defineBlocks(Blockly.common.createBlockDefinitionsFromJsonArray(definicoes));
}

export function workspaceParaAst() {
  return { versao: '0.1', objetos: [] };
}
