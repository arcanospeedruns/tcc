import * as Blockly from 'blockly/core';
import 'blockly/blocks';
import * as Ptbr from 'blockly/msg/pt-br';
import { criarPalco } from './palco.js';
import { registrarBlocos, registrarRenderizador, toolbox, criarTema, workspaceParaAst } from './blocos/index.js';
import { validarAST } from './interpretador/index.js';
// Todos os exemplos de exemplos/*.workspace.json, pelo nome do arquivo.
const exemplos = import.meta.glob('../exemplos/*.workspace.json', { eager: true, import: 'default' });

Blockly.setLocale(/** @type {any} */ (Ptbr)); // textos padrão do Blockly em português
registrarBlocos(Blockly);
registrarRenderizador(Blockly);

// media: ícones e sons do Blockly servidos localmente (funciona sem internet na banca).
const workspace = Blockly.inject('editor', {
  toolbox,
  renderer: 'animablocos', // "zelos" (formato do Scratch) com blocos da largura do conteúdo: src/blocos/renderizador.js
  theme: criarTema(Blockly),
  trashcan: false, // para apagar, arraste o bloco de volta para a paleta
  zoom: { controls: false, wheel: true, startScale: 0.75 }, // botões de zoom próprios, no index.html
  media: 'blockly-media/',
});
// Barra de zoom flutuante sobre a área de blocos.
document.getElementById('zoom-menos').addEventListener('click', () => workspace.zoomCenter(-1));
document.getElementById('zoom-mais').addEventListener('click', () => workspace.zoomCenter(1));
document.getElementById('zoom-centro').addEventListener('click', () => workspace.scrollCenter());

const palco = criarPalco(document.getElementById('palco'));

function astAtual() {
  return workspaceParaAst(Blockly.serialization.workspaces.save(workspace));
}

const saida = document.getElementById('saida-ast');
function mostrar(texto, erro = false) {
  saida.hidden = false;
  saida.textContent = texto;
  saida.classList.toggle('erro', erro); // erro: caixa vermelha (estilo.css)
}

document.getElementById('btn-ast').addEventListener('click', () => {
  const ast = astAtual();
  const erros = validarAST(ast); // o mesmo validador da bandeira verde
  const lista = erros.map((e) => `  - ${e.caminho}: ${e.mensagem}`).join('\n');
  mostrar((erros.length ? `AST inválido:\n${lista}\n\n` : '') + JSON.stringify(ast, null, 2), erros.length > 0);
});

// Nome de cada exemplo na tela (o arquivo não tem acentos); sem nome aqui, usa o do arquivo.
const TITULOS = {
  'encenacao-camera': 'Encenação com câmera',
  'pose-a-pose-vs-acao-direta': 'Pose a pose × ação direta',
  'pulo-com-chapeu': 'Pulo com chapéu',
  'suavizacao-comparada': 'Suavização comparada',
};

// Um botão na barra lateral para cada exemplo; o escolhido fica marcado.
const lista = document.getElementById('exemplos');
for (const caminho of Object.keys(exemplos)) {
  const arquivo = caminho.split('/').pop().replace('.workspace.json', '');
  const nome = TITULOS[arquivo] ?? arquivo.replaceAll('-', ' ');
  const botao = document.createElement('button');
  botao.textContent = nome[0].toUpperCase() + nome.slice(1);
  botao.addEventListener('click', () => {
    Blockly.serialization.workspaces.load(exemplos[caminho], workspace);
    workspace.cleanUp(); // organiza os scripts em coluna, sem sobreposição
    lista.querySelector('.ativo')?.classList.remove('ativo');
    botao.classList.add('ativo');
  });
  lista.append(botao);
}

// Como no Scratch: a bandeira verde (re)começa a animação e o botão vermelho para.
document.getElementById('btn-parar').addEventListener('click', () => palco.parar());
document.getElementById('btn-bandeira').addEventListener('click', () => {
  try {
    palco.tocar(astAtual());
    saida.hidden = true;
  } catch (e) {
    mostrar(`Não deu para animar:\n${e.message}`, true); // erros do interpretador, em português, com o caminho no AST
  }
});
