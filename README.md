# tcc-animacao

Linguagem de programação visual para animação, baseada no Blockly. O usuário
monta a animação arrastando blocos que representam os princípios da animação
(comprimir e esticar, antecipação, aceleração e desaceleração, arcos, timing,
continuidade do movimento etc.). Um interpretador próprio transforma os blocos
em animação 3D com Three.js.

TCC de Ciência da Computação, PUC-SP.

## Arquitetura

```
Blockly (editor de blocos) -> AST (JSON) -> interpretador -> Three.js
```

| Pasta | Conteúdo |
|---|---|
| `src/blocos` | Definições dos blocos, toolbox, conversão workspace -> AST |
| `src/interpretador` | AST -> animação no Three.js |
| `src/ia` | Texto -> blocos (JSON validado por schema) |
| `docs` | Documentação, incluindo o formato do AST |

## Como rodar

```bash
npm install
npm run dev     # abre o editor em http://localhost:5173
npm test        # testes
```

## Blocos

Os blocos ficam em `src/blocos`. Cada bloco corresponde a uma instrução do
AST, descrito em [`docs/ast.md`](docs/ast.md), que também lista quais
princípios da animação já estão cobertos.

## Exemplos

Ficam em `exemplos/` (lista "Carregar exemplo…" no editor). Cada um tem o
workspace do Blockly e o AST gerado; os testes conferem que os dois batem.

| Exemplo | Princípio que mostra |
|---|---|
| bola quicando | vários juntos: comprimir e esticar, antecipação, arcos, continuidade, exagero, timing, ação secundária |
| suavização comparada | aceleração e desaceleração: 4 bolas, uma por curva |
| pulo com chapéu | antecipação, comprimir e esticar e continuidade (o chapéu passa do ponto e volta) |
| exagero comparado | exagero: o mesmo pulo com e sem exagero, terminando no mesmo lugar |
| pose a pose vs ação direta | pose a pose (arcos definidos) contra ação direta (lançar com gravidade) |
| encenação câmera | encenação: a câmera acompanha a bola e mostra a reação da caixa |

Os ícones do Blockly são copiados para `public/blockly-media` no `npm install`,
então o editor funciona sem internet.
