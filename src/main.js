import * as Blockly from 'blockly/core';
import 'blockly/blocks';
import * as Ptbr from 'blockly/msg/pt-br';
import { criarCena } from './cena.js';
import { registrarBlocos, toolbox, workspaceParaAst, validarAst } from './blocos/index.js';
import { interpretar } from './interpretador/index.js';
import exemplo from '../exemplos/bola-quicando.workspace.json';

Blockly.setLocale(Ptbr);
registrarBlocos(Blockly);

const workspace = Blockly.inject('editor', { toolbox, trashcan: true, zoom: { controls: true } });
const cena = criarCena(document.getElementById('cena'));

function astAtual() {
  return workspaceParaAst(Blockly.serialization.workspaces.save(workspace));
}

document.getElementById('btn-ast').addEventListener('click', () => {
  const saida = document.getElementById('saida-ast');
  saida.hidden = false;
  const ast = astAtual();
  const { valido, erros } = validarAst(ast);
  saida.textContent = (valido ? '' : `AST inválido:\n${erros.join('\n')}\n\n`) + JSON.stringify(ast, null, 2);
});

document.getElementById('btn-exemplo').addEventListener('click', () => {
  Blockly.serialization.workspaces.load(exemplo, workspace);
});

document.getElementById('btn-executar').addEventListener('click', () => {
  interpretar(astAtual(), cena);
});
