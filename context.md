# Contexto do projeto Animablocos

Resumo do projeto para quem chega agora (pessoas do grupo, banca ou
ferramentas que leem o repositório). Para instruções de uso e de como rodar,
veja o [README](README.md).

## O que é

O Animablocos é uma **linguagem de programação visual** para animação, no
estilo do Scratch e baseada no Blockly. Cada bloco representa um dos
princípios da animação (comprimir e esticar, antecipação, aceleração e
desaceleração, arcos, timing, continuidade etc.). O usuário monta um
programa encaixando blocos e o resultado é uma animação 2D num palco de
480×360, como o do Scratch.

O foco do trabalho é a **linguagem** (sintaxe, semântica e o interpretador).
O editor no navegador e o executável são só o ambiente onde ela roda.

## O TCC

- Curso: Ciência da Computação, PUC-SP (FCET). Entrega em 2027.
- Autores: Carlos Gabriel Gouveia, João Guilherme Costa Couto e Rafael de
  Mello Turaça.
- Orientação: a definir. O tema foi sugerido pelo prof. Ítalo.
- Objetivo: ensinar e aplicar os princípios da animação por meio de
  programação em blocos, com cada princípio virando uma instrução da
  linguagem.
- Avaliação planejada: pesquisa de usabilidade com usuários (TCLE, tarefas e
  questionário SUS no Google Forms). O script de análise está em
  [`pesquisa/`](pesquisa/README.md).

## Arquitetura

```
Blockly (blocos) -> AST (JSON) -> interpretador próprio -> palco 2D (Canvas)
```

1. **Blocos** (`src/blocos`): definições dos blocos no Blockly, a paleta e a
   conversão do workspace para o AST.
2. **AST** (`docs/ast.md`, `schema/ast.schema.json`): o contrato entre os
   blocos e o interpretador. É o núcleo da linguagem.
3. **Interpretador** (`src/interpretador`): valida o AST, gera uma timeline
   de segmentos e calcula a posição, a rotação e a escala de cada objeto em
   qualquer instante. Cada segmento guarda o princípio que o gerou.
4. **Palco** (`src/palco.js`): desenha cada quadro com Canvas 2D.

A tabela princípio -> bloco -> técnica está em
[`src/interpretador/README.md`](src/interpretador/README.md).

## Organização do código

| Caminho | Conteúdo |
|---|---|
| `src/blocos` | Blocos, paleta, tema e conversão workspace -> AST |
| `src/interpretador` | Validação, timeline, avaliação e curvas de suavização |
| `src/palco.js` | Desenho do palco |
| `src/projeto.js` | Abrir, salvar e salvamento automático do projeto |
| `src/main.js` | Liga o editor, o interpretador e o palco |
| `exemplos/` | Programas de exemplo (workspace do Blockly + AST gerado) |
| `tests/` | Testes automatizados (Vitest) |
| `docs/` | Documentação do formato do AST |
| `electron/` | Janela do executável |
| `pesquisa/` | Análise da pesquisa de usabilidade |
| `.github/workflows/` | Testes, site (GitHub Pages) e executável |

## Decisões do projeto

- Deve parecer e funcionar como o Scratch: bandeira verde, um script por
  objeto, palco 480×360 com origem no centro.
- Palco em **Canvas 2D**, sem biblioteca 3D.
- Interpretador **próprio**, com validador próprio e erros em português.
- **Sem IA** no projeto.
- Código **curto e explicável**: os autores precisam conseguir explicar cada
  parte na banca.
- Textos em português do Brasil. Licença MIT.

## Links

- Editor online: https://arcanospeedruns.github.io/tcc/
- Formato do AST: [`docs/ast.md`](docs/ast.md)
- Interpretador: [`src/interpretador/README.md`](src/interpretador/README.md)
