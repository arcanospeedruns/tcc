#!/usr/bin/env node
// Linha de comando do add-on de IA.
//
//   node src/ia/cli.js "uma bola quicando três vezes"
//   node src/ia/cli.js --tentativas 1 --relatorio "..."   (usado pelo experimento)
//   node src/ia/cli.js --saida bola.json "..."
//
// Credencial: ANTHROPIC_API_KEY no ambiente (ou `ant auth login`).
// Roda em Node, não no navegador: a chave nunca vai para o front-end.
import { writeFileSync } from 'node:fs';
import Anthropic from '@anthropic-ai/sdk';
import { parseArgs } from 'node:util';
import { gerarBlocos, MODELO_PADRAO } from './gerar-blocos.js';
import { carregarContexto } from './contexto.js';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    tentativas: { type: 'string', default: '3' },
    saida: { type: 'string' },
    modelo: { type: 'string', default: MODELO_PADRAO },
    esforco: { type: 'string', default: 'medium' },
    'sem-exemplos': { type: 'boolean', default: false },
    'sem-fallback': { type: 'boolean', default: false },
    relatorio: { type: 'boolean', default: false },
  },
});

const pedido = positionals.join(' ').trim();
if (!pedido) {
  console.error('uso: node src/ia/cli.js [--tentativas N] [--saida arq.json] [--relatorio] "pedido"');
  process.exit(2);
}

const ctx = carregarContexto();
let r;
try {
  r = await gerarBlocos(pedido, {
    definicoes: ctx.definicoes,
    exemplos: values['sem-exemplos'] ? [] : ctx.exemplos,
    validacaoExtra: ctx.validacaoExtra,
    maxTentativas: Number(values.tentativas),
    modelo: values.modelo,
    esforco: values.esforco,
    fallback: !values['sem-fallback'],
  });
} catch (e) {
  if (e instanceof Anthropic.AuthenticationError || /api.?key|credential/i.test(e.message)) {
    console.error('Sem credencial da API: defina ANTHROPIC_API_KEY (ou rode `ant auth login`).');
  } else if (e instanceof Anthropic.RateLimitError) {
    console.error('Limite de uso da API atingido; tente de novo mais tarde.');
  } else if (e instanceof Anthropic.APIError) {
    console.error(`Erro da API (${e.status}): ${e.message}`);
  } else {
    console.error(`Erro: ${e.message}`);
  }
  process.exit(3);
}

if (values.saida && r.ok) writeFileSync(values.saida, JSON.stringify(r.workspace, null, 2));

if (values.relatorio) {
  // Uma linha JSON para o script Python do experimento.
  process.stdout.write(JSON.stringify(r) + '\n');
} else if (r.ok) {
  if (!values.saida) console.log(JSON.stringify(r.workspace, null, 2));
  console.error(`ok em ${r.tentativas.length} tentativa(s)`);
} else {
  console.error('falhou:');
  for (const t of r.tentativas) console.error(`  tentativa ${t.n}: ${t.erros.join('; ')}`);
}
process.exit(r.ok ? 0 : 1);
