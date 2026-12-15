# src/ia — IA que gera blocos (add-on)

Recurso opcional: o usuário descreve a animação em texto e a IA devolve
**blocos** (o JSON do workspace do Blockly), nunca código Three.js. O núcleo do
projeto (blocos + interpretador) não depende desta pasta.

```
pedido em texto -> Claude -> JSON do workspace -> validação -> (erros voltam para a IA) -> workspace
                                                     |
                                   1. JSON Schema gerado das definições dos blocos
                                   2. workspace -> AST -> schema/ast.schema.json
```

O usuário carrega o workspace no editor, revisa e edita os blocos arrastando,
e só então o interpretador roda.

## Uso

```bash
npm install
export ANTHROPIC_API_KEY=...   # ou `ant auth login`; NUNCA commitar a chave
npm run ia -- "uma bola quica três vezes e para"
npm run ia -- --saida bola.json "um cubo gira acelerando e desacelerando"
```

Opções: `--tentativas N` (padrão 3; 1 desliga a correção), `--esforco low|medium|high`,
`--sem-exemplos`, `--sem-fallback`, `--relatorio` (uma linha JSON, usada pelo experimento).

## Arquivos

| Arquivo | O que faz |
|---|---|
| `gerar-schema.js` | Gera o JSON Schema do workspace a partir de `src/blocos/definicoes.js` e o catálogo de blocos em texto para o prompt. Bloco novo nas definições = schema e prompt atualizados sozinhos. |
| `validar.js` | Valida com Ajv e transforma os erros em frases curtas que voltam para a IA. |
| `prompt.js` | Prompt de sistema (regras + catálogo + exemplos) e a mensagem de correção. |
| `exemplos.js` | Exemplos few-shot. O teste confere que todos são válidos. |
| `gerar-blocos.js` | Chama a API do Claude e faz o ciclo de correção. |
| `contexto.js` | Junta definições, exemplos e a validação pelo AST. |
| `cli.js` | Linha de comando. |

Testes: `tests/ia.test.js` (não chamam a API; usam um cliente falso).

## Decisões e suposições (primeira versão)

- **Saída = JSON do workspace**, não o AST: é o que o editor carrega direto, e o
  usuário vê e edita os blocos. O AST é usado como segunda validação.
- **Schema gerado, não escrito à mão**: o vocabulário da IA é exatamente o
  conjunto de blocos do grupo. Todos os campos são obrigatórios, propriedades
  inventadas são erro, e no topo só ficam blocos sem encaixe em cima
  (`anim_objeto`), porque instrução solta é ignorada pelo conversor.
- **Modelo** `claude-opus-5-5`, esforço `medium`, com o fallback do servidor em
  caso de recusa (`--sem-fallback` desliga). O prompt de sistema é cacheado.
- **Sem structured outputs**: o workspace é recursivo (`next.block` dentro de
  `next.block`), então a IA responde JSON em texto e a validação fica com o Ajv.
  SUPOSIÇÃO: dá para testar structured outputs depois e comparar no experimento.
- **Só Node**: a chave da API não pode ir para o navegador. Para ter um botão
  "gerar com IA" no editor, falta um servidorzinho (ex.: rota no Vite) que chame
  `gerarBlocos`. Fica para depois.
- SUPOSIÇÃO: 3 tentativas bastam; o experimento mede quantas são usadas.
