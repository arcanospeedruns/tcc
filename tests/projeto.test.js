import { describe, it, expect, beforeAll } from 'vitest';
import * as Blockly from 'blockly';
import { readdirSync, readFileSync } from 'node:fs';
import { registrarBlocos, workspaceParaAst } from '../src/blocos/index.js';
import { lerProjeto, guardar, recuperar, CHAVE } from '../src/projeto.js';

let tipos;
beforeAll(() => {
  registrarBlocos(Blockly);
  tipos = Object.keys(Blockly.Blocks);
});

/** Imita o localStorage do navegador. */
function armazenamentoFalso() {
  const dados = new Map();
  return { getItem: (k) => dados.get(k) ?? null, setItem: (k, v) => dados.set(k, String(v)) };
}

const exemplos = readdirSync('exemplos').filter((f) => f.endsWith('.workspace.json'));

describe('abrir arquivo', () => {
  it.each(exemplos)('aceita o exemplo %s', (arquivo) => {
    const texto = readFileSync(`exemplos/${arquivo}`, 'utf8');
    expect(lerProjeto(texto, tipos)).toEqual(JSON.parse(texto));
  });

  it('aceita o projeto vazio (o Blockly salva {} quando não há blocos)', () => {
    expect(lerProjeto('{}', tipos)).toEqual({});
  });

  it('recusa arquivo que não é JSON', () => {
    expect(() => lerProjeto('isto não é json', tipos)).toThrow(/não é um JSON válido/);
  });

  it.each(['[]', '42', 'null', '{"blocks": {"blocks": "x"}}', '{"blocks": 1}'])('recusa JSON sem blocos: %s', (texto) => {
    expect(() => lerProjeto(texto, tipos)).toThrow(/não tem blocos do Animablocos/);
  });

  it('recusa blocos desconhecidos e diz quais são, inclusive encaixados', () => {
    const texto = JSON.stringify({
      blocks: { languageVersion: 0, blocks: [{ type: 'anim_objeto', inputs: { SEQUENCIA: { block: { type: 'voar' } } } }] },
    });
    expect(() => lerProjeto(texto, tipos)).toThrow('blocos que o Animablocos não conhece: voar.');
  });
});

describe('salvar e abrir de novo', () => {
  it.each(exemplos)('%s volta igual (mesmo AST)', (arquivo) => {
    const ws = new Blockly.Workspace();
    Blockly.serialization.workspaces.load(JSON.parse(readFileSync(`exemplos/${arquivo}`, 'utf8')), ws);
    const salvo = Blockly.serialization.workspaces.save(ws);
    const texto = JSON.stringify(salvo, null, 2); // o que vai para o arquivo baixado

    const ws2 = new Blockly.Workspace();
    Blockly.serialization.workspaces.load(lerProjeto(texto, tipos), ws2);
    expect(workspaceParaAst(Blockly.serialization.workspaces.save(ws2))).toEqual(workspaceParaAst(salvo));
    ws.dispose();
    ws2.dispose();
  });
});

describe('salvamento automático no navegador', () => {
  it('sem nada guardado, não restaura nada', () => {
    expect(recuperar(armazenamentoFalso(), tipos)).toBeNull();
  });

  it('guarda e recupera o mesmo projeto', () => {
    const arm = armazenamentoFalso();
    const estado = JSON.parse(readFileSync('exemplos/bola-quicando.workspace.json', 'utf8'));
    guardar(arm, estado);
    expect(recuperar(arm, tipos)).toEqual(estado);
  });

  it('ignora um guardado estragado em vez de quebrar o editor', () => {
    const arm = armazenamentoFalso();
    arm.setItem(CHAVE, '{"blocks": {"blocks": [{"type": "sumiu"}]}}');
    expect(recuperar(arm, tipos)).toBeNull();
  });
});
