// Timeline -> keyframes (independente de renderizador).
//
// Cada segmento é avaliado em instantes fixos (fps), gerando trilhas
// { objeto, propriedade, tempos[], valores[] }. Qualquer backend
// (Three.js, canvas 2D, exportação) consome essas trilhas.

import { funcaoSuavizacao } from './suavizacao.js';
import { arred, deformar } from './timeline.js';

const lerp = (a, b, s) => a.map((v, i) => v + (b[i] - v) * s);

/** Valor de um segmento no progresso u em [0, 1]. */
export function avaliarSegmento(seg, u) {
  const c = seg.curva;
  switch (c.tipo) {
    case 'suavizacao':
      return lerp(seg.de, seg.para, funcaoSuavizacao(c.nome)(u));
    case 'arco': {
      // Parábola: pico de "altura" (no eixo Y) no meio do caminho.
      const s = funcaoSuavizacao(c.suavizacao)(u);
      const p = lerp(seg.de, seg.para, s);
      p[1] += c.altura * 4 * s * (1 - s);
      return p;
    }
    case 'volume': {
      // Comprimir/esticar: interpola o FATOR e aplica com volume preservado
      // (o eixo recebe f e os outros 1/sqrt(f)), em vez de interpolar a escala.
      const s = funcaoSuavizacao(c.suavizacao)(u);
      return deformar(c.base, c.eixo, c.de + (c.para - c.de) * s);
    }
    case 'mola': {
      // Continuidade: 2×oscilacoes meias-ondas alternadas. A primeira passa do
      // ponto final por exatamente "amplitude"; as seguintes diminuem
      // linearmente e a última termina em zero (para no ponto final).
      const meias = 2 * c.oscilacoes;
      const x = Math.min(u * meias, meias - 1e-12);
      const j = Math.floor(x);
      const k = (j % 2 === 0 ? 1 : -1) * (1 - j / meias) * Math.sin(Math.PI * (x - j));
      return seg.para.map((v, i) => v + c.amplitude[i] * (u >= 1 ? 0 : k));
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

/** Estado de um objeto no instante t (útil para backends sem keyframes). */
export function avaliarObjeto(timeline, objeto, t) {
  const ini = timeline.objetos[objeto].inicial;
  const estado = { posicao: ini.posicao.slice(), rotacao: ini.rotacao.slice(), escala: ini.escala.slice(), alvo: ini.alvo.slice() };
  for (const s of timeline.segmentos) {
    if (s.objeto !== objeto || s.inicio > t) continue;
    const dur = s.fim - s.inicio;
    const u = dur <= 0 || t >= s.fim ? 1 : (t - s.inicio) / dur;
    estado[s.propriedade] = avaliarSegmento(s, u);
  }
  return estado;
}

/**
 * Gera as trilhas de keyframes.
 * @param {object} timeline  saída de astParaTimeline
 * @param {{fps?: number}} opcoes
 * @returns {Array<{objeto: string, propriedade: string, tempos: number[], valores: number[][]}>}
 */
export function amostrarTimeline(timeline, { fps = 30 } = {}) {
  const porTrilha = new Map();

  for (const s of timeline.segmentos) {
    const chave = `${s.objeto}\u0000${s.propriedade}`;
    if (!porTrilha.has(chave)) {
      // Keyframe em t=0 com o valor inicial: segura o objeto parado até o primeiro segmento.
      const m = new Map([[0, timeline.objetos[s.objeto].inicial[s.propriedade].slice()]]);
      porTrilha.set(chave, { objeto: s.objeto, propriedade: s.propriedade, chaves: m });
    }
    const { chaves } = porTrilha.get(chave);
    const dur = s.fim - s.inicio;
    const n = Math.max(1, Math.ceil(dur * fps - 1e-9));
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      // Segmento posterior sobrescreve o mesmo instante (fim de um = início do outro).
      chaves.set(arred(s.inicio + dur * u), avaliarSegmento(s, u).map(arred));
    }
  }

  return [...porTrilha.values()].map(({ objeto, propriedade, chaves }) => {
    const tempos = [...chaves.keys()].sort((a, b) => a - b);
    return { objeto, propriedade, tempos, valores: tempos.map((t) => chaves.get(t)) };
  });
}
