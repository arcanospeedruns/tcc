# Pesquisa de UX do Animablocos

Script que analisa as respostas do questionário (Google Forms) e a planilha de tarefas do teste com usuários.

## Como usar

1. No Google Forms, aba **Respostas** > **Ver no Planilhas** (ou os três pontinhos > **Fazer download das respostas (.csv)**).
2. Se for pelo Planilhas: **Arquivo > Fazer download > Valores separados por vírgula (.csv)**. Faça o mesmo com a planilha de tarefas do moderador.
3. Rode:

```bash
pip install -r requirements.txt
python analisar.py respostas.csv tarefas.csv --saida resultados
```

A planilha de tarefas é opcional. O script imprime o resumo e salva em `resultados/`:

| Arquivo | O que mostra |
| --- | --- |
| `sus-participantes.png` | Nota SUS (0 a 100) de cada participante, com a média geral de 68 |
| `sus-por-experiencia.png` | Nota SUS média por experiência com programação |
| `principios.png` | Média (1 a 5) de cada afirmação sobre os princípios da animação |
| `tarefas.png` | Porcentagem de participantes que concluíram cada tarefa sem ajuda |
| `notas-sus.csv` | Nota e classificação de cada participante |

## O que o script espera do Forms

- Pergunta de consentimento começando com "Você concorda"; só entram as respostas "Concordo...".
- Grade de múltipla escolha com título **SUS**, com as 10 frases na ordem padrão (colunas `SUS [frase]` no CSV).
- Grade com título **Princípios** (colunas `Princípios [frase]`).
- Pergunta "Código do participante" e "Qual sua experiência com programação?".
- Se o Forms estiver em modo Teste, a coluna `Pontuação` vira a nota das perguntas de verificação.

Planilha de tarefas: colunas `Participante`, `Tarefa`, `Concluiu` (`sim`, `com ajuda` ou `não`) e `Tempo (s)`.

## Conta do SUS

Itens ímpares valem `resposta - 1`, itens pares valem `5 - resposta`; a soma vezes 2,5 dá a nota de 0 a 100 (Brooke, 1996). A classificação usa os adjetivos de Bangor, Kortum e Miller (2009): 85,5 ou mais excelente, 71,4 boa, 50,9 ok, abaixo disso ruim.

## Testar

```bash
python -m unittest test_analisar.py
python analisar.py exemplo/respostas-ficticias.csv exemplo/tarefas-ficticias.csv
```

Os arquivos em `exemplo/` são **dados fictícios**, só para testar o script. Não usar no TCC.
