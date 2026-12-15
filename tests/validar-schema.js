// Só para os testes: confere o AST contra o schema formal (schema/ast.schema.json).
// O editor e o interpretador usam o validador próprio (src/interpretador/validar.js).
import Ajv from 'ajv';
import schema from '../schema/ast.schema.json';

const ajv = new Ajv({ allErrors: true });
const validarSchema = ajv.compile(schema);

/**
 * Valida um AST contra schema/ast.schema.json.
 * @returns {{ valido: boolean, erros: string[] }}
 */
export function validarAst(ast) {
  const valido = validarSchema(ast);
  const erros = valido ? [] : validarSchema.errors.map((e) => `${e.instancePath || '/'} ${e.message}`);
  return { valido, erros };
}
