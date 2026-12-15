// Testes determinísticos do interpretador (npm test).
import { test } from 'vitest';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  astParaTimeline, avaliarObjeto, validarAST, ErroAST, SUAVIZACOES, PRINCIPIOS, CHAO,
} from '../src/interpretador/index.js';

const programa = (sequencia, extra = {}) => ({
  versao: 2,
  objetos: [{ id: 'bola', forma: 'circulo', cor: '#e74c3c', posicao: [0, 0], sequencia, ...extra }],
});
const perto = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, `${a} ≉ ${b}`);
const pertoV = (a, b, eps) => a.forEach((v, i) => perto(v, b[i], eps));
const area = (e) => e[0] * e[1];

test('suavizações começam em 0, terminam em 1 e são monotônicas', () => {
  for (const [nome, f] of Object.entries(SUAVIZACOES)) {
    perto(f(0), 0); perto(f(1), 1);
    for (let i = 1; i <= 100; i++) assert.ok(f(i / 100) >= f((i - 1) / 100), nome);
  }
  assert.ok(SUAVIZACOES.entrada(0.25) < 0.25, 'entrada começa devagar');
  assert.ok(SUAVIZACOES.saida(0.25) > 0.25, 'saida começa rápido');
});

test('mover gera um segmento e termina no destino', () => {
  const tl = astParaTimeline(programa([{ tipo: 'mover', para: [2, 0], duracao: 1, suavizacao: 'entrada_saida' }]));
  assert.equal(tl.duracao, 1);
  assert.deepEqual(tl.segmentos, [{
    objeto: 'bola', propriedade: 'posicao', inicio: 0, fim: 1, de: [0, 0], para: [2, 0],
    curva: { tipo: 'suavizacao', nome: 'entrada_saida' }, principio: 'timing_e_suavizacao',
  }]);
  pertoV(avaliarObjeto(tl, 'bola', 0.5).posicao, [1, 0]);
  pertoV(avaliarObjeto(tl, 'bola', 5).posicao, [2, 0]);
});

test('esperar avança o tempo sem gerar segmento', () => {
  const tl = astParaTimeline(programa([
    { tipo: 'esperar', duracao: 0.5 },
    { tipo: 'mover', para: [1, 0], duracao: 1 },
  ]));
  assert.equal(tl.segmentos.length, 1);
  assert.equal(tl.segmentos[0].inicio, 0.5);
  assert.equal(tl.duracao, 1.5);
});

test('arco atinge a altura no meio e termina no destino', () => {
  const tl = astParaTimeline(programa([{ tipo: 'arco', para: [4, 0], altura: 2, duracao: 1 }]));
  pertoV(avaliarObjeto(tl, 'bola', 0.5).posicao, [2, 2]);
  pertoV(avaliarObjeto(tl, 'bola', 1).posicao, [4, 0]);
  assert.equal(tl.segmentos[0].principio, 'arcos');
});

test('comprimir_esticar preserva a área em todo instante e volta à escala original', () => {
  const tl = astParaTimeline(programa([{ tipo: 'comprimir_esticar', fator: 0.6, eixo: 'y', duracao: 0.8 }]));
  assert.equal(tl.segmentos.length, 2);
  for (let t = 0; t <= 0.8; t += 0.02) perto(area(avaliarObjeto(tl, 'bola', t).escala), 1, 1e-9);
  const meio = avaliarObjeto(tl, 'bola', 0.4).escala;
  pertoV(meio, [1 / 0.6, 0.6]);
  pertoV(avaliarObjeto(tl, 'bola', 0.8).escala, [1, 1]);
  pertoV(avaliarObjeto(tl, 'bola', 0.8).posicao, [0, 0]);
});

test('antecipação recua no sentido contrário antes de mover', () => {
  const tl = astParaTimeline(programa([{
    tipo: 'antecipacao', quantidade: 0.25, duracao: 0.4,
    corpo: [{ tipo: 'mover', para: [4, 0], duracao: 1 }],
  }]));
  pertoV(avaliarObjeto(tl, 'bola', 0.4).posicao, [-1, 0]);
  pertoV(avaliarObjeto(tl, 'bola', 1.4).posicao, [4, 0]);
  assert.equal(tl.duracao, 1.4);
  assert.equal(tl.segmentos[0].principio, 'antecipacao');
});

test('antecipação de girar é angular; sem deslocamento só espera', () => {
  const giro = astParaTimeline(programa([{
    tipo: 'antecipacao', quantidade: 0.1, duracao: 0.2, corpo: [{ tipo: 'girar', para: 180, duracao: 1 }],
  }]));
  pertoV(avaliarObjeto(giro, 'bola', 0.2).rotacao, [-18]);
  const parado = astParaTimeline(programa([{
    tipo: 'antecipacao', quantidade: 0.1, duracao: 0.2, corpo: [{ tipo: 'esperar', duracao: 1 }],
  }]));
  assert.equal(parado.segmentos.length, 0);
  assert.equal(parado.duracao, 1.2);
});

test('continuidade passa do ponto final por quantidade × distância e para nele', () => {
  const tl = astParaTimeline(programa([{
    tipo: 'continuidade', quantidade: 0.2, oscilacoes: 2, duracao: 1,
    corpo: [{ tipo: 'mover', para: [2, 0], duracao: 1 }],
  }]));
  assert.equal(tl.duracao, 2);
  const xs = [];
  for (let i = 0; i <= 400; i++) xs.push(avaliarObjeto(tl, 'bola', 1 + i / 400).posicao[0]);
  perto(Math.max(...xs), 2.4, 1e-9); // 2 + 0.2 × 2
  assert.ok(Math.min(...xs) < 2, 'volta e oscila');
  // amplitude decrescente: 4 meias-ondas com picos 0.4, 0.3, 0.2, 0.1
  pertoV([1.125, 1.375, 1.625, 1.875].map((t) => avaliarObjeto(tl, 'bola', t).posicao[0]), [2.4, 1.7, 2.2, 1.9], 1e-9);
  perto(xs.at(-1), 2);
});

test('timing multiplica as durações e exagero multiplica as intensidades', () => {
  const lento = astParaTimeline(programa([{ tipo: 'timing', fator: 2, corpo: [{ tipo: 'mover', para: [1, 0], duracao: 1 }] }]));
  assert.equal(lento.duracao, 2);
  const exag = astParaTimeline(programa([{ tipo: 'exagero', fator: 2, corpo: [
    { tipo: 'arco', para: [2, 0], altura: 1, duracao: 1 },
    { tipo: 'comprimir_esticar', fator: 0.8, duracao: 1 },
  ] }]));
  pertoV(avaliarObjeto(exag, 'bola', 0.5).posicao, [1, 2]); // altura dobrada
  pertoV(avaliarObjeto(exag, 'bola', 1).posicao, [2, 0]); // o destino não muda
  perto(avaliarObjeto(exag, 'bola', 1.5).escala[1], 0.6); // 1 + (0.8 - 1) × 2
  assert.equal(exag.duracao, 2);
});

test('em_paralelo começa os ramos ao mesmo tempo; em conflito vence o último ramo', () => {
  const tl = astParaTimeline(programa([{
    tipo: 'em_paralelo',
    ramos: [
      [{ tipo: 'mover', para: [1, 0], duracao: 1 }],
      [{ tipo: 'esperar', duracao: 0.5 }, { tipo: 'girar', para: 90, duracao: 1.5 }],
    ],
  }]));
  assert.equal(tl.duracao, 2);
  assert.deepEqual(tl.segmentos.map((s) => s.inicio), [0, 0.5]);
  const conflito = astParaTimeline(programa([{
    tipo: 'em_paralelo',
    ramos: [[{ tipo: 'mover', para: [1, 0], duracao: 1 }], [{ tipo: 'mover', para: [0, 2], duracao: 1 }]],
  }, { tipo: 'mover', para: [0, 0], duracao: 1 }]));
  assert.deepEqual(conflito.segmentos[0].para, [0, 2]);
  assert.deepEqual(conflito.segmentos[1].de, [0, 2]);
  assert.equal(conflito.segmentos.length, 2);
});

test('repetir encadeia as iterações', () => {
  const tl = astParaTimeline(programa([{
    tipo: 'repetir', vezes: 3, corpo: [{ tipo: 'mover', para: [1, 0], duracao: 0.5 }, { tipo: 'mover', para: [0, 0], duracao: 0.5 }],
  }]));
  assert.equal(tl.duracao, 3);
  assert.equal(tl.segmentos.length, 6);
  assert.deepEqual(tl.segmentos.at(-1).para, [0, 0]);
});

test('vários objetos começam juntos em t=0', () => {
  const tl = astParaTimeline({
    versao: 2,
    objetos: [
      { id: 'a', forma: 'circulo', cor: '#e74c3c', posicao: [0, 0], sequencia: [{ tipo: 'mover', para: [1, 0], duracao: 1 }] },
      { id: 'b', forma: 'quadrado', cor: '#3498db', posicao: [0, 0], sequencia: [{ tipo: 'mover', para: [0, 1], duracao: 3 }] },
    ],
  });
  assert.equal(tl.duracao, 3);
  assert.deepEqual(tl.segmentos.map((s) => [s.objeto, s.inicio]), [['a', 0], ['b', 0]]);
});

test('validação aponta o caminho do erro em português', () => {
  const erros = validarAST(programa([
    { tipo: 'mover', para: [1, 0, 0], duracao: -1 },
    { tipo: 'voar' },
  ]));
  assert.deepEqual(erros, [
    { caminho: 'objetos[0].sequencia[0].para', mensagem: 'deve ser [x, y]' },
    { caminho: 'objetos[0].sequencia[0].duracao', mensagem: 'deve ser um número maior que 0' },
    { caminho: 'objetos[0].sequencia[1].tipo', mensagem: 'tipo de instrução desconhecido: "voar"' },
  ]);
  assert.throws(() => astParaTimeline({ objetos: 'x' }), ErroAST);
});

test('todo segmento aponta para um princípio documentado', () => {
  const tl = astParaTimeline(programa([
    { tipo: 'antecipacao', quantidade: 0.2, duracao: 0.3, corpo: [
      { tipo: 'continuidade', quantidade: 0.1, oscilacoes: 2, duracao: 0.5, corpo: [{ tipo: 'arco', para: [2, 0], altura: 1, duracao: 1 }] },
    ] },
    { tipo: 'comprimir_esticar', fator: 1.3, duracao: 0.6 },
    { tipo: 'girar', para: 45, duracao: 0.5 },
  ]));
  for (const s of tl.segmentos) assert.ok(PRINCIPIOS[s.principio], s.principio);
});

test('exagero aumenta antecipação e continuidade, sem mudar o destino', () => {
  const corpo = [{ tipo: 'mover', para: [2, 0], duracao: 1 }];
  const normal = astParaTimeline(programa([{ tipo: 'antecipacao', quantidade: 0.1, duracao: 0.5, corpo }]));
  const exag = astParaTimeline(programa([{ tipo: 'exagero', fator: 2, corpo: [{ tipo: 'antecipacao', quantidade: 0.1, duracao: 0.5, corpo }] }]));
  pertoV(avaliarObjeto(normal, 'bola', 0.5).posicao, [-0.2, 0]);
  pertoV(avaliarObjeto(exag, 'bola', 0.5).posicao, [-0.4, 0]);
  pertoV(avaliarObjeto(exag, 'bola', 1.5).posicao, [2, 0]);
});


test('a timeline é determinística (mesmo AST, mesma timeline)', () => {
  const ast = programa([
    { tipo: 'antecipacao', quantidade: 0.2, duracao: 0.3, corpo: [{ tipo: 'arco', para: [3, 0], altura: 1, duracao: 1 }] },
    { tipo: 'lancar', velocidade: [50, 200], gravidade: 980, quique: 0.5, duracao: 1 },
  ]);
  assert.deepEqual(astParaTimeline(ast), astParaTimeline(structuredClone(ast)));
});

test('exemplo bola-quicando (fixture de docs/ast.md) roda e termina nos destinos', () => {
  const ast = JSON.parse(readFileSync(new URL('../exemplos/bola-quicando.ast.json', import.meta.url), 'utf8'));
  const tl = astParaTimeline(ast);
  // bola: 0.2 + (0.3 + 0.8) + 0.2 + (0.6 + 0.5) = 2.6 s; caixa: timing 0.5 × 2 s = 1 s
  assert.equal(tl.duracao, 2.6);
  // exagero 1.5 no último arco aumenta a altura, mas o destino continua x = 160
  pertoV(avaliarObjeto(tl, 'bola', 2.6).posicao, [160, CHAO]);
  pertoV(avaliarObjeto(tl, 'caixa', 1).rotacao, [360]);
  pertoV(avaliarObjeto(tl, 'caixa', 1).posicao, [0, 60]);
});

test('lancar (ação direta) simula quadro a quadro e quica no chão', () => {
  const tl = astParaTimeline(programa([{ tipo: 'lancar', velocidade: [100, 300], gravidade: 980, quique: 0.5, duracao: 2 }]));
  const seg = tl.segmentos[0];
  assert.equal(seg.principio, 'acao_direta');
  assert.equal(seg.curva.pontos.length, 121); // 2 s a 60 passos por segundo, mais o ponto inicial
  assert.ok(seg.curva.pontos.every((p) => p[1] >= CHAO));
  assert.ok(seg.curva.pontos[15][1] > 0, 'sobe primeiro');
  assert.ok(seg.curva.pontos.some((p) => p[1] === CHAO), 'chega no chão');
  perto(avaliarObjeto(tl, 'bola', 2).posicao[0], 200); // x anda com velocidade constante
});

test('câmera (encenação): move e dá zoom; só aceita instruções de câmera', () => {
  const ast = { ...programa([]), camera: { posicao: [0, 0], zoom: 1, sequencia: [
    { tipo: 'em_paralelo', ramos: [
      [{ tipo: 'mover', para: [100, 50], duracao: 1 }],
      [{ tipo: 'zoom', para: 2, duracao: 1, suavizacao: 'entrada_saida' }],
    ] },
  ] } };
  const tl = astParaTimeline(ast);
  pertoV(avaliarObjeto(tl, 'camera', 1).posicao, [100, 50]);
  pertoV(avaliarObjeto(tl, 'camera', 1).escala, [2, 2]);
  assert.equal(tl.segmentos.find((s) => s.propriedade === 'escala').principio, 'encenacao');
  const ruim = { ...ast, camera: { ...ast.camera, sequencia: [{ tipo: 'comprimir_esticar', fator: 0.5, duracao: 1 }] } };
  assert.match(validarAST(ruim)[0].mensagem, /na câmera/);
  assert.match(validarAST(programa([{ tipo: 'zoom', para: 2, duracao: 1 }]))[0].mensagem, /só na câmera/);
});
