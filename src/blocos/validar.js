import Ajv from 'ajv';
import schema from '../../schema/ast.schema.json' with { type: 'json' };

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
