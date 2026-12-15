"""Experimento da banca: a IA erra menos gerando blocos do que gerando Three.js?

Para cada animação de animacoes.json, em REPETICOES rodadas, pede a mesma
animação nos dois formatos:

  blocos   -> node src/ia/cli.js (prompt com catálogo + validação por schema)
  threejs  -> Claude gera uma função criarAnimacao(THREE) que é executada no
              Node por checar_threejs.mjs

Os dois formatos têm o mesmo número de tentativas e o mesmo tipo de retorno
de erro para a IA, para a comparação ser justa.

Saída: experimento/resultados/<data-hora>/resultados.csv + as saídas brutas.
Depois: python experimento/analisar.py experimento/resultados/<data-hora>

Uso (da raiz do repositório):
    pip install -r experimento/requirements.txt
    export ANTHROPIC_API_KEY=...        # ou `ant auth login`
    python experimento/rodar_experimento.py --repeticoes 3 --tentativas 3

Custo: são 10 x repetições x 2 chamadas (mais as correções). Rode primeiro
com --limite 1 --repeticoes 1 para conferir.
"""
from __future__ import annotations

import argparse
import csv
import datetime as dt
import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path

import anthropic

RAIZ = Path(__file__).resolve().parent.parent
EXP = RAIZ / "experimento"
MODELO = "claude-opus-5-5"

# SUPOSIÇÃO: o prompt do Three.js dá o mesmo nível de ajuda que o dos blocos
# (regras do formato + um exemplo), mas não o catálogo, que não existe
# nesse formato. Isso faz parte do que está sendo medido.
PROMPT_THREEJS = """Você converte pedidos de animação, em português, em código JavaScript
que usa Three.js. Responda SOMENTE com o código dentro de um bloco ```javascript.

Contrato obrigatório:
- Defina `function criarAnimacao(THREE) { ... }` (sem import, sem export).
- Ela devolve { cena, clipes }: `cena` é um THREE.Scene com os objetos
  (dê nome a eles com .name) e `clipes` é uma lista de THREE.AnimationClip
  com KeyframeTracks que apontam para esses nomes (ex.: "bola.position").
- Não crie renderer, câmera nem use document/window: só cena e animação.
- Tempos em segundos.

Exemplo:
```javascript
function criarAnimacao(THREE) {
  const cena = new THREE.Scene();
  const bola = new THREE.Mesh(new THREE.SphereGeometry(0.5), new THREE.MeshStandardMaterial());
  bola.name = 'bola';
  cena.add(bola);
  const subir = new THREE.VectorKeyframeTrack('bola.position', [0, 0.5, 1], [0,0,0, 0,2,0, 0,0,0]);
  return { cena, clipes: [new THREE.AnimationClip('pulo', 1, [subir])] };
}
```"""


def extrair_codigo(texto: str) -> str:
    m = re.search(r"```(?:javascript|js)?\s*\n(.*?)```", texto, re.S)
    return m.group(1) if m else texto


def checar_threejs(codigo: str) -> dict:
    with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False, dir=EXP) as f:
        f.write(codigo)
        caminho = f.name
    try:
        proc = subprocess.run(
            [
                "node",
                "--permission",
                f"--allow-fs-read={RAIZ}",
                str(EXP / "checar_threejs.mjs"),
                caminho,
            ],
            capture_output=True,
            text=True,
            timeout=30,
            cwd=RAIZ,
        )
        linha = proc.stdout.strip().splitlines()[-1] if proc.stdout.strip() else ""
        return json.loads(linha) if linha else {"ok": False, "erro": proc.stderr[-300:]}
    except subprocess.TimeoutExpired:
        return {"ok": False, "erro": "tempo esgotado"}
    finally:
        Path(caminho).unlink(missing_ok=True)


def gerar_threejs(cliente: anthropic.Anthropic, pedido: str, tentativas: int, esforco: str) -> dict:
    """Mesmo ciclo de correção do src/ia/gerar-blocos.js, mas para Three.js."""
    mensagens = [{"role": "user", "content": pedido}]
    historico = []
    uso = {"input_tokens": 0, "output_tokens": 0}
    codigo = ""
    for n in range(1, tentativas + 1):
        resp = cliente.messages.create(
            model=MODELO,
            max_tokens=16000,
            output_config={"effort": esforco},
            system=PROMPT_THREEJS,
            messages=mensagens,
        )
        uso["input_tokens"] += resp.usage.input_tokens
        uso["output_tokens"] += resp.usage.output_tokens
        if resp.stop_reason == "refusal":
            historico.append({"n": n, "ok": False, "erros": ["recusa"]})
            break
        texto = "".join(b.text for b in resp.content if b.type == "text")
        codigo = extrair_codigo(texto)
        r = checar_threejs(codigo)
        historico.append({"n": n, "ok": r["ok"], "erros": [r["erro"]] if r["erro"] else [],
                          "bytes": len(texto.encode())})
        if r["ok"]:
            return {"ok": True, "tentativas": historico, "uso": uso, "saida": codigo}
        mensagens.append({"role": "assistant", "content": resp.content})
        mensagens.append({"role": "user", "content":
                          f"O código falhou na checagem: {r['erro']}\n"
                          "Corrija e responda de novo com o código completo."})
    return {"ok": False, "tentativas": historico, "uso": uso, "saida": codigo}


def gerar_blocos(pedido: str, tentativas: int, esforco: str) -> dict:
    proc = subprocess.run(
        ["node", "src/ia/cli.js", "--relatorio", "--sem-fallback",
         "--tentativas", str(tentativas), "--esforco", esforco, pedido],
        capture_output=True, text=True, cwd=RAIZ, timeout=1800,
    )
    if not proc.stdout.strip():
        raise RuntimeError(f"cli.js falhou: {proc.stderr[-500:]}")
    r = json.loads(proc.stdout.strip().splitlines()[-1])
    r["saida"] = json.dumps(r["workspace"], ensure_ascii=False) if r["ok"] else ""
    return r


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--repeticoes", type=int, default=3)
    ap.add_argument("--tentativas", type=int, default=3)
    ap.add_argument("--esforco", default="medium")
    ap.add_argument("--limite", type=int, default=None, help="usar só as N primeiras animações")
    args = ap.parse_args()

    animacoes = json.loads((EXP / "animacoes.json").read_text(encoding="utf-8"))[: args.limite]
    pasta = EXP / "resultados" / dt.datetime.now().strftime("%Y%m%d-%H%M%S")
    (pasta / "saidas").mkdir(parents=True)
    cliente = anthropic.Anthropic()

    campos = ["id", "repeticao", "condicao", "ok_1a_tentativa", "ok_final", "tentativas",
              "bytes_1a", "bytes_saida", "tokens_saida_total", "erro_1a"]
    with open(pasta / "resultados.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=campos)
        w.writeheader()
        for rep in range(1, args.repeticoes + 1):
            for a in animacoes:
                for condicao in ("blocos", "threejs"):
                    print(f"[{rep}] {a['id']} {condicao}...", file=sys.stderr, flush=True)
                    if condicao == "blocos":
                        r = gerar_blocos(a["pedido"], args.tentativas, args.esforco)
                        ext = "json"
                    else:
                        r = gerar_threejs(cliente, a["pedido"], args.tentativas, args.esforco)
                        ext = "js"
                    t = r["tentativas"]
                    (pasta / "saidas" / f"{a['id']}-{rep}-{condicao}.{ext}").write_text(
                        r["saida"], encoding="utf-8")
                    w.writerow({
                        "id": a["id"], "repeticao": rep, "condicao": condicao,
                        "ok_1a_tentativa": int(t[0]["ok"]),
                        "ok_final": int(r["ok"]),
                        "tentativas": len(t),
                        # tamanho do texto da 1a resposta (bytes UTF-8)
                        "bytes_1a": t[0].get("bytes", 0),
                        # tamanho da saída final aceita (JSON compacto ou código)
                        "bytes_saida": len(r["saida"].encode()),
                        # tokens de saída somando todas as tentativas
                        "tokens_saida_total": r["uso"]["output_tokens"],
                        "erro_1a": "; ".join(t[0]["erros"])[:300],
                    })
                    f.flush()
    print(f"resultados em {pasta}", file=sys.stderr)


if __name__ == "__main__":
    main()
