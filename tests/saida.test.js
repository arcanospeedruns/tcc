// Testes adversariais das fases de saída: timeline -> avaliar -> palco.
// Cada teste reproduz uma falha encontrada tentando quebrar o interpretador.
import { test } from 'vitest';
import assert from 'node:assert/strict';
import { astParaTimeline, avaliarObjeto, ErroAST } from '../src/interpretador/index.js';

const programa = (sequencia, n = 1) => ({
  versao: 2,
  objetos: Array.from({ length: n }, (_, i) => ({ id: `o${i}`, forma: 'circulo', cor: '#ff0000', posicao: [0, 0], sequencia })),
});
const mover = { tipo: 'mover', para: [100, 0], duracao: 1 };
const envolve = (tipo, fator, corpo) => ({ tipo, fator, corpo });
const falhaCom = (ast, trecho) => assert.throws(() => astParaTimeline(ast), (e) => e instanceof ErroAST && e.message.includes(trecho));

test('durações minúsculas não geram NaN (segmento de duração 0 vai direto ao fim)', () => {
  const tl = astParaTimeline(programa([{ ...mover, duracao: 1e-12 }, envolve('timing', 1e-300, [{ tipo: 'continuidade', quantidade: 0.5, oscilacoes: 2, duracao: 1, corpo: [mover] }])]));
  const e = avaliarObjeto(tl, 'o0', 0);
  assert.deepEqual(e.posicao, [100, 0]);
});

test('exagero empilhado que estoura para Infinity vira erro, não NaN no palco', () => {
  const muito = (corpo) => envolve('exagero', 1e200, [envolve('exagero', 1e200, corpo)]);
  falhaCom(programa([muito([{ tipo: 'arco', para: [10, 0], altura: 5, duracao: 1 }])]), 'grande demais');
  falhaCom(programa([muito([{ tipo: 'antecipacao', quantidade: 1, duracao: 1, corpo: [mover] }])]), 'grande demais');
  falhaCom(programa([muito([{ tipo: 'comprimir_esticar', fator: 2, duracao: 1 }])]), 'grande demais');
  falhaCom(programa([muito([{ tipo: 'continuidade', quantidade: 1, oscilacoes: 1, duracao: 1, corpo: [mover] }])]), 'grande demais');
});

test('valores enormes de posição, escala e rotação viram erro, não NaN', () => {
  falhaCom(programa([{ tipo: 'mover', para: [1e308, 0], duracao: 1 }]), 'grande demais');
  falhaCom(programa([{ tipo: 'girar', para: 1e308, duracao: 1 }]), 'grande demais');
  falhaCom(programa([{ tipo: 'escalar', para: [1e308, 1], duracao: 1 }]), 'grande demais');
});

test('timing enorme não trava: passa do limite de duração', () => {
  // Antes: lancar com duração 10^6 s fazia 6×10^7 passos de simulação (aba congelada).
  falhaCom(programa([envolve('timing', 1e6, [{ tipo: 'lancar', velocidade: [10, 10], gravidade: 100, quique: 0.8, duracao: 1 }])]), 'segundos');
  falhaCom(programa([envolve('timing', 1e200, [envolve('timing', 1e200, [mover])])]), 'segundos');
});

test('repetir dentro de repetir não trava: o validador barra antes (limite de passos)', () => {
  const rep = (corpo) => ({ tipo: 'repetir', vezes: 1000, corpo });
  falhaCom(programa([rep([rep([{ ...mover, duracao: 0.001 }])])]), 'grande demais');
  falhaCom(programa([rep([rep([rep([{ tipo: 'esperar', duracao: 0 }])])])]), 'grande demais'); // sem segmentos, 10^9 passos
});

test('continuidade com corpo vazio não "quica" um movimento antigo', () => {
  const tl = astParaTimeline(programa([mover, { tipo: 'esperar', duracao: 1 }, { tipo: 'continuidade', quantidade: 1, oscilacoes: 1, duracao: 1, corpo: [] }]));
  assert.ok(tl.segmentos.every((s) => s.principio !== 'continuidade'));
  assert.deepEqual(avaliarObjeto(tl, 'o0', 2.25).posicao, [100, 0]);
});

test('objeto chamado "__proto__" funciona como qualquer outro', () => {
  const tl = astParaTimeline({ versao: 2, objetos: [{ id: '__proto__', forma: 'circulo', cor: '#ff0000', posicao: [5, 5], sequencia: [mover] }] });
  assert.deepEqual(Object.keys(tl.objetos), ['__proto__']);
  assert.deepEqual(avaliarObjeto(tl, '__proto__', 1).posicao, [100, 0]);
});

test('em_paralelo aninhado: cada propriedade tem um dono e termina no destino', () => {
  const tl = astParaTimeline(programa([{ tipo: 'em_paralelo', ramos: [
    [{ tipo: 'em_paralelo', ramos: [[mover], [{ tipo: 'girar', para: 30, duracao: 2 }]] }],
    [{ tipo: 'em_paralelo', ramos: [[{ tipo: 'escalar', para: [2, 2], duracao: 1 }], [{ tipo: 'esperar', duracao: 3 }]] }],
  ] }]));
  assert.equal(tl.duracao, 3);
  assert.deepEqual(avaliarObjeto(tl, 'o0', 3), { posicao: [100, 0], rotacao: [30], escala: [2, 2] });
});

// Palco com canvas, janela e relógio falsos (Node não tem navegador).
async function palcoFalso() {
  const quadros = [];
  let agora = 0;
  globalThis.window = { devicePixelRatio: 1 };
  globalThis.requestAnimationFrame = (f) => quadros.push(f);
  globalThis.performance = { now: () => agora };
  const ctx = new Proxy({}, { get: (alvo, k) => (k in alvo ? alvo[k] : () => {}), set: (alvo, k, v) => { alvo[k] = v; return true; } });
  const { criarPalco } = await import('../src/palco.js');
  const palco = criarPalco({ getContext: () => ctx });
  const quadro = (ms) => { agora = ms; quadros.shift()(ms); };
  return { palco, quadro, quadros };
}

test('palco: forma desconhecida não congela o palco', async () => {
  const { palco, quadro, quadros } = await palcoFalso();
  // O validador recusa a forma; o palco tem que continuar desenhando mesmo assim.
  assert.throws(() => palco.tocar({ versao: 2, objetos: [{ id: 'x', forma: 'estrela', cor: '#ff0000', posicao: [0, 0], sequencia: [mover] }] }));
  quadro(0); quadro(500);
  assert.equal(quadros.length, 1, 'o próximo quadro continua agendado');
});

test('palco: parar, rodar de novo e AST inválido não derrubam o laço', async () => {
  const { palco, quadro, quadros } = await palcoFalso();
  palco.parar(); // parar antes de tocar
  quadro(0);
  palco.tocar(programa([mover]));
  quadro(100); palco.parar(); palco.parar(); quadro(5000);
  assert.throws(() => palco.tocar({ versao: 2, objetos: 'x' }), ErroAST); // a animação anterior continua
  palco.tocar(programa([mover])); quadro(6000);
  assert.equal(quadros.length, 1);
});
