// AST -> timeline.
//
// A timeline é uma lista de SEGMENTOS, cada um animando UMA propriedade
// (posicao, rotacao ou escala) de UM objeto entre dois instantes.
// É só dados (JSON), sem desenho: os testes ficam determinísticos e dá para
// inspecionar o que o interpretador decidiu antes de desenhar.
//
// Cada segmento guarda o princípio da animação que o gerou (campo
// "principio"), para rastrear bloco -> técnica no texto do TCC.
// A semântica de cada instrução segue docs/ast.md.
//
// Internamente toda propriedade é uma lista de números (posicao [x, y],
// rotacao [graus], escala [x, y]), para as mesmas contas valerem para todas.

import { validarAST, ErroAST } from './validar.js';

export const CHAO = -140; // y do centro de um objeto apoiado no chão (lancar quica aqui)
const PASSO_DIRETA = 1 / 60; // ação direta: um passo de simulação a cada 1/60 s
const MAX_REPETICOES = 1000;
// Limites para um programa grande demais parar com uma mensagem, em vez de
// congelar o navegador (repetir dentro de repetir, timing enorme em lancar...).
const MAX_DURACAO = 3600; // segundos (1 hora de animação)
const MAX_INSTRUCOES = 100000; // instruções executadas, somando todos os objetos

const soma = (a, b) => a.map((v, i) => v + b[i]);
const sub = (a, b) => a.map((v, i) => v - b[i]);
const mult = (a, k) => a.map((v) => v * k);
const copiaEstado = (e) => ({ ...e, posicao: [...e.posicao], rotacao: [...e.rotacao], escala: [...e.escala] });

/**
 * Converte a AST em timeline.
 * @param {object} ast  AST no formato de docs/ast.md
 * @returns {{versao: number, duracao: number, objetos: object, segmentos: object[]}}
 */
export function astParaTimeline(ast) {
  const erros = validarAST(ast);
  if (erros.length) throw new ErroAST(erros);

  const segmentos = [];
  const objetos = Object.create(null); // sem protótipo: um objeto pode se chamar "__proto__"
  const contagem = { instrucoes: 0 };
  let duracao = 0;

  // Encenação: a câmera é mais um "objeto" (id "camera"): a posição é o centro
  // do palco e a escala é o zoom.
  const camera = ast.camera ? [{ ...ast.camera, id: 'camera', forma: 'camera' }] : [];
  for (const obj of [...ast.objetos, ...camera]) {
    const zoom = obj.zoom ?? 1;
    const inicial = { posicao: [...obj.posicao], rotacao: [0], escala: [zoom, zoom] };
    objetos[obj.id] = { forma: obj.forma, cor: obj.cor, inicial };
    const estado = { ...copiaEstado(inicial), id: obj.id, ultimoMovimento: null };
    const ctx = { tempo: 1, exagero: 1, contagem, emitir: (s) => segmentos.push(s) };
    // Todos os objetos começam em t = 0.
    duracao = Math.max(duracao, executar(obj.sequencia, 0, estado, ctx));
  }

  segmentos.sort((a, b) => a.inicio - b.inicio || a.fim - b.fim);
  return { versao: ast.versao, duracao: arred(duracao), objetos, segmentos };
}

function executar(sequencia, t, estado, ctx) {
  for (const instr of sequencia) t = executarInstrucao(instr, t, estado, ctx);
  return t;
}

// Destino de mover/arco/girar/escalar/zoom como lista de números.
const PROPRIEDADE = { mover: 'posicao', arco: 'posicao', girar: 'rotacao', escalar: 'escala', zoom: 'escala' };
function destino(instr) {
  if (instr.tipo === 'girar') return [instr.para];
  if (instr.tipo === 'zoom') return [instr.para, instr.para];
  return [...instr.para];
}

function executarInstrucao(instr, t, estado, ctx) {
  const d = (instr.duracao ?? 0) * ctx.tempo;
  const limite = (mensagem) => { throw new ErroAST([{ caminho: instr.tipo, mensagem }]); };
  if (++ctx.contagem.instrucoes > MAX_INSTRUCOES) limite(`o programa executa mais de ${MAX_INSTRUCOES} instruções (repetir demais?)`);
  if (!(t + d <= MAX_DURACAO)) limite(`a animação passa de ${MAX_DURACAO} segundos (timing ou duração grande demais?)`);
  const seg = (propriedade, inicio, fim, de, para, curva, principio) => {
    const s = { objeto: estado.id, propriedade, inicio: arred(inicio), fim: arred(fim), de: arredV(de), para: arredV(para), curva, principio };
    if (!finito(s)) limite('um valor ficou grande demais para desenhar (exagero ou valores enormes?)');
    ctx.emitir(s);
  };
  const mudar = (prop, para, curva, principio) => {
    const de = estado[prop];
    seg(prop, t, t + d, de, para, curva, principio);
    estado[prop] = para;
    estado.ultimoMovimento = { propriedade: prop, delta: sub(para, de) };
    return t + d;
  };

  switch (instr.tipo) {
    // Pose a pose: o bloco diz a pose final ("para"), o interpretador cria os
    // quadros intermediários pela curva de suavização (aceleração/desaceleração).
    // O exagero NUNCA muda a pose final (docs/ast.md).
    case 'mover':
    case 'girar':
    case 'escalar':
    case 'zoom':
      return mudar(PROPRIEDADE[instr.tipo], destino(instr), { tipo: 'suavizacao', nome: instr.suavizacao ?? 'linear' },
        instr.tipo === 'zoom' ? 'encenacao' : 'timing_e_suavizacao');

    // Princípio: arcos. Parábola com pico "altura" acima do ponto médio (eixo y).
    // O exagero aumenta a altura do arco.
    case 'arco':
      return mudar('posicao', destino(instr), { tipo: 'arco', altura: arred(instr.altura * ctx.exagero), suavizacao: instr.suavizacao ?? 'linear' }, 'arcos');

    // Princípio: timing (pausa). Não gera segmento: o valor fica parado.
    case 'esperar':
      return t + d;

    // Princípio: comprimir e esticar. Na 1ª metade o eixo vai a "fator" × escala
    // atual e o outro a 1/fator (área constante); na 2ª metade volta.
    case 'comprimir_esticar': {
      const f = 1 + (instr.fator - 1) * ctx.exagero;
      if (f <= 0) throw new ErroAST([{ caminho: 'comprimir_esticar', mensagem: `o exagero levou o fator a ${arred(f)} (precisa ser maior que 0)` }]);
      const eixo = instr.eixo === 'x' ? 0 : 1;
      const base = estado.escala;
      const curva = (de, para) => ({ tipo: 'area', base: arredV(base), eixo, de: arred(de), para: arred(para), suavizacao: 'entrada_saida' });
      seg('escala', t, t + d / 2, base, deformar(base, eixo, f), curva(1, f), 'comprimir_e_esticar');
      seg('escala', t + d / 2, t + d, deformar(base, eixo, f), base, curva(f, 1), 'comprimir_e_esticar');
      return t + d;
    }

    // Princípio: antecipação. Recua no sentido oposto ao primeiro deslocamento
    // do corpo (quantidade × distância), com ease out, e executa o corpo de lá.
    case 'antecipacao': {
      const acao = primeiraAcao(instr.corpo, estado);
      if (acao) {
        const de = estado[acao.propriedade];
        const recuo = soma(de, mult(acao.delta, -instr.quantidade * ctx.exagero));
        seg(acao.propriedade, t, t + d, de, recuo, { tipo: 'suavizacao', nome: 'saida' }, 'antecipacao');
        estado[acao.propriedade] = recuo;
      }
      return executar(instr.corpo, t + d, estado, ctx);
    }

    // Princípio: continuidade (follow-through). Executa o corpo e depois passa do
    // ponto final por quantidade × distância do último deslocamento, oscilando
    // "oscilacoes" vezes com amplitude decrescente até parar no ponto final.
    case 'continuidade': {
      estado.ultimoMovimento = null; // só conta o deslocamento feito DENTRO do corpo
      const tFim = executar(instr.corpo, t, estado, ctx);
      const mov = estado.ultimoMovimento;
      if (mov && d > 0) {
        const base = estado[mov.propriedade];
        seg(mov.propriedade, tFim, tFim + d, base, base, {
          tipo: 'mola', amplitude: arredV(mult(mov.delta, instr.quantidade * ctx.exagero)), oscilacoes: instr.oscilacoes,
        }, 'continuidade');
      }
      return tFim + d;
    }

    // Princípio: exagero. Multiplica a intensidade dos princípios do corpo: altura
    // dos arcos, quanto comprimir_esticar se afasta de 1, recuo da antecipação e
    // amplitude da continuidade. Não muda destinos nem durações.
    case 'exagero':
      return executar(instr.corpo, t, estado, { ...ctx, exagero: ctx.exagero * instr.fator });

    // Princípio: timing. Multiplica as durações do corpo (aninhados também).
    case 'timing':
      return executar(instr.corpo, t, estado, { ...ctx, tempo: ctx.tempo * instr.fator });

    // Princípio: animação direta (straight ahead). Não existe pose final: cada
    // quadro é calculado a partir do anterior (velocidade + gravidade), e o
    // objeto quica no chão (y = CHAO) perdendo energia ("quique" = 0 a 1).
    case 'lancar': {
      let p = estado.posicao;
      const v = [...instr.velocidade];
      const pontos = [p];
      for (let k = 0; k < Math.max(1, Math.round(d / PASSO_DIRETA)); k++) {
        v[1] -= instr.gravidade * PASSO_DIRETA;
        p = soma(p, mult(v, PASSO_DIRETA));
        if (p[1] < CHAO && v[1] < 0) { p[1] = CHAO; v[1] *= -instr.quique; }
        pontos.push(p);
      }
      return mudar('posicao', p, { tipo: 'pontos', pontos: pontos.map(arredV) }, 'acao_direta');
    }

    case 'repetir': {
      for (let k = 0; k < Math.min(instr.vezes, MAX_REPETICOES); k++) t = executar(instr.corpo, t, estado, ctx);
      return t;
    }

    // Ação secundária / sobreposição: ramos ao mesmo tempo, cada um a partir do
    // mesmo estado. Se dois ramos mexem na mesma propriedade, o de índice maior
    // vence (docs/ast.md): os segmentos dessa propriedade nos outros ramos são descartados.
    case 'em_paralelo': {
      const ramos = instr.ramos.map((ramo) => {
        const segs = [];
        const est = copiaEstado(estado);
        const fim = executar(ramo, t, est, { ...ctx, emitir: (s) => segs.push(s) });
        return { segs, est, fim };
      });
      const dono = {}; // propriedade -> índice do ramo que vence
      ramos.forEach((r, k) => r.segs.forEach((s) => { dono[s.propriedade] = k; }));
      ramos.forEach((r, k) => r.segs.forEach((s) => { if (dono[s.propriedade] === k) ctx.emitir(s); }));
      for (const [p, k] of Object.entries(dono)) estado[p] = ramos[k].est[p];
      const ultimo = ramos.findLast((r, k) => r.est.ultimoMovimento && dono[r.est.ultimoMovimento.propriedade] === k);
      if (ultimo) estado.ultimoMovimento = ultimo.est.ultimoMovimento;
      return Math.max(t, ...ramos.map((r) => r.fim));
    }

    default:
      throw new ErroAST([{ caminho: instr.tipo, mensagem: `tipo de instrução desconhecido: "${instr.tipo}"` }]);
  }
}

// Primeiro deslocamento dentro do corpo (atravessando envoltórios e ramos),
// para a antecipação saber o sentido e o tamanho do recuo.
function primeiraAcao(sequencia, estado) {
  for (const p of sequencia) {
    if (['mover', 'arco', 'girar'].includes(p.tipo)) {
      const prop = PROPRIEDADE[p.tipo];
      return { propriedade: prop, delta: sub(destino(p), estado[prop]) };
    }
    for (const corpo of p.ramos ?? (p.corpo ? [p.corpo] : [])) {
      const r = primeiraAcao(corpo, estado);
      if (r) return r;
    }
  }
  return null;
}

// Deforma a escala no eixo dado mantendo a área: o eixo × f e o outro × 1/f.
export function deformar(base, eixo, f) {
  return base.map((v, i) => (i === eixo ? v * f : v / f));
}

// Arredonda para evitar ruído de ponto flutuante (determinismo nos testes).
export function arred(x) {
  return Math.round(x * 1e6) / 1e6 + 0;
}
const arredV = (v) => v.map(arred);
// Todo número do segmento (inclusive dentro da curva) é finito? Infinity/NaN não desenham.
const finito = (v) => (typeof v === 'number' ? Number.isFinite(v) : typeof v !== 'object' || Object.values(v).every(finito));
