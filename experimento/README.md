# Experimento: blocos vs Three.js direto

Pergunta: a IA erra menos e gera saídas menores quando produz **blocos**
(vocabulário fechado + schema) do que quando produz **código Three.js**?

## Desenho

- 10 animações (`animacoes.json`), cada uma pedida nos dois formatos, em
  várias repetições (padrão 3), com o mesmo modelo e o mesmo esforço.
- **blocos**: `src/ia/cli.js` (catálogo + exemplos + validação por schema e AST).
- **threejs**: a IA escreve `function criarAnimacao(THREE)` que devolve
  `{ cena, clipes }`; `checar_threejs.mjs` executa no Node e confere sintaxe,
  exceções, contrato, `clip.validate()`, trilhas sem alvo e o `AnimationMixer`.
- Os dois formatos têm o mesmo número de tentativas e recebem o erro de volta.
- Medidas: erro na 1ª tentativa, erro após a correção, tentativas usadas,
  tamanho da 1ª resposta (bytes) e tokens de saída.
- Estatística (`analisar.py`): McNemar exato para o erro (pareado por
  animação e repetição) e Wilcoxon pareado para o tamanho.

## Como rodar (da raiz do repositório)

```bash
npm install
python -m venv .venv && . .venv/bin/activate
pip install -r experimento/requirements.txt
export ANTHROPIC_API_KEY=...          # ou `ant auth login`
python experimento/rodar_experimento.py --limite 1 --repeticoes 1   # teste rápido
python experimento/rodar_experimento.py --repeticoes 3
python experimento/analisar.py experimento/resultados/<data-hora>
```

Cada rodada completa faz ao menos 60 chamadas (10 x 3 x 2), mais as correções.

## Suposições e limitações (para discutir no texto)

- "Erro" é **erro técnico** (não carrega / não roda). Se a animação ficou
  parecida com o pedido é outra pergunta: avaliar à mão ou com os usuários
  (Google Forms), com uma nota por saída.
- O prompt do Three.js tem regras e um exemplo, mas não catálogo (esse formato
  não tem). Isso é parte do que se compara, e precisa estar no texto.
- A checagem do Three.js não renderiza (sem WebGL); confere cena e animação.
- `checar_threejs.mjs` executa código gerado por IA, com as permissões do Node
  limitadas (sem escrita em disco, sem processos) e tempo limite, mas com rede
  liberada. Rode só na máquina de quem faz o experimento.
- O fallback do servidor fica desligado nos dois formatos, para o modelo ser
  sempre o mesmo.
