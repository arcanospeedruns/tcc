"""Analisa resultados.csv do experimento (blocos vs Three.js).

    python experimento/analisar.py experimento/resultados/<data-hora>

Gera tabela.md na mesma pasta com:
- taxa de erro na 1a tentativa e após o ciclo de correção, por condição;
- tamanho da saída (bytes e tokens): média, mediana;
- testes estatísticos: McNemar exato (erro, pareado por animação+repetição)
  e Wilcoxon pareado (tamanho). scipy é opcional; sem ele só sai a tabela.
"""
from __future__ import annotations

import sys
from pathlib import Path

import pandas as pd

try:
    from scipy import stats
except ImportError:  # pragma: no cover
    stats = None


def tipo_de_erro(msg: str) -> str:
    """Agrupa a mensagem de erro em uma categoria curta."""
    if msg.startswith("/") or msg.startswith("(raiz)"):
        return "schema"  # erro do Ajv no workspace dos blocos
    return msg.split(":")[0] or "desconhecido"


def resumo(df: pd.DataFrame) -> pd.DataFrame:
    g = df.groupby("condicao")
    return pd.DataFrame({
        "n": g.size(),
        "erro_1a_tentativa_%": 100 * (1 - g["ok_1a_tentativa"].mean()),
        "erro_final_%": 100 * (1 - g["ok_final"].mean()),
        "tentativas_media": g["tentativas"].mean(),
        "bytes_1a_media": g["bytes_1a"].mean(),
        "bytes_1a_mediana": g["bytes_1a"].median(),
        "tokens_saida_media": g["tokens_saida_total"].mean(),
    }).round(2)


def testes(df: pd.DataFrame) -> list[str]:
    if stats is None:
        return ["(instale scipy para os testes estatísticos)"]
    p = df.pivot_table(index=["id", "repeticao"], columns="condicao",
                       values=["ok_1a_tentativa", "bytes_1a"]).dropna()
    linhas = []
    b = p["ok_1a_tentativa"]["blocos"].astype(int)
    t = p["ok_1a_tentativa"]["threejs"].astype(int)
    # McNemar exato: só os pares discordantes importam.
    so_blocos = int(((b == 1) & (t == 0)).sum())
    so_three = int(((b == 0) & (t == 1)).sum())
    if so_blocos + so_three:
        pv = stats.binomtest(so_blocos, so_blocos + so_three, 0.5).pvalue
        linhas.append(f"McNemar exato (acerto na 1a): blocos-só={so_blocos}, "
                      f"threejs-só={so_three}, p={pv:.4f}")
    else:
        linhas.append("McNemar: nenhum par discordante")
    diff = p["bytes_1a"]["blocos"] - p["bytes_1a"]["threejs"]
    if (diff != 0).any():
        w = stats.wilcoxon(p["bytes_1a"]["blocos"], p["bytes_1a"]["threejs"])
        linhas.append(f"Wilcoxon pareado (bytes da 1a resposta): W={w.statistic:.1f}, p={w.pvalue:.4f}")
    return linhas


def main() -> None:
    pasta = Path(sys.argv[1])
    df = pd.read_csv(pasta / "resultados.csv")
    tabela = resumo(df)
    erros = (df[df.ok_1a_tentativa == 0]
             .assign(tipo=lambda d: d.erro_1a.fillna("").map(tipo_de_erro))
             .groupby(["condicao", "tipo"]).size().rename("qtd").reset_index())
    texto = [
        "# Resultado do experimento: blocos vs Three.js",
        "",
        tabela.to_markdown(),
        "",
        "## Testes",
        *[f"- {l}" for l in testes(df)],
        "",
        "## Tipos de erro na 1a tentativa",
        erros.to_markdown(index=False) if len(erros) else "(nenhum)",
    ]
    (pasta / "tabela.md").write_text("\n".join(texto), encoding="utf-8")
    print("\n".join(texto))


if __name__ == "__main__":
    main()
