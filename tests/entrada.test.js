// Testes adversariais das fases de entrada: blocos -> workspace-para-ast -> validar.js.
// Cada teste reproduz uma falha encontrada tentando quebrar o interpretador.
import { describe, it, expect, beforeAll } from 'vitest';
import * as Blockly from 'blockly';
import { registrarBlocos, workspaceParaAst, ErroConversao } from '../src/blocos/index.js';
import { validarAST } from '../src/interpretador/validar.js';

const objeto = (sequencia, extra = {}) => ({ id: 'bola', forma: 'circulo', cor: '#e74c3c', posicao: [0, 0], sequencia, ...extra });
const ast = (sequencia, extra) => ({ versao: 2, objetos: [objeto(sequencia, extra)] });
const caminhos = (a) => validarAST(a).map((e) => e.caminho);
const repetir = (vezes, corpo) => ({ tipo: 'repetir', vezes, corpo });
const mover = { tipo: 'mover', para: [10, 0], duracao: 1 };

beforeAll(() => registrarBlocos(Blockly));

describe('validar.js', () => {
  it('tipo com nome de propriedade do JavaScript vira erro, não exceção', () => {
    for (const tipo of ['toString', 'constructor', '__proto__', 'hasOwnProperty']) {
      expect(caminhos(ast([{ tipo }]))).toEqual(['objetos[0].sequencia[0].tipo']);
    }
  });

  it('forma e cor inválidas são recusadas (o palco não sabe desenhar)', () => {
    expect(caminhos(ast([], { forma: 'hexagono', cor: 'azul' }))).toEqual(['objetos[0].forma', 'objetos[0].cor']);
    expect(caminhos(ast([], { forma: undefined, cor: undefined }))).toEqual(['objetos[0].forma', 'objetos[0].cor']);
  });

  it('versão diferente de 2 é recusada (v1 era 3D, outra unidade)', () => {
    for (const versao of [1, '2', undefined, null]) expect(caminhos({ versao, objetos: [] })).toEqual(['versao']);
  });

  it('repetir dentro de repetir acima do limite é recusado em vez de travar', () => {
    // 4 blocos "repetir 100" (valor máximo no editor) = 100 milhões de passos
    const enorme = repetir(100, [repetir(100, [repetir(100, [repetir(100, [mover])])])]);
    const erros = validarAST(ast([enorme]));
    expect(erros).toHaveLength(1);
    expect(erros[0].caminho).toBe('objetos[0].sequencia');
    expect(erros[0].mensagem).toMatch(/grande demais/);
    // dois níveis (10 mil passos) continuam valendo
    expect(validarAST(ast([repetir(100, [repetir(100, [mover])])]))).toEqual([]);
  });

  it('lançar longo dentro de repetir conta 60 passos por segundo', () => {
    const lancar = { tipo: 'lancar', velocidade: [0, 100], gravidade: 980, quique: 0.5, duracao: 60 };
    expect(caminhos(ast([repetir(100, [lancar])]))).toEqual(['objetos[0].sequencia']);
  });

  it('o limite também vale para a câmera', () => {
    const a = { versao: 2, objetos: [], camera: { posicao: [0, 0], zoom: 1, sequencia: [repetir(1000, [repetir(1000, [mover])])] } };
    expect(caminhos(a)).toEqual(['camera.sequencia']);
  });

  it('valores estranhos nos campos viram erro com caminho', () => {
    const passos = [
      { tipo: 'mover', para: [NaN, 0], duracao: 1 },
      { tipo: 'mover', para: [0, 0], duracao: -1 },
      { tipo: 'mover', para: [0, 0], duracao: Infinity },
      { tipo: 'repetir', vezes: 0, corpo: [] },
      { tipo: 'repetir', vezes: 2.5, corpo: [] },
      { tipo: 'em_paralelo', ramos: [[]] },
      { tipo: 'escalar', para: [0, 1], duracao: 1 },
      { tipo: 'zoom', para: 2, duracao: 1 },
    ];
    expect(validarAST(ast(passos))).toHaveLength(passos.length);
  });
});

describe('workspace-para-ast', () => {
  const ws = (blocos) => ({ blocks: { languageVersion: 0, blocks: blocos } });
  const blocoObjeto = (seq) => ({ type: 'anim_objeto', fields: { ID: 'bola', FORMA: 'circulo', COR: '#e74c3c', POSICAO_X: 0, POSICAO_Y: 0 }, inputs: { SEQUENCIA: { block: seq } } });
  const blocoMover = (x, extra = {}) => ({ type: 'anim_mover', fields: { PARA_X: x, PARA_Y: 0, DURACAO: 1, SUAVIZACAO: 'linear' }, ...extra });

  it('bloco desativado não roda (como no Scratch), nem o que está dentro dele', () => {
    const segundo = blocoMover(2);
    const primeiro = blocoMover(1, { disabledReasons: ['MANUALLY_DISABLED'], next: { block: segundo } });
    expect(workspaceParaAst(ws([blocoObjeto(primeiro)])).objetos[0].sequencia.map((p) => p.para[0])).toEqual([2]);
    expect(workspaceParaAst(ws([{ ...blocoObjeto(null), enabled: false }])).objetos).toEqual([]);
  });

  it('bloco desativado no editor real do Blockly some do AST', () => {
    const w = new Blockly.Workspace();
    const o = w.newBlock('anim_objeto');
    const m = w.newBlock('anim_mover');
    o.getInput('SEQUENCIA').connection.connect(m.previousConnection);
    m.setDisabledReason(true, 'MANUALLY_DISABLED');
    expect(workspaceParaAst(Blockly.serialization.workspaces.save(w)).objetos[0].sequencia).toEqual([]);
    w.dispose();
  });

  it('tipo de bloco com nome de propriedade do JavaScript é bloco desconhecido', () => {
    for (const type of ['constructor', 'toString', '__proto__']) {
      expect(() => workspaceParaAst(ws([blocoObjeto({ type })]))).toThrow(ErroConversao);
    }
  });

  it('arquivo de projeto com blocks.blocks que não é lista dá erro legível', () => {
    expect(() => workspaceParaAst({ blocks: { blocks: {} } })).toThrow(ErroConversao);
  });

  it('o Blockly corrige valores fora do limite ao carregar um projeto', () => {
    const w = new Blockly.Workspace();
    const rep = { type: 'anim_repetir', fields: { VEZES: 1e9 } };
    Blockly.serialization.workspaces.load(ws([{ ...blocoObjeto(rep), fields: { ID: 'a', FORMA: 'hexagono', COR: '#e74c3c', POSICAO_X: 99999, POSICAO_Y: 0 } }]), w);
    const o = workspaceParaAst(Blockly.serialization.workspaces.save(w)).objetos[0];
    expect([o.forma, o.posicao[0], o.sequencia[0].vezes]).toEqual(['circulo', 1000, 100]);
    w.dispose();
  });
});
