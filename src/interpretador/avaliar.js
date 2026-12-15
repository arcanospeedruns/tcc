// Timeline -> estado de cada objeto num instante t.
// O palco (src/palco.js) chama avaliarObjeto a cada quadro e desenha o resultado.

import { funcaoSuavizacao } from './suavizacao.js';
import { deformar } from './timeline.js';

const lerp = (a, b, s) => a.map((v, i) => v + (b[i] - v) * s);

/** Valor de um segmento no progresso u em [0, 1]. */
export function avaliarSegmento(seg, u) {
  const c = seg.curva;
  switch (c.tipo) {
    case 'suavizacao':
      return lerp(seg.de, seg.para, funcaoSuavizacao(c.nome)(u));
    case 'arco': {
      // Parábola: pico de "altura" (no eixo y) no meio do caminho.
      const s = funcaoSuavizacao(c.suavizacao)(u);
      const p = lerp(seg.de, seg.para, s);
      p[1] += c.altura * 4 * s * (1 - s);
      return p;
    }
    case 'area': {
      // Comprimir/esticar: interpola o FATOR e aplica com área preservada
      // (o eixo recebe f e o outro 1/f), em vez de interpolar a escala.
      const s = funcaoSuavizacao(c.suavizacao)(u);
      return deformar(c.base, c.eixo, c.de + (c.para - c.de) * s);
    }
    case 'mola': {
      // Continuidade: 2×oscilacoes meias-ondas alternadas. A primeira passa do
      // ponto final por exatamente "amplitude"; as seguintes diminuem
      // linearmente e a última termina em zero (para no ponto final).
      if (u >= 1) return [...seg.para];
      const meias = 2 * c.oscilacoes;
      const j = Math.floor(u * meias);
      const k = (j % 2 === 0 ? 1 : -1) * (1 - j / meias) * Math.sin(Math.PI * (u * meias - j));
      return seg.para.map((v, i) => v + c.amplitude[i] * k);
    }
    case 'pontos': {
      // Ação direta: posições já calculadas passo a passo; interpola entre vizinhas.
      const x = u * (c.pontos.length - 1);
      const i = Math.min(Math.floor(x), c.pontos.length - 2);
      return lerp(c.pontos[i], c.pontos[i + 1], x - i);
    }
    default:
      throw new Error(`curva desconhecida: ${c.tipo}`);
  }
}

// Segmentos de cada objeto, separados uma vez por timeline (e não a cada quadro).
const cache = new WeakMap();
function segmentosDe(timeline, objeto) {
  if (!cache.has(timeline)) cache.set(timeline, Object.groupBy(timeline.segmentos, (s) => s.objeto));
  return cache.get(timeline)[objeto] ?? [];
}

/** Estado { posicao, rotacao, escala } de um objeto no instante t (segundos). */
export function avaliarObjeto(timeline, objeto, t) {
  const estado = { ...timeline.objetos[objeto].inicial };
  // Em cada propriedade vale o último segmento que já começou. Percorre de trás
  // para frente e calcula só esse, em vez de calcular todos os anteriores.
  const feitas = new Set();
  const segs = segmentosDe(timeline, objeto);
  for (let i = segs.length - 1; i >= 0 && feitas.size < 3; i--) {
    const s = segs[i];
    if (s.inicio > t || feitas.has(s.propriedade)) continue;
    feitas.add(s.propriedade);
    const dur = s.fim - s.inicio;
    estado[s.propriedade] = avaliarSegmento(s, dur <= 0 || t >= s.fim ? 1 : (t - s.inicio) / dur);
  }
  return estado;
}
