// Princípio: aceleração e desaceleração (slow in / slow out).
// Cada função recebe t em [0, 1] e devolve o progresso em [0, 1].
// Usamos curvas cúbicas por serem simples, contínuas e fáceis de explicar no texto.

export const SUAVIZACOES = {
  linear: (t) => t,
  // "entrada": começa devagar e acelera (ease-in)
  entrada: (t) => t * t * t,
  // "saida": começa rápido e desacelera (ease-out)
  saida: (t) => 1 - Math.pow(1 - t, 3),
  // "entrada_saida": devagar no começo e no fim (ease-in-out)
  entrada_saida: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
};

export function funcaoSuavizacao(nome = 'linear') {
  const f = SUAVIZACOES[nome];
  if (!f) throw new Error(`suavização desconhecida: "${nome}"`);
  return f;
}
