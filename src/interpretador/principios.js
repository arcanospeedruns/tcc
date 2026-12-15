// Mapa princípio da animação -> técnica usada pelo interpretador.
// Fonte única para a documentação e para o texto do TCC (ver docs/ast.md).
// Nomes conforme os 12 princípios de Thomas e Johnston (The Illusion of Life, 1981).

export const PRINCIPIOS = {
  comprimir_e_esticar: {
    blocos: ['comprimir_esticar'],
    tecnica: 'Escala: na 1ª metade o eixo vai a fator × escala e os outros a 1/√fator (volume constante); na 2ª metade volta. Interpola o fator, não a escala, para o volume ficar constante em todo instante.',
  },
  antecipacao: {
    blocos: ['antecipacao'],
    tecnica: 'Antes do corpo, recuo de quantidade × deslocamento no sentido oposto ao primeiro deslocamento do corpo (angular se for girar), com ease out.',
  },
  timing_e_suavizacao: {
    blocos: ['mover', 'girar', 'escalar', 'esperar', 'timing'],
    tecnica: 'Duração em segundos; timing multiplica as durações do corpo; esperar segura o valor. Aceleração/desaceleração por curvas cúbicas (linear, entrada, saida, entrada_saida).',
  },
  arcos: {
    blocos: ['arco'],
    tecnica: 'Parábola entre origem e destino com pico "altura" acima do ponto médio (eixo y), amostrada em keyframes.',
  },
  continuidade: {
    blocos: ['continuidade'],
    tecnica: 'Depois do corpo, meias-ondas alternadas no sentido do último deslocamento: a 1ª passa do ponto final por quantidade × distância, as seguintes diminuem linearmente até parar no ponto final.',
  },
  acao_secundaria: {
    blocos: ['em_paralelo'],
    tecnica: 'Ramos que começam no mesmo instante a partir do mesmo estado; em conflito na mesma propriedade, vence o ramo de índice maior.',
  },
  exagero: {
    blocos: ['exagero'],
    tecnica: 'Multiplica deslocamentos e ângulos (relativos ao início de cada instrução), alturas de arco e o quanto comprimir_esticar se afasta de 1. Durações não mudam.',
  },
};
