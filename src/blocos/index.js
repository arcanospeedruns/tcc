import { definicoes } from './definicoes.js';

export { definicoes } from './definicoes.js';
export { toolbox } from './toolbox.js';
export { criarTema } from './tema.js';
export { registrarRenderizador } from './renderizador.js';
export { workspaceParaAst, ErroConversao, VERSAO_AST } from './workspace-para-ast.js';

/** Registra todos os blocos no Blockly recebido (navegador ou headless). */
export function registrarBlocos(Blockly) {
  Blockly.common.defineBlocks(Blockly.common.createBlockDefinitionsFromJsonArray(definicoes));
}
