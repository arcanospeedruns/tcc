# Animablocos

Linguagem de programação visual para animação, baseada no Blockly. O usuário
monta a animação arrastando blocos que representam os princípios da animação
(comprimir e esticar, antecipação, aceleração e desaceleração, arcos, timing,
continuidade do movimento etc.). Um interpretador próprio transforma os blocos
em animação 2D num palco de 480×360, como o do Scratch, desenhado com Canvas 2D.

TCC de Ciência da Computação, PUC-SP.

- **Usar no navegador:** https://arcanospeedruns.github.io/tcc/
- **Baixar o programa** (Windows, Mac, Linux): página
  [Releases](https://github.com/arcanospeedruns/tcc/releases)

## Como usar

Funciona como o Scratch: arraste os blocos da paleta para a área de scripts,
monte um script por objeto (cada um começa com "quando a bandeira for
clicada") e clique na bandeira verde em cima do palco. O botão vermelho para
a animação. Os blocos usam o renderer "zelos" do Blockly (o formato de blocos
do Scratch) e as cores das categorias do Scratch 3; o resto da tela tem
identidade própria (tema escuro, barra lateral com os exemplos, banner com o
nome, azul-turquesa e salmão), tudo em
`src/estilo.css`. Em tela estreita a barra lateral vai para cima e o palco
fica antes dos blocos.

## Arquitetura

```
Blockly (editor de blocos) -> AST (JSON) -> interpretador -> palco 2D (Canvas)
```

| Pasta | Conteúdo |
|---|---|
| `src/blocos` | Definições dos blocos, toolbox, conversão workspace -> AST |
| `src/interpretador` | AST -> timeline -> estado de cada objeto no tempo t |
| `src/palco.js` | Desenha o palco 480×360 a cada quadro |
| `docs` | Documentação, incluindo o formato do AST |

## Como rodar

```bash
npm install
npm run dev     # abre o editor em http://localhost:5173
npm test        # testes
npm run tipos   # checagem de tipos (JSDoc, sem compilar)
npm run build   # gera o site em dist/
```

## Site e executável

O site e o executável são o **mesmo** código: o Vite gera `dist/` com
caminhos relativos (`base: './'` em `vite.config.js`).

- **Site:** a cada push na `main`, `.github/workflows/site.yml` roda
  `npm run build` e publica `dist/` no GitHub Pages.
- **Executável:** `electron/main.cjs` (10 linhas) abre `dist/index.html` numa
  janela do Electron, um navegador embutido. O `electron-builder` empacota
  (configuração na chave `build` do `package.json`; ícone em
  `build/icon.png`). Ao criar uma tag `v*` (ex.: `v0.1.0`),
  `.github/workflows/executavel.yml` gera o `.exe` portátil (Windows), o
  `.dmg` (Mac) e o `.AppImage` (Linux) e os anexa na Release.

```bash
npm run app          # abre a versão de computador (depois de npm run build)
npm run executavel   # gera o executável do seu sistema em release/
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
