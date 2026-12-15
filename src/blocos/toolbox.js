import { CORES } from './definicoes.js';

const categoria = (name, cor, tipos) => ({
  kind: 'category',
  name,
  colour: String(cor),
  contents: tipos.map((type) => ({ kind: 'block', type })),
});

export const toolbox = {
  kind: 'categoryToolbox',
  contents: [
    categoria('Objetos', CORES.objetos, ['anim_objeto']),
    categoria('Câmera', CORES.camera, ['anim_camera', 'anim_olhar_para']),
    categoria('Movimento', CORES.movimento, ['anim_mover', 'anim_girar', 'anim_escalar', 'anim_esperar']),
    categoria('Princípios da animação', CORES.principios, [
      'anim_arco',
      'anim_lancar',
      'anim_comprimir_esticar',
      'anim_antecipacao',
      'anim_continuidade',
      'anim_exagero',
      'anim_timing',
    ]),
    categoria('Controle', CORES.controle, ['anim_repetir', 'anim_em_paralelo']),
  ],
};
