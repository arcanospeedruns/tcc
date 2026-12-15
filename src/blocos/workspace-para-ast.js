// Converte o JSON do workspace do Blockly
// (Blockly.serialization.workspaces.save) no AST de docs/ast.md.
// É uma função pura: não depende do Blockly nem do Three.js, então roda no
// navegador, no Node e nos testes.

export const VERSAO_AST = 1;

export class ErroConversao extends Error {}

const vec = (f, prefixo) => [f[`${prefixo}_X`], f[`${prefixo}_Y`], f[`${prefixo}_Z`]];

/** Lê uma pilha de blocos ligados por "next" e converte cada um. */
function sequencia(bloco) {
  const saida = [];
  for (let b = bloco; b; b = b.next?.block) saida.push(converterInstrucao(b));
  return saida;
}

const entrada = (b, nome) => sequencia(b.inputs?.[nome]?.block);

// mover, girar e escalar têm os mesmos campos
const transformacao = (tipo) => (f) => ({ tipo, para: vec(f, 'PARA'), duracao: f.DURACAO, suavizacao: f.SUAVIZACAO });

// Um conversor por tipo de bloco. Os testes conferem que todo bloco
// definido em definicoes.js tem conversor aqui, e vice-versa.
export const conversores = {
  anim_mover: transformacao('mover'),
  anim_arco: (f) => ({
    tipo: 'arco',
    para: vec(f, 'PARA'),
    altura: f.ALTURA,
    duracao: f.DURACAO,
    suavizacao: f.SUAVIZACAO,
  }),
  anim_girar: transformacao('girar'),
  anim_escalar: transformacao('escalar'),
  anim_esperar: (f) => ({ tipo: 'esperar', duracao: f.DURACAO }),
  anim_lancar: (f) => ({
    tipo: 'lancar',
    velocidade: vec(f, 'VELOCIDADE'),
    gravidade: f.GRAVIDADE,
    quique: f.QUIQUE,
    duracao: f.DURACAO,
  }),
  anim_olhar_para: (f) => ({ tipo: 'olhar_para', para: vec(f, 'PARA'), duracao: f.DURACAO, suavizacao: f.SUAVIZACAO }),
  anim_comprimir_esticar: (f) => ({ tipo: 'comprimir_esticar', fator: f.FATOR, eixo: f.EIXO, duracao: f.DURACAO }),
  anim_antecipacao: (f, b) => ({
    tipo: 'antecipacao',
    quantidade: f.QUANTIDADE,
    duracao: f.DURACAO,
    corpo: entrada(b, 'CORPO'),
  }),
  anim_continuidade: (f, b) => ({
    tipo: 'continuidade',
    quantidade: f.QUANTIDADE,
    oscilacoes: f.OSCILACOES,
    duracao: f.DURACAO,
    corpo: entrada(b, 'CORPO'),
  }),
  anim_exagero: (f, b) => ({ tipo: 'exagero', fator: f.FATOR, corpo: entrada(b, 'CORPO') }),
  anim_timing: (f, b) => ({ tipo: 'timing', fator: f.FATOR, corpo: entrada(b, 'CORPO') }),
  anim_repetir: (f, b) => ({ tipo: 'repetir', vezes: f.VEZES, corpo: entrada(b, 'CORPO') }),
  anim_em_paralelo: (_f, b) => ({ tipo: 'em_paralelo', ramos: [entrada(b, 'RAMO_1'), entrada(b, 'RAMO_2')] }),
};

function converterInstrucao(bloco) {
  const conversor = conversores[bloco.type];
  if (!conversor) throw new ErroConversao(`Bloco desconhecido: ${bloco.type}`);
  return conversor(bloco.fields ?? {}, bloco);
}

function converterObjeto(b) {
  const f = b.fields ?? {};
  return {
    id: f.ID,
    forma: f.FORMA,
    cor: f.COR,
    posicao: vec(f, 'POSICAO'),
    rotacao: [0, 0, 0],
    escala: [1, 1, 1],
    sequencia: entrada(b, 'SEQUENCIA'),
  };
}

/**
 * @param {object} workspaceJson saída de Blockly.serialization.workspaces.save
 * @returns {object} AST (docs/ast.md)
 *
 * Só blocos "objeto" soltos no workspace viram objetos. Instruções soltas,
 * fora de um objeto, são ignoradas (como no Scratch, bloco solto não roda).
 */
export function workspaceParaAst(workspaceJson) {
  const topo = workspaceJson?.blocks?.blocks ?? [];
  const objetos = topo.filter((b) => b.type === 'anim_objeto').map(converterObjeto);

  objetos.forEach((o, i) => {
    if (objetos.findIndex((p) => p.id === o.id) !== i) throw new ErroConversao(`Dois objetos com o mesmo nome: "${o.id}"`);
  });
  const cameras = topo.filter((b) => b.type === 'anim_camera');
  if (cameras.length > 1) throw new ErroConversao('Só pode haver um bloco câmera');
  if (!cameras.length) return { versao: VERSAO_AST, objetos };
  const f = cameras[0].fields ?? {};
  const camera = { posicao: vec(f, 'POSICAO'), olhar: vec(f, 'OLHAR'), sequencia: entrada(cameras[0], 'SEQUENCIA') };
  return { versao: VERSAO_AST, objetos, camera };
}
