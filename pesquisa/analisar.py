"""Análise da pesquisa de UX do Animablocos.

Lê o CSV exportado do Google Forms (e, se houver, a planilha de tarefas do
moderador), calcula a nota SUS de cada participante e salva gráficos simples.

Uso:
    python analisar.py respostas.csv [tarefas.csv] [--saida pasta]

O Forms precisa ter estes títulos (ver o roteiro da pesquisa):
    - a pergunta de consentimento começando com "Você concorda";
    - a grade SUS chamada "SUS" (10 linhas, na ordem padrão);
    - a grade de opinião sobre os princípios chamada "Princípios";
    - "Qual sua experiência com programação?" no perfil.
"""
import argparse
import csv
import statistics as st
import textwrap
from pathlib import Path

import matplotlib

matplotlib.use("Agg")  # só salva arquivos, não abre janela
import matplotlib.pyplot as plt

COR = "#257de0"
MEDIA_SUS = 68  # nota média de centenas de estudos (Sauro, 2011)


def ler_csv(caminho):
    with open(caminho, encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f))


def colunas(linhas, inicio):
    """Colunas cujo título começa com `inicio`, na ordem do arquivo."""
    return [c for c in linhas[0] if c.startswith(inicio)]


def nota_sus(respostas):
    """Fórmula do SUS (Brooke, 1996): itens ímpares valem r-1, pares 5-r; soma x 2,5."""
    impares = sum(r - 1 for r in respostas[0::2])
    pares = sum(5 - r for r in respostas[1::2])
    return (impares + pares) * 2.5


def classificar(nota):
    """Adjetivos de Bangor, Kortum e Miller (2009)."""
    for limite, nome in [(85.5, "excelente"), (71.4, "boa"), (50.9, "ok")]:
        if nota >= limite:
            return nome
    return "ruim"


def resumo(valores):
    if len(valores) < 2:
        return f"média {valores[0]:.1f}" if valores else "sem dados"
    return (f"média {st.mean(valores):.1f}, desvio {st.stdev(valores):.1f}, "
            f"mediana {st.median(valores):.1f}, mín {min(valores):.1f}, máx {max(valores):.1f}")


def barras(nomes, valores, titulo, arquivo, maximo, referencia=None):
    """Gráfico de barras horizontais, um valor por linha."""
    nomes = [textwrap.fill(n, 40) for n in nomes]  # quebra rótulos longos
    linhas_por_rotulo = max(n.count("\n") + 1 for n in nomes)
    fig, ax = plt.subplots(figsize=(8, (0.35 + 0.2 * linhas_por_rotulo) * len(nomes) + 1.2))
    ax.barh(nomes, valores, color=COR, height=0.6)
    for y, v in enumerate(valores):
        ax.text(v + maximo * 0.01, y, f"{v:.1f}", va="center", fontsize=9)
    if referencia is not None:
        ax.axvline(referencia, color="#666666", linestyle="--", linewidth=1)
        ax.text(referencia, -0.6, f" média geral {referencia}", fontsize=8, color="#666666")
    ax.set_xlim(0, maximo * 1.08)
    ax.invert_yaxis()  # primeiro item em cima
    fig.suptitle(titulo, x=0.02, ha="left", fontsize=11)
    ax.spines[["top", "right"]].set_visible(False)
    fig.tight_layout()
    fig.savefig(arquivo, dpi=150)
    plt.close(fig)
    print(f"  gráfico salvo: {arquivo}")


def sem_colchetes(coluna):
    """'SUS [Eu achei...]' -> 'Eu achei...'"""
    return coluna[coluna.find("[") + 1:].rstrip("]")


def analisar_respostas(caminho, saida):
    linhas = ler_csv(caminho)
    consentimento = colunas(linhas, "Você concorda")[0]
    linhas = [l for l in linhas if l[consentimento].startswith("Concordo")]
    print(f"Participantes que concordaram: {len(linhas)}")
    if not linhas:
        return

    # SUS
    sus = colunas(linhas, "SUS [")
    if len(sus) != 10:
        raise SystemExit(f"Esperava 10 colunas 'SUS [...]', achei {len(sus)}.")
    notas = [nota_sus([int(l[c]) for c in sus]) for l in linhas]
    media = st.mean(notas)
    print(f"\nSUS: {resumo(notas)}")
    print(f"  classificação da média: {classificar(media)} (média geral de outros sistemas: {MEDIA_SUS})")
    codigo = colunas(linhas, "Código do participante")
    ids = [(l[codigo[0]].strip() if codigo else "") or f"#{i + 1}" for i, l in enumerate(linhas)]
    barras(ids, notas, "Nota SUS por participante (0 a 100)",
           saida / "sus-participantes.png", 100, MEDIA_SUS)

    # SUS por experiência com programação
    experiencia = colunas(linhas, "Qual sua experiência com programação")
    if experiencia:
        grupos = {}
        for l, n in zip(linhas, notas):
            grupos.setdefault(l[experiencia[0]], []).append(n)
        print("\nSUS por experiência com programação:")
        for grupo, ns in grupos.items():
            print(f"  {grupo} (n={len(ns)}): {resumo(ns)}")
        nomes = [f"{g.split(' (')[0]} (n={len(ns)})" for g, ns in grupos.items()]
        barras(nomes, [st.mean(ns) for ns in grupos.values()],
               "Nota SUS média por experiência com programação",
               saida / "sus-por-experiencia.png", 100, MEDIA_SUS)

    # Opinião sobre os princípios (Likert 1 a 5)
    principios = colunas(linhas, "Princípios [")
    if principios:
        medias = [st.mean(int(l[c]) for l in linhas) for c in principios]
        print("\nPrincípios da animação (1 = discordo totalmente, 5 = concordo totalmente):")
        for c, m in zip(principios, medias):
            print(f"  {m:.1f}  {sem_colchetes(c)}")
        barras([f"{i}. {sem_colchetes(c)}" for i, c in enumerate(principios, 1)], medias,
               "Opinião sobre os princípios da animação (média de 1 a 5)",
               saida / "principios.png", 5)

    # Perguntas de verificação (Forms em modo Teste gera a coluna "Pontuação")
    if "Pontuação" in linhas[0]:
        acertos = [float(l["Pontuação"].split("/")[0]) for l in linhas]
        total = linhas[0]["Pontuação"].split("/")[1].strip()
        print(f"\nAcertos nas perguntas de verificação (de {total}): {resumo(acertos)}")

    with open(saida / "notas-sus.csv", "w", encoding="utf-8", newline="") as f:
        escritor = csv.writer(f)
        escritor.writerow(["participante", "nota_sus", "classificacao"])
        for i, n in zip(ids, notas):
            escritor.writerow([i, n, classificar(n)])
    print(f"  tabela salva: {saida / 'notas-sus.csv'}")


def analisar_tarefas(caminho, saida):
    """Planilha do moderador: Participante, Tarefa, Concluiu, Tempo (s)."""
    linhas = ler_csv(caminho)
    tarefas = sorted({l["Tarefa"] for l in linhas}, key=int)
    taxas = []
    print("\nTarefas (sucesso = concluiu sem ajuda):")
    for t in tarefas:
        da_tarefa = [l for l in linhas if l["Tarefa"] == t]
        sucesso = sum(l["Concluiu"].strip().lower() == "sim" for l in da_tarefa)
        taxas.append(100 * sucesso / len(da_tarefa))
        tempos = [float(l["Tempo (s)"]) for l in da_tarefa if l["Tempo (s)"]]
        tempo = f", tempo médio {st.mean(tempos):.0f} s" if tempos else ""
        print(f"  tarefa {t}: {sucesso}/{len(da_tarefa)} ({taxas[-1]:.0f}%){tempo}")
    barras([f"Tarefa {t}" for t in tarefas], taxas,
           "Taxa de sucesso por tarefa (%)", saida / "tarefas.png", 100)


def main():
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("respostas", help="CSV exportado do Google Forms")
    p.add_argument("tarefas", nargs="?", help="CSV da planilha de tarefas (opcional)")
    p.add_argument("--saida", default="resultados", help="pasta dos gráficos")
    args = p.parse_args()
    saida = Path(args.saida)
    saida.mkdir(exist_ok=True)
    analisar_respostas(args.respostas, saida)
    if args.tarefas:
        analisar_tarefas(args.tarefas, saida)


if __name__ == "__main__":
    main()
