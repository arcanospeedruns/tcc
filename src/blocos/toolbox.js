import { CORES } from './definicoes.js';

const bloco = (type) => ({ kind: 'block', type });

export const toolbox = {
  kind: 'categoryToolbox',
  contents: [
    { kind: 'category', name: 'Objetos', colour: String(CORES.objetos), contents: [bloco('anim_objeto')] },
    {
      kind: 'category',
      name: 'Movimento',
      colour: String(CORES.movimento),
      contents: ['anim_mover', 'anim_girar', 'anim_escalar', 'anim_esperar'].map(bloco),
    },
    {
      kind: 'category',
      name: 'Princípios da animação',
      colour: String(CORES.principios),
      contents: [
        'anim_arco',
        'anim_comprimir_esticar',
        'anim_antecipacao',
        'anim_continuidade',
        'anim_exagero',
        'anim_timing',
      ].map(bloco),
    },
    {
      kind: 'category',
      name: 'Controle',
      colour: String(CORES.controle),
      contents: ['anim_repetir', 'anim_em_paralelo'].map(bloco),
    },
  ],
};
