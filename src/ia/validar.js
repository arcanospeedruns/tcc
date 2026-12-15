// Validação da saída da IA contra o schema gerado das definições.
import Ajv from 'ajv';
import { gerarSchemaWorkspace } from './gerar-schema.js';

/**
 * Cria um validador para um conjunto de definições.
 * @param {Array<object>} definicoes
 * @param {object} [opcoes]
 * @param {(workspace: object) => string[]} [opcoes.validacaoExtra]
 *   checagem adicional (ex.: converter para AST e validar com ast.schema.json).
 *   Recebe o workspace já válido no schema e devolve uma lista de erros.
 */
export function criarValidador(definicoes, opcoes = {}) {
  const schema = gerarSchemaWorkspace(definicoes);
  const ajv = new Ajv({ allErrors: true, discriminator: true, strict: false });
  const validarSchema = ajv.compile(schema);

  return function validar(workspace) {
    if (!validarSchema(workspace)) {
      return { ok: false, erros: formatarErros(validarSchema.errors) };
    }
    if (opcoes.validacaoExtra) {
      let erros;
      try {
        erros = opcoes.validacaoExtra(workspace) ?? [];
      } catch (e) {
        erros = [`falha ao converter para AST: ${e.message}`];
      }
      if (erros.length) return { ok: false, erros };
    }
    return { ok: true, erros: [] };
  };
}

/** Transforma os erros do Ajv em frases curtas, que voltam para a IA. */
export function formatarErros(erros = []) {
  const linhas = erros.map((e) => `${e.instancePath || '(raiz)'}: ${mensagem(e)}`);
  return [...new Set(linhas)]; // sem linhas repetidas
}

function mensagem(e) {
  switch (e.keyword) {
    case 'additionalProperties':
      return `propriedade não permitida "${e.params.additionalProperty}"`;
    case 'required':
      return `falta a propriedade obrigatória "${e.params.missingProperty}"`;
    case 'enum':
      return `valor inválido; use um de: ${e.params.allowedValues.join(', ')}`;
    case 'discriminator':
      return e.params.error === 'mapping'
        ? 'tipo de bloco inexistente ou que não pode ficar nesta posição'
        : 'campo "type" ausente ou inválido';
    case 'minimum':
    case 'maximum':
      return `número fora da faixa (${e.message})`;
    default:
      return e.message;
  }
}
