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
princípios da animação já estão cobertos. Há um exemplo em `exemplos/`
(botão "Carregar exemplo" no editor).
