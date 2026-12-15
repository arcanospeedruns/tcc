// Interpretador: AST (docs/ast.md) -> timeline -> keyframes.
// O núcleo não depende do Three.js; o Three.js é só um backend (./backends/threejs.js).

import { montarAnimacao } from './backends/threejs.js';

export { astParaTimeline } from './timeline.js';
export { amostrarTimeline, avaliarObjeto } from './amostragem.js';
export { validarAST, ErroAST } from './validar.js';
export { SUAVIZACOES } from './suavizacao.js';
export { PRINCIPIOS } from './principios.js';

/**
 * Usado pelo editor (src/main.js): troca a animação atual da cena pela do AST.
 * @param {object} ast  AST no formato de docs/ast.md
 * @param {object} cena retorno de criarCena() (src/cena.js)
 */
export function interpretar(ast, cena) {
  if (cena.animacaoAtual) {
    cena.scene.remove(cena.animacaoAtual.grupo);
    cena.mixers.delete(cena.animacaoAtual.mixer);
  }
  const animacao = montarAnimacao(cena.THREE, ast);
  cena.scene.add(animacao.grupo);
  cena.mixers.add(animacao.mixer);
  cena.animacaoAtual = animacao;
  // Encenação: se o programa tem câmera, a cena passa a segui-la.
  const cam = animacao.grupo.getObjectByName('camera');
  cena.seguir = cam ? { posicao: cam, alvo: animacao.grupo.getObjectByName('camera_alvo') } : null;
  return animacao;
}
