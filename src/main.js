import * as Blockly from 'blockly/core';
import 'blockly/blocks';
import * as Ptbr from 'blockly/msg/pt-br';
import { criarPalco } from './palco.js';
import { registrarBlocos, registrarRenderizador, toolbox, criarTema, workspaceParaAst } from './blocos/index.js';
import { validarAST } from './interpretador/index.js';
import { lerProjeto, guardar, recuperar } from './projeto.js';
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

const blocosAtuais = () => Blockly.serialization.workspaces.save(workspace);
const astAtual = () => workspaceParaAst(blocosAtuais());
const tiposConhecidos = Object.keys(Blockly.Blocks);

// Troca os blocos da tela pelos de um exemplo ou arquivo. Pergunta antes de apagar
// o que já está montado; se o Blockly recusar o estado, volta ao que havia antes.
function trocarBlocos(estado) {
  if (workspace.getTopBlocks().length && !confirm('Trocar os blocos atuais? O que está montado agora será substituído.')) return false;
  const antes = blocosAtuais();
  try {
    Blockly.serialization.workspaces.load(estado, workspace);
    return true;
  } catch {
    Blockly.serialization.workspaces.load(antes, workspace);
    throw new Error('O Blockly não conseguiu montar esses blocos.');
  }
}

// Salvamento automático: o projeto volta ao reabrir o editor (site ou executável).
const salvo = recuperar(localStorage, tiposConhecidos);
if (salvo) {
  try {
    Blockly.serialization.workspaces.load(salvo, workspace);
  } catch {
    workspace.clear(); // guardado estragado: começa vazio
  }
}
workspace.addChangeListener((e) => {
  if (!e.isUiEvent) guardar(localStorage, blocosAtuais()); // só mudanças nos blocos, não cliques e rolagem
});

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

// Nome de cada exemplo na tela (o arquivo não tem acentos) e o texto do banner,
// que explica os princípios que o exemplo mostra. Sem entrada aqui, usa o nome do arquivo.
const EXEMPLOS = {
  'bola-quicando': ['Bola quicando', 'Antecipação, arcos, comprimir e esticar, exagero e continuidade: a bola se prepara, quica em arco, achata no chão e balança antes de parar. A caixa mostra timing e ação secundária.'],
  'encenacao-camera': ['Encenação com câmera', 'Encenação: a câmera anda e dá zoom para levar o olhar do público ao que importa em cada momento.'],
  'exagero-comparado': ['Exagero comparado', 'Exagero: o mesmo pulo duas vezes, um normal e um exagerado. Ampliar o movimento deixa a ação mais clara e expressiva.'],
  'pose-a-pose-vs-acao-direta': ['Pose a pose × ação direta', 'Pose a pose × ação direta: a bola vermelha vai de pose-chave em pose-chave; a azul é calculada quadro a quadro pela física, sem pose final.'],
  'pulo-com-chapeu': ['Pulo com chapéu', 'Continuidade e sobreposição: o personagem pula com antecipação e achata ao cair; o chapéu chega um pouco depois e balança até parar.'],
  'suavizacao-comparada': ['Suavização comparada', 'Aceleração e desaceleração: quatro objetos fazem o mesmo trajeto, cada um com uma suavização (linear, acelerando, desacelerando, as duas).'],
};
const banner = document.getElementById('banner-texto');
const TEXTO_PADRAO = banner.textContent;

// Um botão na barra lateral para cada exemplo; o escolhido fica marcado.
const lista = document.getElementById('exemplos');
for (const caminho of Object.keys(exemplos)) {
  const arquivo = caminho.split('/').pop().replace('.workspace.json', '');
  const [nome, texto] = EXEMPLOS[arquivo] ?? [arquivo.replaceAll('-', ' '), TEXTO_PADRAO];
  const botao = document.createElement('button');
  botao.textContent = nome[0].toUpperCase() + nome.slice(1);
  botao.addEventListener('click', () => {
    if (!trocarBlocos(exemplos[caminho])) return;
    workspace.cleanUp(); // organiza os scripts em coluna, sem sobreposição
    lista.querySelector('.ativo')?.classList.remove('ativo');
    botao.classList.add('ativo');
    banner.textContent = texto;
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

// Salvar: baixa um .json com os blocos (no executável, abre a janela "Salvar como").
document.getElementById('btn-salvar').addEventListener('click', () => {
  const arquivo = new Blob([JSON.stringify(blocosAtuais(), null, 2)], { type: 'application/json' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(arquivo);
  link.download = 'minha-animacao.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
});

// Abrir: escolhe um .json salvo antes; arquivo inválido mostra o motivo na caixa vermelha.
const escolher = /** @type {HTMLInputElement} */ (document.getElementById('arquivo'));
document.getElementById('btn-abrir').addEventListener('click', () => escolher.click());
escolher.addEventListener('change', async () => {
  const arquivo = escolher.files[0];
  escolher.value = ''; // permite abrir o mesmo arquivo de novo
  if (!arquivo) return;
  try {
    if (!trocarBlocos(lerProjeto(await arquivo.text(), tiposConhecidos))) return;
    lista.querySelector('.ativo')?.classList.remove('ativo');
    banner.textContent = TEXTO_PADRAO;
    saida.hidden = true;
  } catch (e) {
    mostrar(`Não deu para abrir "${arquivo.name}":\n${e.message}`, true);
  }
});

// Novo projeto: área de blocos e palco vazios (pergunta antes se houver blocos).
document.getElementById('btn-novo').addEventListener('click', () => {
  if (!trocarBlocos({})) return;
  lista.querySelector('.ativo')?.classList.remove('ativo');
  banner.textContent = TEXTO_PADRAO;
  palco.tocar({ versao: 2, objetos: [] });
  saida.hidden = true;
});
