// Carrega o que a IA precisa do resto do projeto: definições dos blocos,
// exemplos e a validação pelo AST. src/ia importa de src/blocos, nunca o
// contrário: o núcleo (blocos + interpretador) não depende da IA.
import { definicoes } from '../blocos/definicoes.js';
import { workspaceParaAst } from '../blocos/workspace-para-ast.js';
import { validarAst } from '../blocos/validar.js';
import { exemplos } from './exemplos.js';

/**
 * Segunda barreira de validação: converte o workspace no AST com o mesmo
 * conversor do editor e valida com schema/ast.schema.json. Pega o que o
 * schema do workspace sozinho não pega (ex.: dois objetos com o mesmo nome).
 */
export function criarValidacaoAst() {
  return (workspace) => validarAst(workspaceParaAst(workspace)).erros.map((e) => `AST ${e}`);
}

export function carregarContexto() {
  return { definicoes, exemplos, validacaoExtra: criarValidacaoAst() };
}
