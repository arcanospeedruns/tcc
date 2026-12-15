// Pedido em texto -> IA -> JSON do workspace -> validação -> (correção) -> resultado.
//
// Este módulo é um ADD-ON: nada no editor nem no interpretador depende dele.
// A chave da API vem do ambiente (ANTHROPIC_API_KEY ou `ant auth login`);
// nunca coloque a chave no código.
import Anthropic from '@anthropic-ai/sdk';
import { criarValidador } from './validar.js';
import { montarPromptSistema, mensagemDeCorrecao } from './prompt.js';

export const MODELO_PADRAO = 'claude-opus-5-5';

/** Tira o JSON da resposta (bloco ```json ou o primeiro {...}). */
export function extrairJson(texto) {
  const cerca = texto.match(/```(?:json)?\s*\n([\s\S]*?)```/);
  const bruto = cerca
    ? cerca[1]
    : texto.slice(texto.indexOf('{'), texto.lastIndexOf('}') + 1);
  if (!bruto.trim()) throw new Error('nenhum JSON encontrado na resposta');
  return JSON.parse(bruto);
}

function textoDaResposta(resposta) {
  return resposta.content
    .filter((b) => b.type === 'text')
    .map((b) => b.text)
    .join('\n');
}

/**
 * @param {string} pedido texto do usuário, ex.: "uma bola quicando três vezes"
 * @param {object} opcoes
 * @param {Array<object>} opcoes.definicoes definições dos blocos (Blockly JSON)
 * @param {Array<{pedido: string, workspace: object}>} [opcoes.exemplos]
 * @param {number} [opcoes.maxTentativas=3] 1 = sem ciclo de correção
 * @param {object} [opcoes.cliente] cliente Anthropic (injetável nos testes)
 * @param {string} [opcoes.modelo]
 * @param {string} [opcoes.esforco='medium'] low | medium | high | xhigh | max
 * @param {boolean} [opcoes.fallback=true] usa o fallback do servidor em recusas
 * @param {(ws: object) => string[]} [opcoes.validacaoExtra] ex.: workspace -> AST + schema do AST
 */
export async function gerarBlocos(pedido, opcoes) {
  const {
    definicoes,
    exemplos = [],
    maxTentativas = 3,
    cliente = new Anthropic(),
    modelo = MODELO_PADRAO,
    esforco = 'medium',
    fallback = true,
    validacaoExtra,
  } = opcoes;

  const validar = criarValidador(definicoes, { validacaoExtra });
  const system = [
    {
      type: 'text',
      text: montarPromptSistema(definicoes, exemplos),
      // O catálogo e os exemplos se repetem em toda chamada: vale cachear.
      cache_control: { type: 'ephemeral' },
    },
  ];
  const messages = [{ role: 'user', content: pedido }];
  const tentativas = [];
  const uso = { input_tokens: 0, output_tokens: 0 };

  for (let n = 1; n <= maxTentativas; n++) {
    const params = {
      model: modelo,
      max_tokens: 16000,
      output_config: { effort: esforco },
      system,
      messages,
    };
    const resposta = fallback
      ? await cliente.beta.messages.create({
          ...params,
          betas: ['server-side-fallback-2026-07-01'],
          fallbacks: 'default',
        })
      : await cliente.messages.create(params);

    uso.input_tokens += resposta.usage?.input_tokens ?? 0;
    uso.output_tokens += resposta.usage?.output_tokens ?? 0;

    if (resposta.stop_reason === 'refusal') {
      tentativas.push({ n, ok: false, erros: ['a IA recusou o pedido'] });
      break;
    }
    const texto = textoDaResposta(resposta);
    let workspace = null;
    let erros;
    if (resposta.stop_reason === 'max_tokens') {
      erros = ['resposta cortada por limite de tokens'];
    } else {
      try {
        workspace = extrairJson(texto);
        ({ erros } = validar(workspace));
      } catch (e) {
        erros = [`JSON inválido: ${e.message}`];
      }
    }
    tentativas.push({ n, ok: erros.length === 0, erros, bytes: Buffer.byteLength(texto) });
    if (erros.length === 0) {
      return { ok: true, workspace, tentativas, uso };
    }
    // Ciclo de correção: devolve a resposta inteira (inclui blocos de
    // raciocínio) e os erros, e pede uma nova versão.
    messages.push({ role: 'assistant', content: resposta.content });
    messages.push({ role: 'user', content: mensagemDeCorrecao(erros) });
  }
  return { ok: false, workspace: null, tentativas, uso };
}
