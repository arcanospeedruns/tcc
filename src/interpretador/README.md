# src/interpretador

Transforma o AST (`docs/ast.md`) em animação: calcula onde cada objeto está
em cada instante. O palco (`src/palco.js`) usa isso para desenhar cada quadro.

```
AST --validar--> timeline (segmentos) --avaliarObjeto(t)--> posição, rotação e escala --> palco (Canvas 2D)
```

| Arquivo | Papel |
|---|---|
| `validar.js` | Checagem do AST, erros em português com o caminho (`objetos[0].sequencia[2].duracao`) |
| `timeline.js` | AST -> lista de segmentos `{objeto, propriedade, inicio, fim, de, para, curva, principio}`. A câmera entra como objeto `camera` (posição = centro do palco, escala = zoom) |
| `avaliar.js` | Valor de cada segmento num instante: curvas de suavização, arco, área constante, mola, pontos da ação direta |
| `suavizacao.js` | Curvas de aceleração/desaceleração (`linear`, `entrada`, `saida`, `entrada_saida`) |
| `principios.js` | Tabela princípio -> técnica (fonte para o texto do TCC) |
| `index.js` | API pública |

## Princípio -> técnica

| Princípio | Bloco | Técnica |
|---|---|---|
| Comprimir e esticar | `comprimir_esticar` | Interpola o fator do eixo (1 -> fator -> 1) e aplica 1/fator no outro eixo: área constante em todo instante |
| Antecipação | `antecipacao` | Recuo de `quantidade × deslocamento` no sentido oposto ao primeiro deslocamento do corpo (angular se for `girar`), com ease out |
| Aceleração e desaceleração | campo `suavizacao` | Curvas cúbicas (ver o motivo em `docs/ast.md`) |
| Encenação | bloco `câmera`, `zoom` | Câmera como objeto animado (centro + zoom); o palco desenha tudo a partir dela |
| Pose a pose | `mover`, `arco`, `girar`, `escalar` | Bloco define a pose final; o interpretador cria os quadros intermediários pela curva |
| Animação direta | `lancar` | Simulação passo a passo (1/60 s): gravidade, velocidade e quique no chão; o fim é consequência, não é definido antes |
| Arcos | `arco` | Parábola com pico `altura` acima do ponto médio |
| Timing | `duracao`, `esperar`, `timing` | `timing` multiplica as durações do corpo; `esperar` segura o valor |
| Continuidade | `continuidade` | `2 × oscilacoes` meias-ondas alternadas; a 1ª passa do fim por `quantidade × distância`, as outras diminuem até parar |
| Ação secundária | `em_paralelo` | Ramos começam juntos a partir do mesmo estado; em conflito vence o ramo de índice maior |
| Exagero | `exagero` | Multiplica a altura dos arcos, o afastamento de 1 em `comprimir_esticar` e a quantidade de antecipação e continuidade; destinos não mudam |

Cada segmento da timeline guarda o `principio` que o gerou, para dar para
rastrear bloco -> técnica.

## Uso

```js
import { astParaTimeline, avaliarObjeto } from './index.js';

const timeline = astParaTimeline(ast);                 // lança ErroAST se o AST for inválido
const { posicao, rotacao, escala } = avaliarObjeto(timeline, 'bola', 1.5); // estado em t = 1,5 s
```

## Suposições

- Curvas de suavização cúbicas e exagero que não muda destinos (decididos; motivos em `docs/ast.md`).
- `lancar` simula a 60 passos por segundo; o chão é y = −140.
- `repetir` é limitado a 1000 vezes. Um programa que passe de 1 hora de animação ou de 100 000 instruções executadas, ou que gere um valor infinito (ex.: exagero dentro de exagero), para com uma mensagem em vez de travar o navegador.

## Testes

`npm test` roda `tests/interpretador.test.js` (testes determinísticos).
