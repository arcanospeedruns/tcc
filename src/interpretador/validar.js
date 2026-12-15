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

import { SUAVIZACOES as CURVAS } from './suavizacao.js';

const SUAVIZACOES = Object.keys(CURVAS);
const EIXOS = ['x', 'y', 'z'];
const COM_CORPO = ['antecipacao', 'continuidade', 'exagero', 'timing', 'repetir'];
// Encenação: a câmera só se move, olha e espera (deformar a câmera não faz sentido).
const SO_CAMERA = ['olhar_para'];
const NA_CAMERA = ['mover', 'arco', 'esperar', 'olhar_para', 'timing', 'repetir', 'em_paralelo'];

// Campos de cada tipo de instrução: [nome, regra, obrigatório]
const PASSOS = {
  mover: [['para', 'vec3', true], ['duracao', 'positivo', true], ['suavizacao', 'suavizacao', false]],
  arco: [['para', 'vec3', true], ['altura', 'numero', true], ['duracao', 'positivo', true], ['suavizacao', 'suavizacao', false]],
  girar: [['para', 'vec3', true], ['duracao', 'positivo', true], ['suavizacao', 'suavizacao', false]],
  escalar: [['para', 'vec3Positivo', true], ['duracao', 'positivo', true], ['suavizacao', 'suavizacao', false]],
  esperar: [['duracao', 'naoNegativo', true]],
  lancar: [['velocidade', 'vec3', true], ['gravidade', 'naoNegativo', true], ['quique', 'fracao', true], ['duracao', 'positivo', true]],
  olhar_para: [['para', 'vec3', true], ['duracao', 'positivo', true], ['suavizacao', 'suavizacao', false]],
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
    for (const [nome, regra] of [['posicao', 'vec3'], ['rotacao', 'vec3'], ['escala', 'vec3Positivo']]) {
      if (obj[nome] !== undefined && !REGRAS[regra][0](obj[nome])) erro(`${c}.${nome}`, REGRAS[regra][1]);
    }
    if (obj.sequencia !== undefined && !Array.isArray(obj.sequencia)) erro(`${c}.sequencia`, 'deve ser uma lista');
    else validarPassos(obj.sequencia ?? [], `${c}.sequencia`, erro, (t) => !SO_CAMERA.includes(t));
  });

  const cam = ast.camera;
  if (cam !== undefined) {
    if (!cam || typeof cam !== 'object') return [...erros, { caminho: 'camera', mensagem: 'deve ser um objeto' }];
    for (const nome of ['posicao', 'olhar']) if (!REGRAS.vec3[0](cam[nome])) erro(`camera.${nome}`, REGRAS.vec3[1]);
    if (!Array.isArray(cam.sequencia)) erro('camera.sequencia', 'deve ser uma lista');
    else validarPassos(cam.sequencia, 'camera.sequencia', erro, (t) => NA_CAMERA.includes(t));
  }
  return erros;
}

function validarPassos(passos, caminho, erro, permitido) {
  passos.forEach((p, i) => {
    const c = `${caminho}[${i}]`;
    if (!p || typeof p !== 'object') return erro(c, 'deve ser um objeto');
    const campos = PASSOS[p.tipo];
    if (!campos) return erro(`${c}.tipo`, `tipo de instrução desconhecido: "${p.tipo}"`);
    if (!permitido(p.tipo)) return erro(`${c}.tipo`, `"${p.tipo}" não pode ser usado ${caminho.startsWith('camera') ? 'na câmera' : 'num objeto (só na câmera)'}`);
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
      else validarPassos(p.corpo, `${c}.corpo`, erro, permitido);
    }
    if (p.tipo === 'em_paralelo') {
      if (!Array.isArray(p.ramos) || p.ramos.length < 2 || !p.ramos.every(Array.isArray)) erro(`${c}.ramos`, 'deve ser uma lista com 2 ou mais sequências');
      else p.ramos.forEach((r, k) => validarPassos(r, `${c}.ramos[${k}]`, erro, permitido));
    }
  });
}
