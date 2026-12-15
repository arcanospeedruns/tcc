# Formato do AST (versão 1)

O AST é o contrato entre as três partes do projeto:

```
blocos (Blockly) --workspaceParaAst--> AST --interpretador--> animação
IA (texto) ------------------------------^
```

- Gerado por `src/blocos/workspace-para-ast.js` a partir do JSON do workspace
  (`Blockly.serialization.workspaces.save`).
- Validado por `schema/ast.schema.json` (`validarAst` em `src/blocos/validar.js`).
- Consumido pelo interpretador (`src/interpretador`).
- O AST não depende do Blockly nem do Three.js: o núcleo da linguagem é este
  formato. O Three.js é só uma forma de mostrar o resultado.

Exemplo completo: [`exemplos/bola-quicando.ast.json`](../exemplos/bola-quicando.ast.json)
(gerado de [`exemplos/bola-quicando.workspace.json`](../exemplos/bola-quicando.workspace.json)).

## Unidades

| Grandeza | Unidade |
|---|---|
| tempo (`duracao`) | segundos |
| posição | unidades da cena (no Three.js, 1 unidade = 1 metro) |
| rotação | graus, ângulos de Euler absolutos `[x, y, z]` |
| escala | fator (1 = tamanho original) |

## Raiz

```json
{ "versao": 1, "objetos": [ objeto, ... ] }
```

## Objeto

```json
{
  "id": "bola",
  "forma": "esfera",            // esfera | cubo | cilindro | cone
  "cor": "#e74c3c",
  "posicao": [-4, 0, 0],
  "rotacao": [0, 0, 0],
  "escala": [1, 1, 1],
  "sequencia": [ instrucao, ... ]
}
```

- `id` é único no AST.
- Todos os objetos começam em t = 0 e executam suas sequências ao mesmo tempo.
- Nesta versão o bloco não permite escolher `rotacao` e `escala` iniciais; o
  conversor sempre gera `[0,0,0]` e `[1,1,1]`.

## Instruções

Cada instrução tem `tipo`. Instruções de uma sequência são executadas uma
depois da outra; o estado (posição, rotação, escala) de cada uma começa onde a
anterior terminou.

### Suavização (princípio "aceleração e desaceleração")

`suavizacao` aparece em `mover`, `arco`, `girar` e `escalar`:

| valor | significado | curva sugerida |
|---|---|---|
| `linear` | velocidade constante | `t` |
| `entrada` | começa devagar e acelera (ease in) | `t²` (ou cúbica) |
| `saida` | começa rápido e desacelera (ease out) | `1-(1-t)²` |
| `entrada_saida` | acelera e desacelera (ease in/out) | smoothstep |

A curva exata é decisão do interpretador; o interpretador atual usa curvas cúbicas.

### Movimento

| tipo | campos | efeito |
|---|---|---|
| `mover` | `para` [x,y,z], `duracao`, `suavizacao` | vai em linha reta até `para` |
| `arco` | `para`, `altura`, `duracao`, `suavizacao` | princípio **arcos**: vai até `para` por uma parábola cujo ponto mais alto fica `altura` acima do ponto médio da reta (no eixo y) |
| `girar` | `para` [graus x,y,z], `duracao`, `suavizacao` | rotação absoluta; `[0,360,0]` partindo de `[0,0,0]` dá uma volta inteira |
| `escalar` | `para` [x,y,z], `duracao`, `suavizacao` | muda a escala base do objeto |
| `esperar` | `duracao` | fica parado |

### Princípios da animação

| tipo | campos | efeito |
|---|---|---|
| `comprimir_esticar` | `fator`, `eixo` (x\|y\|z), `duracao` | princípio **comprimir e esticar**: em `duracao/2` a escala no `eixo` vai a `fator` (×escala atual) e os outros dois eixos a `1/√fator`, mantendo o volume; na outra metade volta. `fator < 1` achata, `> 1` estica. O objeto não sai do lugar. |
| `antecipacao` | `quantidade` (0–1), `duracao`, `corpo` | princípio **antecipação**: antes de executar `corpo`, recua no sentido oposto ao primeiro deslocamento do corpo, por `quantidade × distância` desse deslocamento, em `duracao` segundos (ease out), e então executa `corpo` a partir do ponto recuado. Se o corpo começa com `girar`, o recuo é angular. Se o corpo não tem movimento, só espera `duracao`. |
| `continuidade` | `quantidade` (0–1), `oscilacoes` (inteiro), `duracao`, `corpo` | princípio **continuidade do movimento** (follow-through): executa `corpo` e depois, em `duracao` segundos, passa do ponto final por `quantidade × distância` do último deslocamento e oscila `oscilacoes` vezes, com amplitude decrescente, até parar no ponto final. |
| `exagero` | `fator`, `corpo` | princípio **exagero**: multiplica por `fator` os deslocamentos (relativos ao ponto de partida de cada instrução), os ângulos girados, a `altura` dos arcos e o quanto `comprimir_esticar` se afasta de 1 (`1 + (fator_cs − 1) × fator`). Durações não mudam. Atenção: o destino muda. No exemplo da bola, o arco de x=0 para x=4 com exagero 1,5 termina em x=6. |
| `timing` | `fator`, `corpo` | princípio **timing**: multiplica por `fator` todas as durações dentro do `corpo` (incluindo aninhados). `< 1` mais rápido, `> 1` mais lento. |

### Controle

| tipo | campos | efeito |
|---|---|---|
| `repetir` | `vezes` (inteiro), `corpo` | executa `corpo` `vezes` vezes seguidas |
| `em_paralelo` | `ramos` (lista de ≥ 2 sequências) | executa os ramos ao mesmo tempo, cada um a partir do mesmo estado; termina quando o mais longo termina. Útil para **ação secundária**. Se dois ramos mexem na mesma propriedade (ex.: dois `mover`), suposição: o ramo de índice maior vence. |

Os envoltórios (`antecipacao`, `continuidade`, `exagero`, `timing`,
`repetir`) podem ser aninhados. A duração total de um envoltório é a do seu
corpo mais o tempo extra do próprio princípio (`antecipacao` e `continuidade`
somam `duracao`; os outros não somam nada).

## Princípios cobertos

Dos 12 princípios da animação (Thomas e Johnston, *The Illusion of Life*, 1981):

| Princípio | Como aparece |
|---|---|
| Comprimir e esticar | `comprimir_esticar` |
| Antecipação | `antecipacao` |
| Encenação (staging) | não coberto (depende de câmera; ideia para v2) |
| Animação direta e pose a pose | não coberto como bloco; a sequência de blocos já é "pose a pose" |
| Continuidade e sobreposição | `continuidade`; sobreposição com `em_paralelo` |
| Aceleração e desaceleração | campo `suavizacao` |
| Arcos | `arco` |
| Ação secundária | `em_paralelo` |
| Timing | `timing` e o campo `duracao` |
| Exagero | `exagero` |
| Desenho sólido | não se aplica (formas 3D prontas) |
| Apelo | não se aplica |

## Suposições desta primeira versão

- Parâmetros são valores fixos nos blocos (sem variáveis nem expressões).
- Só formas primitivas; sem importar modelos.
- Sem eventos ("quando clicar") nem câmera.
- `antecipacao` e `continuidade` são blocos que envolvem a ação, em vez de
  valerem "para o próximo/último movimento". Motivo: no Blockly fica visível a
  qual ação o princípio se aplica, e o AST não depende de ordem implícita.
- Limites numéricos (ex.: duração entre 0,01 e 60 s) são iguais nos blocos e
  no schema; ajustar os dois juntos.

## Mudanças no formato

Qualquer mudança incompatível aumenta `versao` e atualiza este documento, o
schema, o exemplo e os testes no mesmo commit.
