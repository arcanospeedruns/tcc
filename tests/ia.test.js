// Testes do add-on de IA (src/ia). Não chamam a API: usam um cliente falso.
import { describe, it, expect } from 'vitest';
import { definicoes } from '../src/blocos/definicoes.js';
import { gerarSchemaWorkspace, descreverBlocos } from '../src/ia/gerar-schema.js';
import { criarValidador } from '../src/ia/validar.js';
import { gerarBlocos, extrairJson } from '../src/ia/gerar-blocos.js';
import { montarPromptSistema } from '../src/ia/prompt.js';
import { criarValidacaoAst } from '../src/ia/contexto.js';
import { exemplos } from '../src/ia/exemplos.js';

const validar = criarValidador(definicoes, { validacaoExtra: criarValidacaoAst() });

function objeto(sequencia, campos = {}) {
  return {
    type: 'anim_objeto',
    fields: { ID: 'bola', FORMA: 'esfera', COR: '#e74c3c', POSICAO_X: 0, POSICAO_Y: 0, POSICAO_Z: 0, ...campos },
    inputs: sequencia ? { SEQUENCIA: { block: sequencia } } : {},
  };
}
const ws = (...topo) => ({ blocks: { languageVersion: 0, blocks: topo } });
const repetir = (vezes, corpo) => ({ type: 'anim_repetir', fields: { VEZES: vezes }, inputs: { CORPO: { block: corpo } } });
const esperar = (d = 0.5) => ({ type: 'anim_esperar', fields: { DURACAO: d } });

describe('schema gerado das definições', () => {
  it('tem uma entrada por bloco', () => {
    const s = gerarSchemaWorkspace(definicoes);
    for (const d of definicoes) expect(s.definitions[`bloco_${d.type}`]).toBeTruthy();
  });

  it('todos os exemplos do prompt passam na validação (schema + AST)', () => {
    for (const e of exemplos) expect(validar(e.workspace)).toEqual({ ok: true, erros: [] });
  });

  it('aponta bloco inexistente, dropdown errado e número fora da faixa', () => {
    const r = validar(
      ws(objeto(repetir(0, { type: 'anim_teleportar', fields: {} })), objeto(null, { ID: 'b2', COR: 'azul' })),
    );
    expect(r.ok).toBe(false);
    const t = r.erros.join('\n');
    expect(t).toMatch(/VEZES/);
    expect(t).toMatch(/tipo de bloco inexistente/);
    expect(t).toMatch(/COR.*#3498db/);
  });

  it('não aceita instrução solta no topo nem objeto dentro de objeto', () => {
    expect(validar(ws(esperar())).ok).toBe(false);
    expect(validar(ws(objeto(objeto(null)))).ok).toBe(false);
  });

  it('não aceita campo faltando nem propriedade inventada', () => {
    const b = objeto(esperar());
    delete b.fields.FORMA;
    b.cor = 'azul';
    const t = validar(ws(b)).erros.join('\n');
    expect(t).toMatch(/"FORMA"/);
    expect(t).toMatch(/"cor"/);
  });

  it('a validação pelo AST pega nomes de objeto repetidos', () => {
    const r = validar(ws(objeto(esperar()), objeto(esperar())));
    expect(r.ok).toBe(false);
    expect(r.erros[0]).toMatch(/mesmo nome/);
  });
});

describe('prompt', () => {
  it('lista os blocos, os valores dos dropdowns e os exemplos', () => {
    const p = montarPromptSistema(definicoes, exemplos);
    for (const d of definicoes) expect(p).toContain(d.type);
    expect(p).toContain('#3498db = azul');
    expect(p).toContain(exemplos[1].pedido);
    expect(descreverBlocos(definicoes)).toContain('só no topo');
  });

  it('extrairJson aceita cerca ```json e texto solto', () => {
    expect(extrairJson('ok\n```json\n{"a":1}\n```')).toEqual({ a: 1 });
    expect(extrairJson('aqui: {"a":2} fim')).toEqual({ a: 2 });
    expect(() => extrairJson('sem json')).toThrow();
  });
});

/** Cliente falso: devolve os textos em ordem e guarda as chamadas. */
function clienteFalso(textos) {
  const chamadas = [];
  const create = async (params) => {
    chamadas.push(structuredClone(params));
    return {
      stop_reason: 'end_turn',
      content: [{ type: 'text', text: textos[chamadas.length - 1] }],
      usage: { input_tokens: 100, output_tokens: 50 },
    };
  };
  return { chamadas, messages: { create }, beta: { messages: { create } } };
}
const emJson = (o) => '```json\n' + JSON.stringify(o) + '\n```';
const opcoes = (cliente, extra = {}) => ({
  definicoes,
  exemplos,
  cliente,
  validacaoExtra: criarValidacaoAst(),
  ...extra,
});

describe('ciclo de correção', () => {
  it('erra na 1ª, recebe os erros e acerta na 2ª', async () => {
    const cliente = clienteFalso([emJson(ws(objeto(repetir('três', esperar())))), emJson(ws(objeto(repetir(3, esperar()))))]);
    const r = await gerarBlocos('bola parada 3 vezes', opcoes(cliente));
    expect(r.ok).toBe(true);
    expect(r.tentativas.map((t) => t.ok)).toEqual([false, true]);
    expect(r.uso).toEqual({ input_tokens: 200, output_tokens: 100 });
    expect(cliente.chamadas[1].messages.at(-1).content).toMatch(/VEZES/);
    // o prompt de sistema é cacheado
    expect(cliente.chamadas[0].system[0].cache_control).toEqual({ type: 'ephemeral' });
  });

  it('desiste depois de maxTentativas', async () => {
    const cliente = clienteFalso(['nada', 'nada']);
    const r = await gerarBlocos('x', opcoes(cliente, { maxTentativas: 2, fallback: false }));
    expect(r.ok).toBe(false);
    expect(cliente.chamadas).toHaveLength(2);
  });

  it('recusa encerra sem tentar de novo', async () => {
    const cliente = clienteFalso([]);
    cliente.beta.messages.create = async () => ({ stop_reason: 'refusal', content: [], usage: {} });
    const r = await gerarBlocos('x', opcoes(cliente));
    expect(r.ok).toBe(false);
    expect(r.tentativas).toHaveLength(1);
  });
});
