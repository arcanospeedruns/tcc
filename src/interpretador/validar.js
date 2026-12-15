// Validação da AST antes de interpretar.
// Devolve uma lista de erros { caminho, mensagem } em português.
// O schema formal fica em schema/ast.schema.json (Ajv); esta checagem é a
// mínima para o interpretador nunca executar algo malformado.

export class ErroAST extends Error {
  constructor(erros) {
    super('AST inválida:\n' + erros.map((e) => `  - ${e.caminho}: ${e.mensagem}`).join('\n'));
    this.name = 'ErroAST';
    this.erros = erros;
  }
}

import { SUAVIZACOES as CURVAS } from './suavizacao.js';

const SUAVIZACOES = Object.keys(CURVAS);
const EIXOS = ['x', 'y'];
const FORMAS = ['circulo', 'quadrado', 'triangulo'];
// Limite de passos depois de abrir os "repetir" (repetir dentro de repetir
// multiplica: 4 blocos "repetir 100" seriam 100 milhões e travariam o navegador).
const MAX_PASSOS = 100000;
const COM_CORPO = ['antecipacao', 'continuidade', 'exagero', 'timing', 'repetir'];
// Encenação: a câmera só se move, dá zoom e espera (deformar a câmera não faz sentido).
const SO_CAMERA = ['zoom'];
const NA_CAMERA = ['mover', 'arco', 'esperar', 'zoom', 'timing', 'repetir', 'em_paralelo'];

// Campos de cada tipo de instrução: [nome, regra, obrigatório]
const PASSOS = {
  mover: [['para', 'vec2', true], ['duracao', 'positivo', true], ['suavizacao', 'suavizacao', false]],
  arco: [['para', 'vec2', true], ['altura', 'numero', true], ['duracao', 'positivo', true], ['suavizacao', 'suavizacao', false]],
  girar: [['para', 'numero', true], ['duracao', 'positivo', true], ['suavizacao', 'suavizacao', false]],
  escalar: [['para', 'vec2Positivo', true], ['duracao', 'positivo', true], ['suavizacao', 'suavizacao', false]],
  esperar: [['duracao', 'naoNegativo', true]],
  lancar: [['velocidade', 'vec2', true], ['gravidade', 'naoNegativo', true], ['quique', 'fracao', true], ['duracao', 'positivo', true]],
  zoom: [['para', 'positivo', true], ['duracao', 'positivo', true], ['suavizacao', 'suavizacao', false]],
  comprimir_esticar: [['fator', 'positivo', true], ['eixo', 'eixo', false], ['duracao', 'positivo', true]],
  antecipacao: [['quantidade', 'fracao', true], ['duracao', 'positivo', true]],
  continuidade: [['quantidade', 'fracao', true], ['oscilacoes', 'inteiroPositivo', true], ['duracao', 'naoNegativo', true]],
  exagero: [['fator', 'positivo', true]],
  timing: [['fator', 'positivo', true]],
  em_paralelo: [],
  repetir: [['vezes', 'inteiroPositivo', true]],
};

const num = (v) => typeof v === 'number' && Number.isFinite(v);
/** @type {Record<string, [(v: any) => boolean, string]>} regra -> [teste, mensagem de erro] */
const REGRAS = {
  numero: [num, 'deve ser um número'],
  positivo: [(v) => num(v) && v > 0, 'deve ser um número maior que 0'],
  naoNegativo: [(v) => num(v) && v >= 0, 'deve ser um número maior ou igual a 0'],
  fracao: [(v) => num(v) && v >= 0 && v <= 1, 'deve ser um número entre 0 e 1'],
  inteiroPositivo: [(v) => Number.isInteger(v) && v >= 1, 'deve ser um inteiro maior ou igual a 1'],
  vec2: [(v) => Array.isArray(v) && v.length === 2 && v.every(num), 'deve ser [x, y]'],
  vec2Positivo: [(v) => Array.isArray(v) && v.length === 2 && v.every((x) => num(x) && x > 0), 'deve ser [x, y] com valores maiores que 0'],
  eixo: [(v) => EIXOS.includes(v), 'deve ser "x" ou "y"'],
  suavizacao: [(v) => SUAVIZACOES.includes(v), `deve ser um de: ${SUAVIZACOES.join(', ')}`],
};

export function validarAST(ast) {
  const erros = [];
  const erro = (caminho, mensagem) => erros.push({ caminho, mensagem });

  if (!ast || typeof ast !== 'object') return [{ caminho: '(raiz)', mensagem: 'a AST deve ser um objeto' }];
  if (ast.versao !== 2) erro('versao', 'deve ser 2 (formato atual, ver docs/ast.md)');
  if (!Array.isArray(ast.objetos)) {
    erro('objetos', 'deve ser uma lista');
    return erros;
  }

  // Objetos e câmera têm posição inicial [x, y] e uma sequência de instruções.
  const validarRoteiro = (obj, c, permitido) => {
    if (!REGRAS.vec2[0](obj.posicao)) erro(`${c}.posicao`, REGRAS.vec2[1]);
    if (!Array.isArray(obj.sequencia)) erro(`${c}.sequencia`, 'deve ser uma lista');
    else validarPassos(obj.sequencia, `${c}.sequencia`, erro, permitido);
  };

  const ids = new Set();
  ast.objetos.forEach((obj, i) => {
    const c = `objetos[${i}]`;
    if (!obj || typeof obj !== 'object') return erro(c, 'deve ser um objeto');
    if (typeof obj.id !== 'string' || !obj.id) erro(`${c}.id`, 'deve ser um texto não vazio');
    else if (ids.has(obj.id) || obj.id === 'camera') erro(`${c}.id`, `id repetido ou reservado: "${obj.id}"`);
    else ids.add(obj.id);
    if (!FORMAS.includes(obj.forma)) erro(`${c}.forma`, `deve ser um de: ${FORMAS.join(', ')}`);
    if (!/^#[0-9a-fA-F]{6}$/.test(obj.cor)) erro(`${c}.cor`, 'deve ser uma cor como "#e74c3c"');
    validarRoteiro(obj, c, (t) => !SO_CAMERA.includes(t));
  });

  const cam = ast.camera;
  if (cam !== undefined) {
    if (!cam || typeof cam !== 'object') return [...erros, { caminho: 'camera', mensagem: 'deve ser um objeto' }];
    if (!REGRAS.positivo[0](cam.zoom)) erro('camera.zoom', REGRAS.positivo[1]);
    validarRoteiro(cam, 'camera', (t) => NA_CAMERA.includes(t));
  }
  if (erros.length) return erros; // só conta os passos se a estrutura estiver certa

  [...ast.objetos, ...(cam ? [cam] : [])].forEach((obj, i) => {
    const n = contarPassos(obj.sequencia);
    if (n > MAX_PASSOS) erro(i < ast.objetos.length ? `objetos[${i}].sequencia` : 'camera.sequencia',
      `animação grande demais (${n} passos, o limite é ${MAX_PASSOS}): use menos repetições`);
  });
  return erros;
}

// Quantos passos a sequência gera: repetir multiplica o corpo e
// "lançar" simula 60 passos por segundo.
function contarPassos(passos) {
  let n = 0;
  for (const p of passos) {
    n += p.tipo === 'lancar' ? Math.ceil(p.duracao * 60) : 1;
    if (p.tipo === 'repetir') n += p.vezes * contarPassos(p.corpo);
    else if (p.corpo) n += contarPassos(p.corpo);
    else if (p.ramos) for (const r of p.ramos) n += contarPassos(r);
  }
  return n;
}

function validarPassos(passos, caminho, erro, permitido) {
  passos.forEach((p, i) => {
    const c = `${caminho}[${i}]`;
    if (!p || typeof p !== 'object') return erro(c, 'deve ser um objeto');
    const campos = Object.hasOwn(PASSOS, p.tipo) && PASSOS[p.tipo]; // hasOwn: "toString" não é um tipo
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
