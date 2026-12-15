// Validação da AST antes de interpretar.
// Devolve uma lista de erros { caminho, mensagem } em português.
// O schema formal fica em schema/ast.schema.json (Ajv); esta checagem é a
// mínima para o interpretador nunca executar algo malformado, sem dependências.

export class ErroAST extends Error {
  constructor(erros) {
    super('AST inválida:\n' + erros.map((e) => `  - ${e.caminho}: ${e.mensagem}`).join('\n'));
    this.name = 'ErroAST';
    this.erros = erros;
  }
}

const SUAVIZACOES = ['linear', 'entrada', 'saida', 'entrada_saida'];
const EIXOS = ['x', 'y', 'z'];
const COM_CORPO = ['antecipacao', 'continuidade', 'exagero', 'timing', 'repetir'];

// Campos de cada tipo de instrução: [nome, regra, obrigatório]
const PASSOS = {
  mover: [['para', 'vec3', true], ['duracao', 'positivo', true], ['suavizacao', 'suavizacao', false]],
  arco: [['para', 'vec3', true], ['altura', 'numero', true], ['duracao', 'positivo', true], ['suavizacao', 'suavizacao', false]],
  girar: [['para', 'vec3', true], ['duracao', 'positivo', true], ['suavizacao', 'suavizacao', false]],
  escalar: [['para', 'vec3Positivo', true], ['duracao', 'positivo', true], ['suavizacao', 'suavizacao', false]],
  esperar: [['duracao', 'naoNegativo', true]],
  comprimir_esticar: [['fator', 'positivo', true], ['eixo', 'eixo', false], ['duracao', 'positivo', true]],
  antecipacao: [['quantidade', 'fracao', true], ['duracao', 'positivo', true]],
  continuidade: [['quantidade', 'fracao', true], ['oscilacoes', 'inteiroPositivo', false], ['duracao', 'naoNegativo', true]],
  exagero: [['fator', 'positivo', true]],
  timing: [['fator', 'positivo', true]],
  em_paralelo: [],
  repetir: [['vezes', 'inteiroPositivo', true]],
};

const num = (v) => typeof v === 'number' && Number.isFinite(v);
const REGRAS = {
  numero: [num, 'deve ser um número'],
  positivo: [(v) => num(v) && v > 0, 'deve ser um número maior que 0'],
  naoNegativo: [(v) => num(v) && v >= 0, 'deve ser um número maior ou igual a 0'],
  fracao: [(v) => num(v) && v >= 0 && v <= 1, 'deve ser um número entre 0 e 1'],
  inteiroPositivo: [(v) => Number.isInteger(v) && v >= 1, 'deve ser um inteiro maior ou igual a 1'],
  vec3: [(v) => Array.isArray(v) && v.length === 3 && v.every(num), 'deve ser [x, y, z]'],
  vec3Positivo: [(v) => Array.isArray(v) && v.length === 3 && v.every((x) => num(x) && x > 0), 'deve ser [x, y, z] com valores maiores que 0'],
  eixo: [(v) => EIXOS.includes(v), 'deve ser "x", "y" ou "z"'],
  suavizacao: [(v) => SUAVIZACOES.includes(v), `deve ser um de: ${SUAVIZACOES.join(', ')}`],
};

export function validarAST(ast) {
  const erros = [];
  const erro = (caminho, mensagem) => erros.push({ caminho, mensagem });

  if (!ast || typeof ast !== 'object') return [{ caminho: '(raiz)', mensagem: 'a AST deve ser um objeto' }];
  if (ast.versao === undefined) erro('versao', 'campo obrigatório');
  if (!Array.isArray(ast.objetos)) {
    erro('objetos', 'deve ser uma lista');
    return erros;
  }

  const ids = new Set();
  ast.objetos.forEach((obj, i) => {
    const c = `objetos[${i}]`;
    if (!obj || typeof obj !== 'object') return erro(c, 'deve ser um objeto');
    if (typeof obj.id !== 'string' || !obj.id) erro(`${c}.id`, 'deve ser um texto não vazio');
    else if (ids.has(obj.id)) erro(`${c}.id`, `id repetido: "${obj.id}"`);
    else ids.add(obj.id);
    if (obj.posicao !== undefined && !REGRAS.vec3[0](obj.posicao)) erro(`${c}.posicao`, REGRAS.vec3[1]);
    if (obj.rotacao !== undefined && !REGRAS.vec3[0](obj.rotacao)) erro(`${c}.rotacao`, REGRAS.vec3[1]);
    if (obj.escala !== undefined && !REGRAS.vec3Positivo[0](obj.escala)) erro(`${c}.escala`, REGRAS.vec3Positivo[1]);
    if (obj.sequencia !== undefined && !Array.isArray(obj.sequencia)) erro(`${c}.sequencia`, 'deve ser uma lista');
    else validarPassos(obj.sequencia ?? [], `${c}.sequencia`, erro);
  });
  return erros;
}

function validarPassos(passos, caminho, erro) {
  passos.forEach((p, i) => {
    const c = `${caminho}[${i}]`;
    if (!p || typeof p !== 'object') return erro(c, 'deve ser um objeto');
    const campos = PASSOS[p.tipo];
    if (!campos) return erro(`${c}.tipo`, `tipo de instrução desconhecido: "${p.tipo}"`);
    for (const [nome, regra, obrigatorio] of campos) {
      if (p[nome] === undefined) {
        if (obrigatorio) erro(`${c}.${nome}`, 'campo obrigatório');
        continue;
      }
      const [ok, msg] = REGRAS[regra];
      if (!ok(p[nome])) erro(`${c}.${nome}`, msg);
    }
    if (COM_CORPO.includes(p.tipo)) {
      if (!Array.isArray(p.corpo)) erro(`${c}.corpo`, 'deve ser uma lista');
      else validarPassos(p.corpo, `${c}.corpo`, erro);
    }
    if (p.tipo === 'em_paralelo') {
      if (!Array.isArray(p.ramos) || p.ramos.length < 2 || !p.ramos.every(Array.isArray)) erro(`${c}.ramos`, 'deve ser uma lista com 2 ou mais sequências');
      else p.ramos.forEach((r, k) => validarPassos(r, `${c}.ramos[${k}]`, erro));
    }
  });
}
