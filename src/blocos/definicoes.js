// Definições dos blocos no formato JSON padrão do Blockly.
// Cada bloco vira um nó do AST (ver docs/ast.md). Os parâmetros são campos
// fixos (field_number / field_dropdown / field_input): nesta primeira versão
// não há expressões nem variáveis, só valores literais.

export const CORES = {
  principios: 20,
  movimento: 210,
  controle: 120,
  objetos: 290,
};

export const OPCOES_SUAVIZACAO = [
  ['linear (velocidade constante)', 'linear'],
  ['acelerando (ease in)', 'entrada'],
  ['desacelerando (ease out)', 'saida'],
  ['acelera e desacelera (ease in/out)', 'entrada_saida'],
];

export const OPCOES_FORMA = [
  ['esfera', 'esfera'],
  ['cubo', 'cubo'],
  ['cilindro', 'cilindro'],
  ['cone', 'cone'],
];

export const OPCOES_COR = [
  ['vermelho', '#e74c3c'],
  ['laranja', '#e67e22'],
  ['amarelo', '#f1c40f'],
  ['verde', '#2ecc71'],
  ['azul', '#3498db'],
  ['roxo', '#9b59b6'],
  ['branco', '#ecf0f1'],
  ['cinza', '#7f8c8d'],
];

export const OPCOES_EIXO = [
  ['vertical (y)', 'y'],
  ['horizontal (x)', 'x'],
  ['profundidade (z)', 'z'],
];

const num = (name, value, extra = {}) => ({ type: 'field_number', name, value, ...extra });
const duracao = (value = 1) => num('DURACAO', value, { min: 0.01, max: 60, precision: 0.01 });
const coord = (prefixo, [x, y, z]) => [
  num(`${prefixo}_X`, x, { min: -50, max: 50 }),
  num(`${prefixo}_Y`, y, { min: -50, max: 50 }),
  num(`${prefixo}_Z`, z, { min: -50, max: 50 }),
];
const suavizacao = (padrao = 'entrada_saida') => ({
  type: 'field_dropdown',
  name: 'SUAVIZACAO',
  // o primeiro item é o padrão no Blockly
  options: [...OPCOES_SUAVIZACAO].sort((a, b) => (a[1] === padrao ? -1 : b[1] === padrao ? 1 : 0)),
});
const corpo = { type: 'input_statement', name: 'CORPO' };
const instrucao = { previousStatement: 'instrucao', nextStatement: 'instrucao' };

export const definicoes = [
  // ---------------------------------------------------------------- objetos
  {
    type: 'anim_objeto',
    message0: 'objeto %1 forma %2 cor %3',
    args0: [
      { type: 'field_input', name: 'ID', text: 'bola' },
      { type: 'field_dropdown', name: 'FORMA', options: OPCOES_FORMA },
      { type: 'field_dropdown', name: 'COR', options: OPCOES_COR },
    ],
    message1: 'começa em x %1 y %2 z %3',
    args1: coord('POSICAO', [0, 0, 0]),
    message2: '%1',
    args2: [{ type: 'input_statement', name: 'SEQUENCIA', check: 'instrucao' }],
    colour: CORES.objetos,
    tooltip: 'Cria um objeto na cena. Os blocos de dentro são a animação dele, executados em ordem.',
  },

  // -------------------------------------------------------------- movimento
  {
    type: 'anim_mover',
    message0: 'mover para x %1 y %2 z %3 em %4 s %5',
    args0: [...coord('PARA', [2, 0, 0]), duracao(1), suavizacao()],
    ...instrucao,
    colour: CORES.movimento,
    tooltip: 'Move o objeto em linha reta até a posição, no tempo dado. A suavização é o princípio "aceleração e desaceleração".',
  },
  {
    type: 'anim_arco',
    message0: 'mover em arco para x %1 y %2 z %3 altura %4 em %5 s %6',
    args0: [
      ...coord('PARA', [4, 0, 0]),
      num('ALTURA', 2, { min: -50, max: 50 }),
      duracao(1),
      suavizacao('linear'),
    ],
    ...instrucao,
    colour: CORES.principios,
    tooltip: 'Princípio "arcos": move até a posição por uma curva (parábola) que sobe "altura" acima da reta entre o início e o fim.',
  },
  {
    type: 'anim_girar',
    message0: 'girar para x %1° y %2° z %3° em %4 s %5',
    args0: [
      num('PARA_X', 0, { min: -3600, max: 3600 }),
      num('PARA_Y', 360, { min: -3600, max: 3600 }),
      num('PARA_Z', 0, { min: -3600, max: 3600 }),
      duracao(1),
      suavizacao(),
    ],
    ...instrucao,
    colour: CORES.movimento,
    tooltip: 'Gira o objeto até a rotação dada (em graus, absoluta).',
  },
  {
    type: 'anim_escalar',
    message0: 'mudar tamanho para x %1 y %2 z %3 em %4 s %5',
    args0: [
      num('PARA_X', 1, { min: 0.01, max: 20 }),
      num('PARA_Y', 1, { min: 0.01, max: 20 }),
      num('PARA_Z', 1, { min: 0.01, max: 20 }),
      duracao(1),
      suavizacao(),
    ],
    ...instrucao,
    colour: CORES.movimento,
    tooltip: 'Muda a escala do objeto (1 = tamanho original).',
  },
  {
    type: 'anim_esperar',
    message0: 'esperar %1 s',
    args0: [duracao(0.5)],
    ...instrucao,
    colour: CORES.movimento,
    tooltip: 'Pausa: o objeto fica parado pelo tempo dado.',
  },

  // ------------------------------------------------------------- princípios
  {
    type: 'anim_comprimir_esticar',
    message0: 'comprimir e esticar fator %1 no eixo %2 em %3 s',
    args0: [
      num('FATOR', 0.6, { min: 0.1, max: 3, precision: 0.01 }),
      { type: 'field_dropdown', name: 'EIXO', options: OPCOES_EIXO },
      duracao(0.2),
    ],
    ...instrucao,
    colour: CORES.principios,
    tooltip: 'Princípio "comprimir e esticar": deforma o objeto no eixo (fator < 1 achata, > 1 estica), compensando os outros eixos para manter o volume, e volta ao normal.',
  },
  {
    type: 'anim_antecipacao',
    message0: 'antecipação quantidade %1 em %2 s',
    args0: [num('QUANTIDADE', 0.2, { min: 0, max: 1, precision: 0.01 }), duracao(0.3)],
    message1: 'antes de %1',
    args1: [{ ...corpo, check: 'instrucao' }],
    ...instrucao,
    colour: CORES.principios,
    tooltip: 'Princípio "antecipação": antes da ação de dentro, o objeto recua um pouco no sentido contrário ao primeiro movimento (quantidade = fração da distância).',
  },
  {
    type: 'anim_continuidade',
    message0: 'continuidade quantidade %1 oscilações %2 em %3 s',
    args0: [
      num('QUANTIDADE', 0.15, { min: 0, max: 1, precision: 0.01 }),
      num('OSCILACOES', 2, { min: 1, max: 10, precision: 1 }),
      duracao(0.5),
    ],
    message1: 'depois de %1',
    args1: [{ ...corpo, check: 'instrucao' }],
    ...instrucao,
    colour: CORES.principios,
    tooltip: 'Princípio "continuidade do movimento" (follow-through): depois da ação de dentro, o objeto passa um pouco do ponto e oscila até parar.',
  },
  {
    type: 'anim_exagero',
    message0: 'exagero fator %1',
    args0: [num('FATOR', 1.5, { min: 0.1, max: 5, precision: 0.01 })],
    message1: '%1',
    args1: [{ ...corpo, check: 'instrucao' }],
    ...instrucao,
    colour: CORES.principios,
    tooltip: 'Princípio "exagero": multiplica a amplitude (deslocamentos, giros, deformações) dos blocos de dentro.',
  },
  {
    type: 'anim_timing',
    message0: 'timing fator %1',
    args0: [num('FATOR', 0.5, { min: 0.1, max: 10, precision: 0.01 })],
    message1: '%1',
    args1: [{ ...corpo, check: 'instrucao' }],
    ...instrucao,
    colour: CORES.principios,
    tooltip: 'Princípio "timing": multiplica as durações dos blocos de dentro (< 1 mais rápido, > 1 mais lento).',
  },

  // --------------------------------------------------------------- controle
  {
    type: 'anim_repetir',
    message0: 'repetir %1 vezes',
    args0: [num('VEZES', 3, { min: 1, max: 100, precision: 1 })],
    message1: '%1',
    args1: [{ ...corpo, check: 'instrucao' }],
    ...instrucao,
    colour: CORES.controle,
    tooltip: 'Repete os blocos de dentro.',
  },
  {
    type: 'anim_em_paralelo',
    message0: 'ao mesmo tempo %1 e %2',
    args0: [
      { type: 'input_statement', name: 'RAMO_1', check: 'instrucao' },
      { type: 'input_statement', name: 'RAMO_2', check: 'instrucao' },
    ],
    ...instrucao,
    colour: CORES.controle,
    tooltip: 'Executa as duas sequências ao mesmo tempo. Termina quando a mais longa terminar. Útil para ação secundária.',
  },
];
