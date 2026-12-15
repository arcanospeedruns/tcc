// Palco 2D, como o do Scratch: 480×360, origem no centro, y para cima.
// Desenha com Canvas 2D.
// A cada quadro pergunta ao interpretador onde cada objeto está (avaliarObjeto).

import { astParaTimeline, avaliarObjeto, CHAO } from './interpretador/index.js';

export const LARGURA = 480;
export const ALTURA = 360;
const TAMANHO = 40; // lado/diâmetro de um objeto com escala 1, em pixels

const FORMAS = {
  circulo: (c) => c.arc(0, 0, TAMANHO / 2, 0, 2 * Math.PI),
  quadrado: (c) => c.rect(-TAMANHO / 2, -TAMANHO / 2, TAMANHO, TAMANHO),
  triangulo: (c) => { c.moveTo(0, -TAMANHO / 2); c.lineTo(TAMANHO / 2, TAMANHO / 2); c.lineTo(-TAMANHO / 2, TAMANHO / 2); c.closePath(); },
};

export function criarPalco(canvas) {
  const escalaTela = window.devicePixelRatio || 1;
  canvas.width = LARGURA * escalaTela;
  canvas.height = ALTURA * escalaTela;
  const c = canvas.getContext('2d');
  let timeline = null;
  let inicio = 0; // instante (ms) em que a bandeira foi clicada
  let parado = 0; // tempo da animação (s) em que o botão parar foi clicado, ou null

  function desenhar(agora) {
    requestAnimationFrame(desenhar); // pede o próximo quadro antes: um erro aqui não congela o palco
    const t = parado ?? (agora - inicio) / 1000;
    c.setTransform(escalaTela, 0, 0, escalaTela, 0, 0);
    c.fillStyle = '#fff';
    c.fillRect(0, 0, LARGURA, ALTURA);
    // Câmera (encenação): centro do palco e zoom. Sem câmera: centro (0, 0), zoom 1.
    const cam = timeline?.objetos.camera ? avaliarObjeto(timeline, 'camera', t) : { posicao: [0, 0], escala: [1, 1] };
    c.translate(LARGURA / 2, ALTURA / 2);
    c.scale(cam.escala[0], cam.escala[1]);
    c.translate(-cam.posicao[0], cam.posicao[1]); // y do palco cresce para cima; o do canvas, para baixo
    c.fillStyle = '#E6E2F7'; // chão
    c.fillRect(-2000, -(CHAO - TAMANHO / 2), 4000, 2000);
    for (const [id, obj] of Object.entries(timeline?.objetos ?? {})) {
      if (id === 'camera') continue;
      const { posicao, rotacao, escala } = avaliarObjeto(timeline, id, t);
      c.save();
      c.translate(posicao[0], -posicao[1]);
      c.rotate((rotacao[0] * Math.PI) / 180); // graus, sentido horário (como o "girar" do Scratch)
      c.scale(escala[0], escala[1]);
      c.beginPath();
      (FORMAS[obj.forma] ?? FORMAS.circulo)(c); // forma desconhecida vira círculo
      c.fillStyle = obj.cor;
      c.fill();
      c.restore();
    }
  }
  requestAnimationFrame(desenhar);

  return {
    /** Bandeira verde: interpreta o AST e começa do zero (lança ErroAST se inválido). */
    tocar(ast) {
      timeline = astParaTimeline(ast);
      inicio = performance.now();
      parado = null;
    },
    /** Botão vermelho: congela no quadro atual. */
    parar() {
      if (parado === null) parado = (performance.now() - inicio) / 1000;
    },
  };
}
