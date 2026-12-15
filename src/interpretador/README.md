# src/interpretador

Transforma o AST (`docs/ast.md`) em animação. O núcleo é independente de
renderizador; o Three.js é só um backend plugável.

```
AST --validar--> timeline (segmentos) --amostrar--> keyframes --backend--> Three.js
```

| Arquivo | Papel |
|---|---|
| `validar.js` | Checagem mínima do AST, erros em português com o caminho (`objetos[0].sequencia[2].duracao`) |
| `timeline.js` | AST -> lista de segmentos `{objeto, propriedade, inicio, fim, de, para, curva, principio}` |
| `suavizacao.js` | Curvas de aceleração/desaceleração (`linear`, `entrada`, `saida`, `entrada_saida`) |
| `amostragem.js` | Avalia cada segmento em fps fixo e gera trilhas de keyframes (`tempos`, `valores`) |
| `principios.js` | Tabela princípio -> técnica (fonte para o texto do TCC) |
| `backends/threejs.js` | Trilhas -> `VectorKeyframeTrack`/`QuaternionKeyframeTrack` -> `AnimationClip` + `AnimationMixer` |
| `index.js` | API pública e `interpretar(ast, cena)` usado pelo editor |

## Princípio -> técnica

| Princípio | Bloco | Técnica |
|---|---|---|
| Comprimir e esticar | `comprimir_esticar` | Interpola o fator do eixo (1 -> fator -> 1) e aplica 1/√fator nos outros eixos: volume constante em todo instante |
| Antecipação | `antecipacao` | Recuo de `quantidade × deslocamento` no sentido oposto ao primeiro deslocamento do corpo (angular se for `girar`), com ease out |
| Aceleração e desaceleração | campo `suavizacao` | Curvas cúbicas |
| Arcos | `arco` | Parábola com pico `altura` acima do ponto médio, amostrada em keyframes |
| Timing | `duracao`, `esperar`, `timing` | `timing` multiplica as durações do corpo; `esperar` segura o valor |
| Continuidade | `continuidade` | `2 × oscilacoes` meias-ondas alternadas; a 1ª passa do fim por `quantidade × distância`, as outras diminuem até parar |
| Ação secundária | `em_paralelo` | Ramos começam juntos a partir do mesmo estado; em conflito vence o ramo de índice maior |
| Exagero | `exagero` | Multiplica deslocamentos, ângulos, altura dos arcos e o afastamento de 1 em `comprimir_esticar` |

Cada segmento da timeline guarda o `principio` que o gerou, para dar para
rastrear bloco -> técnica.

## Uso

```js
import * as THREE from 'three';
import { astParaTimeline, amostrarTimeline } from './index.js';
import { montarAnimacao } from './backends/threejs.js';

const timeline = astParaTimeline(ast);             // sem Three.js
const trilhas = amostrarTimeline(timeline, { fps: 30 });
const { grupo, mixer } = montarAnimacao(THREE, ast); // com Three.js
scene.add(grupo);  // e mixer.update(delta) a cada quadro
```

Para outro renderizador (canvas 2D, exportar vídeo etc.), use `trilhas` ou
`avaliarObjeto(timeline, id, t)` e escreva um backend novo em `backends/`.

## Suposições (v1)

- Curvas de suavização cúbicas (o `docs/ast.md` sugere quadrática; trocar é uma linha em `suavizacao.js`).
- `exagero` também muda o ponto final de `mover`/`arco`/`girar` (o deslocamento é multiplicado, como diz o `docs/ast.md`). Ex.: na bola quicando, o último arco para em x = 6, não 4.
- Rotação em graus, Euler XYZ, convertida para quaternion só no backend.
- Amostragem a 30 fps por padrão; tempos arredondados a 1e-6 s para os testes serem determinísticos.
- `repetir` é limitado a 1000 vezes.

## Testes

`npm test` roda `tests/interpretador.test.js` (núcleo, sem Three.js) e
`tests/interpretador-threejs.test.js` (AnimationClip e AnimationMixer).
