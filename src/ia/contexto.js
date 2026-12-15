// Carrega o que a IA precisa do resto do projeto: definições dos blocos,
// exemplos e a validação pelo AST. src/ia importa de src/blocos, nunca o
// contrário: o núcleo (blocos + interpretador) não depende da IA.
import { readFileSync } from 'node:fs';
import Ajv from 'ajv';
import { definicoes } from '../blocos/definicoes.js';
import { workspaceParaAst } from '../blocos/workspace-para-ast.js';
import { exemplos } from './exemplos.js';

/**
 * Segunda barreira de validação: converte o workspace no AST com o mesmo
 * conversor do editor e valida com schema/ast.schema.json. Pega o que o
 * schema do workspace sozinho não pega (ex.: dois objetos com o mesmo nome).
 *
 * O schema é lido com fs (e não com `import ... from '*.json'`, como faz
 * src/blocos/validar.js) porque esse import só funciona dentro do Vite.
 */
export function criarValidacaoAst() {
  const schema = JSON.parse(
    readFileSync(new URL('../../schema/ast.schema.json', import.meta.url), 'utf8'),
  );
  const validar = new Ajv({ allErrors: true, strict: false }).compile(schema);
  return (workspace) => {
    const ast = workspaceParaAst(workspace);
    if (validar(ast)) return [];
    return validar.errors.map((e) => `AST ${e.instancePath || '(raiz)'}: ${e.message}`);
  };
}

export function carregarContexto() {
  return { definicoes, exemplos, validacaoExtra: criarValidacaoAst() };
}
