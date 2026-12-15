import { describe, it, expect, beforeAll } from 'vitest';
import * as Blockly from 'blockly';
import { definicoes, toolbox, registrarBlocos, workspaceParaAst, ErroConversao } from '../src/blocos/index.js';
import { validarAst } from './validar-schema.js';
import { conversores } from '../src/blocos/workspace-para-ast.js';
import { readdirSync, readFileSync } from 'node:fs';
import { validarAST } from '../src/interpretador/validar.js';
import exemploWorkspace from '../exemplos/bola-quicando.workspace.json';
import exemploAst from '../exemplos/bola-quicando.ast.json';

const tiposDefinidos = definicoes.map((d) => d.type);
const tiposNaToolbox = toolbox.contents.flatMap((c) => c.contents.map((b) => b.type));
const TOPO = ['anim_objeto', 'anim_camera']; // blocos que ficam soltos no workspace
const tiposInstrucao = tiposDefinidos.filter((t) => !TOPO.includes(t));

beforeAll(() => registrarBlocos(Blockly));

describe('definições dos blocos', () => {
  it('não têm tipos repetidos', () => {
    expect(new Set(tiposDefinidos).size).toBe(tiposDefinidos.length);
  });

  it('todo bloco está na toolbox e toda entrada da toolbox existe', () => {
    expect([...tiposNaToolbox].sort()).toEqual([...tiposDefinidos].sort());
  });

  it('todo bloco de instrução tem conversor para o AST, e vice-versa', () => {
    expect(Object.keys(conversores).sort()).toEqual([...tiposInstrucao].sort());
  });

  it('todo bloco tem tooltip', () => {
    for (const d of definicoes) expect(d.tooltip, d.type).toBeTruthy();
  });

  it('cada bloco pode ser criado num workspace headless do Blockly', () => {
    const ws = new Blockly.Workspace();
    for (const tipo of tiposDefinidos) expect(ws.newBlock(tipo).type).toBe(tipo);
    ws.dispose();
  });

  it('blocos novos (valores padrão) geram um AST válido', () => {
    const ws = new Blockly.Workspace();
    const objeto = ws.newBlock('anim_objeto');
    let anterior = null;
    for (const tipo of tiposInstrucao) {
      const b = ws.newBlock(tipo);
      const conexao = anterior ? anterior.nextConnection : objeto.getInput('SEQUENCIA').connection;
      conexao.connect(b.previousConnection);
      anterior = b;
    }
    const ast = workspaceParaAst(Blockly.serialization.workspaces.save(ws));
    expect(validarAst(ast)).toEqual({ valido: true, erros: [] });
    expect(ast.objetos[0].sequencia).toHaveLength(tiposInstrucao.length);
    ws.dispose();
  });
});

describe('workspace -> AST', () => {
  it('converte o exemplo da bola quicando no AST esperado', () => {
    expect(workspaceParaAst(exemploWorkspace)).toEqual(exemploAst);
  });

  it('o AST do exemplo passa no schema', () => {
    expect(validarAst(exemploAst)).toEqual({ valido: true, erros: [] });
  });

  it('o exemplo sobrevive a carregar e salvar no Blockly (ida e volta)', () => {
    const ws = new Blockly.Workspace();
    Blockly.serialization.workspaces.load(exemploWorkspace, ws);
    const salvo = Blockly.serialization.workspaces.save(ws);
    expect(workspaceParaAst(salvo)).toEqual(exemploAst);
    ws.dispose();
  });

  it('workspace vazio vira AST sem objetos', () => {
    expect(workspaceParaAst({})).toEqual({ versao: 2, objetos: [] });
  });

  it('ignora instruções soltas fora de um objeto', () => {
    const ws = { blocks: { blocks: [{ type: 'anim_esperar', fields: { DURACAO: 1 } }] } };
    expect(workspaceParaAst(ws).objetos).toEqual([]);
  });

  it('rejeita bloco desconhecido', () => {
    const ws = {
      blocks: {
        blocks: [
          {
            type: 'anim_objeto',
            fields: { ID: 'a', FORMA: 'cubo', COR: '#ffffff', POSICAO_X: 0, POSICAO_Y: 0, POSICAO_Z: 0 },
            inputs: { SEQUENCIA: { block: { type: 'anim_teletransportar' } } },
          },
        ],
      },
    };
    expect(() => workspaceParaAst(ws)).toThrow(ErroConversao);
  });

  it('rejeita dois objetos com o mesmo nome', () => {
    const obj = exemploWorkspace.blocks.blocks[0];
    expect(() => workspaceParaAst({ blocks: { blocks: [obj, obj] } })).toThrow(/mesmo nome/);
  });
});

describe('schema do AST', () => {
  const com = (instrucao) => ({ ...exemploAst, objetos: [{ ...exemploAst.objetos[0], sequencia: [instrucao] }] });

  it.each([
    ['duração negativa', { tipo: 'esperar', duracao: -1 }],
    ['tipo desconhecido', { tipo: 'voar', duracao: 1 }],
    ['suavização inválida', { tipo: 'mover', para: [0, 0], duracao: 1, suavizacao: 'rapido' }],
    ['vetor com 3 posições', { tipo: 'mover', para: [0, 0, 0], duracao: 1, suavizacao: 'linear' }],
    ['campo a mais', { tipo: 'esperar', duracao: 1, extra: true }],
    ['repetir sem corpo', { tipo: 'repetir', vezes: 2 }],
    ['em_paralelo com 1 ramo', { tipo: 'em_paralelo', ramos: [[]] }],
    ['erro aninhado', { tipo: 'timing', fator: 2, corpo: [{ tipo: 'esperar', duracao: 0 }] }],
  ])('rejeita %s', (_nome, instrucao) => {
    const r = validarAst(com(instrucao));
    expect(r.valido).toBe(false);
    expect(r.erros.length).toBeGreaterThan(0);
  });

  it('rejeita versão diferente de 2', () => {
    expect(validarAst({ versao: 1, objetos: [] }).valido).toBe(false);
  });
});

describe('exemplos/ (todos)', () => {
  const nomes = readdirSync(new URL('../exemplos/', import.meta.url)).filter((f) => f.endsWith('.workspace.json')).map((f) => f.replace('.workspace.json', ''));
  const ler = (arquivo) => JSON.parse(readFileSync(new URL(`../exemplos/${arquivo}`, import.meta.url), 'utf8'));

  it.each(nomes)('%s: workspace -> AST igual ao .ast.json, válido no schema e no interpretador', (nome) => {
    const ast = workspaceParaAst(ler(`${nome}.workspace.json`));
    expect(ast).toEqual(ler(`${nome}.ast.json`));
    expect(validarAst(ast)).toEqual({ valido: true, erros: [] });
    expect(validarAST(ast)).toEqual([]);
    const ws = new Blockly.Workspace();
    Blockly.serialization.workspaces.load(ler(`${nome}.workspace.json`), ws);
    expect(workspaceParaAst(Blockly.serialization.workspaces.save(ws))).toEqual(ast);
    ws.dispose();
  });
});
