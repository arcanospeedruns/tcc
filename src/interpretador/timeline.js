// AST -> timeline.
//
// A timeline é uma lista de SEGMENTOS, cada um animando UMA propriedade
// (posicao, rotacao ou escala) de UM objeto entre dois instantes.
// Ela é só dados (JSON), sem Three.js: isso deixa os testes determinísticos
// e permite inspecionar o que o interpretador decidiu antes de renderizar.
//
// Cada segmento guarda o princípio da animação que o gerou (campo
// "principio"), para rastrear bloco -> técnica no texto do TCC.
// A semântica de cada instrução segue docs/ast.md.

import { validarAST, ErroAST } from './validar.js';

const EIXOS = { x: 0, y: 1, z: 2 };
const PROPRIEDADES = ['posicao', 'rotacao', 'escala'];
const MAX_REPETICOES = 1000;

const soma = (a, b) => a.map((v, i) => v + b[i]);
const sub = (a, b) => a.map((v, i) => v - b[i]);
const mult = (a, k) => a.map((v) => v * k);
const copia = (a) => a.slice();

/**
 * Converte a AST em timeline.
 * @param {object} ast  AST no formato de docs/ast.md
 * @returns {{versao: number, duracao: number, objetos: object, segmentos: object[]}}
 */
export function astParaTimeline(ast) {
  const erros = validarAST(ast);
  if (erros.length) throw new ErroAST(erros);

  const segmentos = [];
  const objetos = {};
  let duracao = 0;

  for (const obj of ast.objetos) {
    const estado = {
      id: obj.id,
      posicao: copia(obj.posicao ?? [0, 0, 0]),
      rotacao: copia(obj.rotacao ?? [0, 0, 0]),
      escala: copia(obj.escala ?? [1, 1, 1]),
      ultimoMovimento: null,
    };
    objetos[obj.id] = {
      forma: obj.forma,
      cor: obj.cor,
      inicial: { posicao: copia(estado.posicao), rotacao: copia(estado.rotacao), escala: copia(estado.escala) },
    };
    const ctx = { tempo: 1, exagero: 1, emitir: (s) => segmentos.push(s) };
    // Todos os objetos começam em t = 0.
    const fim = executar(obj.sequencia ?? [], 0, estado, ctx);
    duracao = Math.max(duracao, fim);
  }

  segmentos.sort((a, b) => a.inicio - b.inicio || a.fim - b.fim);
  return { versao: ast.versao, duracao: arred(duracao), objetos, segmentos };
}

function executar(sequencia, t, estado, ctx) {
  for (const instr of sequencia) t = executarInstrucao(instr, t, estado, ctx);
  return t;
}

function executarInstrucao(instr, t, estado, ctx) {
  const dur = (d) => (d ?? 0) * ctx.tempo;
  const seg = (propriedade, inicio, fim, de, para, curva, principio) => ctx.emitir({
    objeto: estado.id, propriedade, inicio: arred(inicio), fim: arred(fim),
    de: arredV(de), para: arredV(para), curva, principio,
  });
  // Exagero: o deslocamento relativo ao ponto de partida é multiplicado.
  const exagerar = (de, para) => soma(de, mult(sub(para, de), ctx.exagero));

  switch (instr.tipo) {
    // Princípios: timing + aceleração/desaceleração (campo suavizacao).
    case 'mover':
    case 'girar':
    case 'escalar': {
      const prop = { mover: 'posicao', girar: 'rotacao', escalar: 'escala' }[instr.tipo];
      const d = dur(instr.duracao);
      const de = copia(estado[prop]);
      // docs/ast.md: exagero vale para deslocamentos e ângulos, não para escalar.
      const exagera = instr.tipo !== 'escalar' && ctx.exagero !== 1;
      const para = exagera ? exagerar(de, instr.para) : copia(instr.para);
      seg(prop, t, t + d, de, para, suav(instr), exagera ? 'exagero' : 'timing_e_suavizacao');
      estado[prop] = para;
      estado.ultimoMovimento = { propriedade: prop, delta: sub(para, de) };
      return t + d;
    }

    // Princípio: arcos. Parábola com pico "altura" acima do ponto médio (eixo y).
    case 'arco': {
      const d = dur(instr.duracao);
      const de = copia(estado.posicao);
      const para = exagerar(de, instr.para);
      const curva = { tipo: 'arco', altura: arred(instr.altura * ctx.exagero), suavizacao: instr.suavizacao ?? 'linear' };
      seg('posicao', t, t + d, de, para, curva, 'arcos');
      estado.posicao = para;
      estado.ultimoMovimento = { propriedade: 'posicao', delta: sub(para, de) };
      return t + d;
    }

    // Princípio: timing (pausa). Não gera segmento: o valor fica parado.
    case 'esperar':
      return t + dur(instr.duracao);

    // Princípio: comprimir e esticar. Na 1ª metade o eixo vai a "fator" × escala
    // atual e os outros a 1/√fator (volume constante); na 2ª metade volta.
    case 'comprimir_esticar': {
      const d = dur(instr.duracao) / 2;
      const f = 1 + (instr.fator - 1) * ctx.exagero;
      if (f <= 0) {
        throw new ErroAST([{ caminho: 'comprimir_esticar', mensagem: `o exagero levou o fator a ${arred(f)} (precisa ser maior que 0)` }]);
      }
      const eixo = EIXOS[instr.eixo ?? 'y'];
      const base = copia(estado.escala);
      const deformado = deformar(base, eixo, f);
      const curva = (de, para) => ({
        tipo: 'volume', base: arredV(base), eixo, de: arred(de), para: arred(para), suavizacao: 'entrada_saida',
      });
      seg('escala', t, t + d, base, deformado, curva(1, f), 'comprimir_e_esticar');
      seg('escala', t + d, t + 2 * d, deformado, base, curva(f, 1), 'comprimir_e_esticar');
      return t + 2 * d;
    }

    // Princípio: antecipação. Recua no sentido oposto ao primeiro deslocamento
    // do corpo (quantidade × distância), com ease out, e executa o corpo de lá.
    case 'antecipacao': {
      const d = dur(instr.duracao);
      const acao = primeiraAcao(instr.corpo, estado, ctx.exagero);
      if (acao) {
        const prop = acao.propriedade;
        const de = copia(estado[prop]);
        const recuo = soma(de, mult(acao.delta, -instr.quantidade));
        seg(prop, t, t + d, de, recuo, { tipo: 'suavizacao', nome: 'saida' }, 'antecipacao');
        estado[prop] = recuo;
      }
      return executar(instr.corpo, t + d, estado, ctx);
    }

    // Princípio: continuidade (follow-through). Executa o corpo e depois passa do
    // ponto final por quantidade × distância do último deslocamento, oscilando
    // "oscilacoes" vezes com amplitude decrescente até parar no ponto final.
    case 'continuidade': {
      const tFim = executar(instr.corpo, t, estado, ctx);
      const d = dur(instr.duracao);
      const mov = estado.ultimoMovimento;
      if (mov && d > 0) {
        const base = copia(estado[mov.propriedade]);
        seg(mov.propriedade, tFim, tFim + d, base, base, {
          tipo: 'mola', amplitude: arredV(mult(mov.delta, instr.quantidade)), oscilacoes: instr.oscilacoes ?? 2,
        }, 'continuidade');
      }
      return tFim + d;
    }

    // Princípio: exagero. Multiplica deslocamentos, ângulos, alturas de arco e o
    // quanto comprimir_esticar se afasta de 1. Durações não mudam.
    case 'exagero':
      return executar(instr.corpo, t, estado, { ...ctx, exagero: ctx.exagero * instr.fator });

    // Princípio: timing. Multiplica as durações do corpo (aninhados também).
    case 'timing':
      return executar(instr.corpo, t, estado, { ...ctx, tempo: ctx.tempo * instr.fator });

    case 'repetir': {
      const vezes = Math.min(instr.vezes, MAX_REPETICOES);
      for (let k = 0; k < vezes; k++) t = executar(instr.corpo, t, estado, ctx);
      return t;
    }

    // Ação secundária / sobreposição: ramos ao mesmo tempo, cada um a partir do
    // mesmo estado. Se dois ramos mexem na mesma propriedade, o de índice maior
    // vence (docs/ast.md): os segmentos dessa propriedade nos outros ramos são descartados.
    case 'em_paralelo': {
      const ramos = instr.ramos.map((ramo) => {
        const segs = [];
        const est = { ...estado, posicao: copia(estado.posicao), rotacao: copia(estado.rotacao), escala: copia(estado.escala) };
        const fim = executar(ramo, t, est, { ...ctx, emitir: (s) => segs.push(s) });
        return { segs, est, fim, props: new Set(segs.map((s) => s.propriedade)) };
      });
      const dono = {};
      ramos.forEach((r, k) => r.props.forEach((p) => { dono[p] = k; }));
      ramos.forEach((r, k) => r.segs.forEach((s) => { if (dono[s.propriedade] === k) ctx.emitir(s); }));
      for (const p of PROPRIEDADES) if (p in dono) estado[p] = ramos[dono[p]].est[p];
      for (let k = ramos.length - 1; k >= 0; k--) {
        const um = ramos[k].est.ultimoMovimento;
        if (um && dono[um.propriedade] === k) { estado.ultimoMovimento = um; break; }
      }
      return Math.max(t, ...ramos.map((r) => r.fim));
    }

    default:
      throw new ErroAST([{ caminho: instr.tipo, mensagem: `tipo de instrução desconhecido: "${instr.tipo}"` }]);
  }
}

// Primeiro deslocamento dentro do corpo (atravessando envoltórios), para a
// antecipação saber o sentido e o tamanho do recuo. Considera o exagero.
function primeiraAcao(sequencia, estado, exagero) {
  for (const p of sequencia) {
    switch (p.tipo) {
      case 'mover':
      case 'arco':
        return { propriedade: 'posicao', delta: mult(sub(p.para, estado.posicao), exagero) };
      case 'girar':
        return { propriedade: 'rotacao', delta: mult(sub(p.para, estado.rotacao), exagero) };
      case 'exagero': {
        const r = primeiraAcao(p.corpo, estado, exagero * p.fator);
        if (r) return r;
        continue;
      }
      case 'timing':
      case 'continuidade':
      case 'antecipacao':
      case 'repetir': {
        const r = primeiraAcao(p.corpo, estado, exagero);
        if (r) return r;
        continue;
      }
      case 'em_paralelo':
        // SUPOSIÇÃO: vale o primeiro ramo que tiver deslocamento.
        for (const ramo of p.ramos) {
          const r = primeiraAcao(ramo, estado, exagero);
          if (r) return r;
        }
        continue;
      default: // esperar, escalar, comprimir_esticar: não são deslocamentos
        continue;
    }
  }
  return null;
}

function suav(instr) {
  return { tipo: 'suavizacao', nome: instr.suavizacao ?? 'linear' };
}

// Deforma a escala no eixo dado mantendo o volume:
// o eixo é multiplicado por f e os outros dois por 1/sqrt(f).
export function deformar(base, eixo, f) {
  const outros = 1 / Math.sqrt(f);
  return base.map((v, i) => (i === eixo ? v * f : v * outros));
}

// Arredonda para evitar ruído de ponto flutuante (determinismo nos testes).
export function arred(x) {
  return Math.round(x * 1e6) / 1e6 + 0;
}
function arredV(v) {
  return v.map(arred);
}
