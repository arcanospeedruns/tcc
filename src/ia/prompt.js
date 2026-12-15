// Monta o prompt de sistema: regras + catálogo de blocos + exemplos.
// O catálogo vem das definições, então não fica desatualizado.
import { descreverBlocos } from './gerar-schema.js';

/**
 * @param {Array<object>} definicoes
 * @param {Array<{pedido: string, workspace: object}>} exemplos
 */
export function montarPromptSistema(definicoes, exemplos = []) {
  const partes = [
    `Você converte pedidos de animação, escritos em português, em blocos de uma
linguagem visual baseada no Blockly. Cada bloco representa um princípio da
animação (comprimir e esticar, antecipação, aceleração e desaceleração, arcos,
timing, continuidade do movimento etc.).

Sua resposta é SOMENTE o JSON de um workspace do Blockly, dentro de um bloco
\`\`\`json. Nada de código JavaScript ou Three.js, nada de explicação fora do JSON.

Regras do formato:
- Raiz: {"blocks": {"languageVersion": 0, "blocks": [ ...pilhas... ]}}.
- Cada bloco: {"type": ..., "fields": {...}, "inputs": {...}, "next": {"block": ...}}.
- "next" encaixa o bloco seguinte embaixo; "inputs.NOME.block" coloca uma pilha dentro.
- Use apenas os tipos e campos do catálogo abaixo, com todos os campos preenchidos.
- Valores de lista (dropdown) usam exatamente um dos valores listados no catálogo.
- No topo do workspace só ficam blocos marcados "só no topo"; as instruções
  vão dentro deles.
- Números respeitam as faixas indicadas. Tempos em segundos.
- Se o pedido pedir algo que os blocos não conseguem expressar, faça a
  aproximação mais próxima com os blocos que existem.`,
    `<catalogo_de_blocos>\n${descreverBlocos(definicoes)}\n</catalogo_de_blocos>`,
  ];
  if (exemplos.length) {
    const ex = exemplos
      .map(
        (e, i) =>
          `<exemplo n="${i + 1}">\nPedido: ${e.pedido}\n\`\`\`json\n${JSON.stringify(
            e.workspace,
            null,
            1,
          )}\n\`\`\`\n</exemplo>`,
      )
      .join('\n');
    partes.push(`<exemplos>\n${ex}\n</exemplos>`);
  }
  return partes.join('\n\n');
}

/** Mensagem de correção enviada quando a saída falha na validação. */
export function mensagemDeCorrecao(erros) {
  return `O JSON não passou na validação. Erros:
${erros.map((e) => `- ${e}`).join('\n')}

Corrija só o necessário e responda de novo com o workspace completo em \`\`\`json.`;
}
