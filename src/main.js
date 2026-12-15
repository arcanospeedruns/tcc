import * as Blockly from 'blockly/core';
import 'blockly/blocks';
import * as Ptbr from 'blockly/msg/pt-br';
import { criarCena } from './cena.js';
import { registrarBlocos, toolbox, workspaceParaAst, validarAst } from './blocos/index.js';
import { interpretar } from './interpretador/index.js';
// Todos os exemplos de exemplos/*.workspace.json, pelo nome do arquivo.
const exemplos = import.meta.glob('../exemplos/*.workspace.json', { eager: true, import: 'default' });

Blockly.setLocale(Ptbr);
registrarBlocos(Blockly);

// media: ícones e sons do Blockly servidos localmente (funciona sem internet na banca).
const workspace = Blockly.inject('editor', { toolbox, trashcan: true, zoom: { controls: true }, media: 'blockly-media/' });
const cena = criarCena(document.getElementById('cena'));

function astAtual() {
  return workspaceParaAst(Blockly.serialization.workspaces.save(workspace));
}

const saida = document.getElementById('saida-ast');
function mostrar(texto) {
  saida.hidden = false;
  saida.textContent = texto;
}

document.getElementById('btn-ast').addEventListener('click', () => {
  const ast = astAtual();
  const { valido, erros } = validarAst(ast);
  mostrar((valido ? '' : `AST inválido:\n${erros.join('\n')}\n\n`) + JSON.stringify(ast, null, 2));
});

const seletor = document.getElementById('exemplos');
for (const caminho of Object.keys(exemplos)) {
  const nome = caminho.split('/').pop().replace('.workspace.json', '');
  seletor.add(new Option(nome.replaceAll('-', ' '), caminho));
}
seletor.addEventListener('change', () => {
  if (seletor.value) Blockly.serialization.workspaces.load(exemplos[seletor.value], workspace);
});

document.getElementById('btn-executar').addEventListener('click', () => {
  try {
    interpretar(astAtual(), cena);
    saida.hidden = true;
  } catch (e) {
    mostrar(e.message); // erros do interpretador, em português, com o caminho no AST
  }
});
