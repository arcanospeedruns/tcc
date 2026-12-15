# Animablocos

Linguagem de programação visual para animação, baseada no Blockly. O usuário
monta a animação arrastando blocos que representam os princípios da animação
(comprimir e esticar, antecipação, aceleração e desaceleração, arcos, timing,
continuidade do movimento etc.). Um interpretador próprio transforma os blocos
em animação 2D num palco de 480×360, como o do Scratch, desenhado com Canvas 2D.

TCC de Ciência da Computação, PUC-SP.

**Usar no navegador:** https://arcanospeedruns.github.io/tcc/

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

### Salvar e abrir

- **Salvar projeto** baixa um arquivo `.json` com os blocos (o mesmo formato
  do Blockly usado em `exemplos/*.workspace.json`).
- **Abrir projeto** carrega esse arquivo de volta. Se o arquivo não for um
  JSON, não tiver blocos ou tiver blocos que o editor não conhece, aparece o
  motivo na caixa vermelha e nada muda.
- **Salvamento automático**: a cada mudança nos blocos o projeto é guardado no
  navegador (`localStorage`) e volta sozinho ao reabrir o editor. Antes de
  trocar os blocos por um exemplo ou arquivo, o editor pergunta.

O código fica em `src/projeto.js` (ler/validar e guardar) e no fim de
`src/main.js` (botões); os testes em `tests/projeto.test.js`.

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

## Site

A cada push na `main`, `.github/workflows/site.yml` roda `npm run build` e
publica a pasta `dist/` no GitHub Pages. O Vite usa caminhos relativos
(`base: './'` em `vite.config.js`), então o site funciona dentro de `/tcc/`.

## Executável

O executável é o mesmo site dentro de uma janela do [Electron](https://www.electronjs.org/).
O arquivo `electron/main.cjs` (10 linhas) abre a janela e carrega o `dist/index.html` gerado pelo Vite.

```bash
npm run app         # abre o Animablocos numa janela (sem gerar instalador)
npm run executavel  # gera o arquivo do seu sistema na pasta release/
```

Ao publicar uma release no GitHub, o workflow `.github/workflows/executavel.yml` gera e anexa nela:

- Windows: `Animablocos.exe` (portátil, não precisa instalar);
- Mac: `Animablocos.dmg` (Macs com chip Apple);
- Linux: `Animablocos.AppImage`.

Os arquivos não são assinados. No Windows, se aparecer "O Windows protegeu o computador", clique em
"Mais informações" e "Executar assim mesmo". No Mac, se disser que o app está danificado, rode
`xattr -cr /Applications/Animablocos.app` no Terminal.

## Blocos

Os blocos ficam em `src/blocos`. Cada bloco corresponde a uma instrução do
AST, descrito em [`docs/ast.md`](docs/ast.md), que também lista quais
princípios da animação já estão cobertos.

## Exemplos

Ficam em `exemplos/` (barra lateral do editor). Cada um tem o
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

## Licença

MIT. Veja o arquivo [LICENSE](LICENSE).
