// Definições dos blocos no formato JSON padrão do Blockly.
// Cada bloco vira um nó do AST (ver docs/ast.md). Os parâmetros são campos
// fixos (field_number / field_dropdown / field_input): nesta primeira versão
// não há expressões nem variáveis, só valores literais.

// Cores das categorias no padrão do Scratch 3 (eventos amarelo, movimento azul,
// controle laranja, aparência roxo). Princípios da animação: rosa, como "Meus blocos".
export const CORES = {
  principios: '#FF6680',
  camera: '#9966FF',
  movimento: '#4C97FF',
  controle: '#FFAB19',
  objetos: '#FFBF00',
};

// Bandeira verde do Scratch: os scripts começam quando ela é clicada.
const BANDEIRA = {
  type: 'field_image',
  src: 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M5 2v20" stroke="#45993d" stroke-width="2.5"/><path d="M6 3c5-3 8 3 13 0v10c-5 3-8-3-13 0z" fill="#4cbf56" stroke="#45993d"/></svg>'),
  width: 24,
  height: 24,
  alt: 'bandeira verde',
};

export const OPCOES_SUAVIZACAO = [
  ['linear (velocidade constante)', 'linear'],
  ['acelerando (ease in)', 'entrada'],
  ['desacelerando (ease out)', 'saida'],
  ['acelera e desacelera (ease in/out)', 'entrada_saida'],
];

export const OPCOES_FORMA = [
  ['círculo', 'circulo'],
  ['quadrado', 'quadrado'],
  ['triângulo', 'triangulo'],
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
];

const num = (name, value, extra = {}) => ({ type: 'field_number', name, value, ...extra });
const duracao = (value = 1) => num('DURACAO', value, { min: 0.01, max: 60, precision: 0.01 });
// dois campos numéricos PREFIXO_X e PREFIXO_Y (em pixels, como no Scratch)
const coord = (prefixo, [x, y], min = -1000, max = 1000) => [
  num(`${prefixo}_X`, x, { min, max }),
  num(`${prefixo}_Y`, y, { min, max }),
];
// no Blockly, o primeiro item do dropdown é o valor padrão
const suavizacao = (padrao = 'entrada_saida') => ({
  type: 'field_dropdown',
  name: 'SUAVIZACAO',
  options: [...OPCOES_SUAVIZACAO.filter((o) => o[1] === padrao), ...OPCOES_SUAVIZACAO.filter((o) => o[1] !== padrao)],
});
const corpo = { type: 'input_statement', name: 'CORPO', check: 'instrucao' };
const instrucao = { previousStatement: 'instrucao', nextStatement: 'instrucao' };

export const definicoes = [
  // ---------------------------------------------------------------- objetos
  {
    type: 'anim_objeto',
    message0: 'quando %1 for clicado, objeto %2 forma %3 cor %4',
    args0: [
      BANDEIRA,
      { type: 'field_input', name: 'ID', text: 'bola' },
      { type: 'field_dropdown', name: 'FORMA', options: OPCOES_FORMA },
      { type: 'field_dropdown', name: 'COR', options: OPCOES_COR },
    ],
    message1: 'começa em x %1 y %2',
    args1: coord('POSICAO', [0, 0]),
    message2: '%1',
    args2: [{ ...corpo, name: 'SEQUENCIA' }],
    colour: CORES.objetos,
    tooltip: 'Cria um objeto na cena. Os blocos de dentro são a animação dele, executados em ordem.',
  },

  {
    type: 'anim_camera',
    message0: 'quando %1 for clicado, câmera centrada em x %2 y %3 zoom %4',
    args0: [BANDEIRA, ...coord('POSICAO', [0, 0]), num('ZOOM', 1, { min: 0.1, max: 10, precision: 0.01 })],
    message1: '%1',
    args1: [{ ...corpo, name: 'SEQUENCIA' }],
    colour: CORES.camera,
    tooltip: 'Princípio "encenação": controla a câmera para guiar o olhar do público. A posição é o centro do palco. Dentro dela use mover, arco, esperar, zoom, timing, repetir e ao mesmo tempo.',
  },

  // -------------------------------------------------------------- movimento
  {
    type: 'anim_mover',
    message0: 'mover para x %1 y %2 em %3 s %4',
    args0: [...coord('PARA', [100, 0]), duracao(1), suavizacao()],
    ...instrucao,
    colour: CORES.movimento,
    tooltip: 'Move o objeto em linha reta até a posição, no tempo dado. A suavização é o princípio "aceleração e desaceleração".',
  },
  {
    type: 'anim_arco',
    message0: 'mover em arco para x %1 y %2 altura %3 em %4 s %5',
    args0: [...coord('PARA', [160, 0]), num('ALTURA', 80, { min: -1000, max: 1000 }), duracao(1), suavizacao('linear')],
    ...instrucao,
    colour: CORES.principios,
    tooltip: 'Princípio "arcos": move até a posição por uma curva (parábola) que sobe "altura" acima da reta entre o início e o fim.',
  },
  {
    type: 'anim_girar',
    message0: 'girar para %1 graus em %2 s %3',
    args0: [num('PARA', 360, { min: -3600, max: 3600 }), duracao(1), suavizacao()],
    ...instrucao,
    colour: CORES.movimento,
    tooltip: 'Gira o objeto até a rotação dada (em graus, absoluta).',
  },
  {
    type: 'anim_escalar',
    message0: 'mudar tamanho para x %1 y %2 em %3 s %4',
    args0: [...coord('PARA', [1, 1], 0.01, 20), duracao(1), suavizacao()],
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

  {
    type: 'anim_lancar',
    message0: 'lançar com velocidade x %1 y %2',
    args0: coord('VELOCIDADE', [120, 500]),
    message1: 'gravidade %1 quique %2 por %3 s',
    args1: [num('GRAVIDADE', 980, { min: 0, max: 5000 }), num('QUIQUE', 0.6, { min: 0, max: 1, precision: 0.01 }), duracao(2)],
    ...instrucao,
    colour: CORES.principios,
    tooltip: 'Princípio "animação direta": não há pose final; cada quadro é calculado a partir do anterior (velocidade e gravidade). O objeto quica no chão (quique 0 = não quica, 1 = quica sem perder altura).',
  },
  {
    type: 'anim_zoom',
    message0: 'câmera zoom para %1 em %2 s %3',
    args0: [num('PARA', 2, { min: 0.1, max: 10, precision: 0.01 }), duracao(1), suavizacao()],
    ...instrucao,
    colour: CORES.camera,
    tooltip: 'Princípio "encenação": aproxima (zoom > 1) ou afasta (zoom < 1) a câmera. Só funciona dentro do bloco câmera.',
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
    tooltip: 'Princípio "comprimir e esticar": deforma o objeto no eixo (fator < 1 achata, > 1 estica), compensando o outro eixo para manter a área, e volta ao normal.',
  },
  {
    type: 'anim_antecipacao',
    message0: 'antecipação quantidade %1 em %2 s',
    args0: [num('QUANTIDADE', 0.2, { min: 0, max: 1, precision: 0.01 }), duracao(0.3)],
    message1: 'antes de %1',
    args1: [corpo],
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
    args1: [corpo],
    ...instrucao,
    colour: CORES.principios,
    tooltip: 'Princípio "continuidade do movimento" (follow-through): depois da ação de dentro, o objeto passa um pouco do ponto e oscila até parar.',
  },
  {
    type: 'anim_exagero',
    message0: 'exagero fator %1',
    args0: [num('FATOR', 1.5, { min: 0.1, max: 5, precision: 0.01 })],
    message1: '%1',
    args1: [corpo],
    ...instrucao,
    colour: CORES.principios,
    tooltip: 'Princípio "exagero": multiplica a amplitude (deslocamentos, giros, deformações) dos blocos de dentro.',
  },
  {
    type: 'anim_timing',
    message0: 'timing fator %1',
    args0: [num('FATOR', 0.5, { min: 0.1, max: 10, precision: 0.01 })],
    message1: '%1',
    args1: [corpo],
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
    args1: [corpo],
    ...instrucao,
    colour: CORES.controle,
    tooltip: 'Repete os blocos de dentro.',
  },
  {
    type: 'anim_em_paralelo',
    message0: 'ao mesmo tempo %1 e %2',
    args0: [
      { ...corpo, name: 'RAMO_1' },
      { ...corpo, name: 'RAMO_2' },
    ],
    ...instrucao,
    colour: CORES.controle,
    tooltip: 'Executa as duas sequências ao mesmo tempo. Termina quando a mais longa terminar. Útil para ação secundária.',
  },
];
