// Exemplos (few-shot) que vão no prompt. Cada um é um pedido em português e o
// workspace esperado. tests/ia.test.js confere que todos passam na validação,
// então se um bloco mudar em src/blocos/definicoes.js o teste avisa.
//
// SUPOSIÇÃO: 3 exemplos curtos bastam. O experimento pode medir o efeito de
// tirar os exemplos (cli.js --sem-exemplos).
import { readFileSync } from 'node:fs';

const bolaQuicando = JSON.parse(
  readFileSync(new URL('../../exemplos/bola-quicando.workspace.json', import.meta.url), 'utf8'),
);

export const exemplos = [
  {
    pedido:
      'Uma bola vermelha se prepara, pula em arco até o centro, achata ao cair e ' +
      'pula de novo para a direita com exagero, oscilando um pouco no fim.',
    workspace: bolaQuicando,
  },
  {
    pedido: 'Um cubo azul sobe e gira uma volta ao mesmo tempo, depois desce rápido.',
    workspace: {
      blocks: {
        languageVersion: 0,
        blocks: [
          {
            type: 'anim_objeto',
            x: 20,
            y: 20,
            fields: { ID: 'cubo', FORMA: 'cubo', COR: '#3498db', POSICAO_X: 0, POSICAO_Y: 0, POSICAO_Z: 0 },
            inputs: {
              SEQUENCIA: {
                block: {
                  type: 'anim_em_paralelo',
                  inputs: {
                    RAMO_1: {
                      block: {
                        type: 'anim_mover',
                        fields: { PARA_X: 0, PARA_Y: 3, PARA_Z: 0, DURACAO: 1, SUAVIZACAO: 'saida' },
                      },
                    },
                    RAMO_2: {
                      block: {
                        type: 'anim_girar',
                        fields: { PARA_X: 0, PARA_Y: 360, PARA_Z: 0, DURACAO: 1, SUAVIZACAO: 'entrada_saida' },
                      },
                    },
                  },
                  next: {
                    block: {
                      type: 'anim_timing',
                      fields: { FATOR: 0.4 },
                      inputs: {
                        CORPO: {
                          block: {
                            type: 'anim_mover',
                            fields: { PARA_X: 0, PARA_Y: 0, PARA_Z: 0, DURACAO: 1, SUAVIZACAO: 'entrada' },
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        ],
      },
    },
  },
  {
    pedido: 'Uma esfera verde pulsa (estica e achata) quatro vezes, parada no lugar.',
    workspace: {
      blocks: {
        languageVersion: 0,
        blocks: [
          {
            type: 'anim_objeto',
            x: 20,
            y: 20,
            fields: { ID: 'esfera', FORMA: 'esfera', COR: '#2ecc71', POSICAO_X: 0, POSICAO_Y: 1, POSICAO_Z: 0 },
            inputs: {
              SEQUENCIA: {
                block: {
                  type: 'anim_repetir',
                  fields: { VEZES: 4 },
                  inputs: {
                    CORPO: {
                      block: {
                        type: 'anim_comprimir_esticar',
                        fields: { FATOR: 1.3, EIXO: 'y', DURACAO: 0.25 },
                        next: {
                          block: {
                            type: 'anim_comprimir_esticar',
                            fields: { FATOR: 0.7, EIXO: 'y', DURACAO: 0.25 },
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        ],
      },
    },
  },
];
