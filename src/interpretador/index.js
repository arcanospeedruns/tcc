// Interpretador: AST (docs/ast.md) -> timeline -> estado de cada objeto no tempo t.
// Não desenha nada: quem desenha é o palco (src/palco.js), com Canvas 2D.

export { astParaTimeline, CHAO } from './timeline.js';
export { avaliarObjeto } from './avaliar.js';
export { validarAST, ErroAST } from './validar.js';
export { SUAVIZACOES } from './suavizacao.js';
export { PRINCIPIOS } from './principios.js';
