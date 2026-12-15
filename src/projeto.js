// Salvar e abrir projetos: o arquivo é o mesmo JSON que o Blockly gera
// (igual aos exemplos/*.workspace.json), então um exemplo também pode ser aberto.

export const CHAVE = 'animablocos:projeto'; // nome usado no armazenamento do navegador

/** Todos os "type" de blocos dentro do JSON (blocos encaixados ficam em inputs/next). */
function tiposDeBloco(no, achados = []) {
  if (Array.isArray(no)) no.forEach((filho) => tiposDeBloco(filho, achados));
  else if (no && typeof no === 'object') {
    if (typeof no.type === 'string') achados.push(no.type);
    Object.values(no).forEach((filho) => tiposDeBloco(filho, achados));
  }
  return achados;
}

/**
 * Lê o texto de um arquivo salvo e devolve o estado para o Blockly carregar.
 * Lança Error com mensagem em português quando o arquivo não serve.
 * @param {string} texto
 * @param {string[]} tiposConhecidos blocos registrados no editor
 */
export function lerProjeto(texto, tiposConhecidos) {
  let estado;
  try {
    estado = JSON.parse(texto);
  } catch {
    throw new Error('O arquivo não é um projeto do Animablocos (não é um JSON válido).');
  }
  const blocos = estado?.blocks?.blocks;
  if (!estado || typeof estado !== 'object' || Array.isArray(estado) || (estado.blocks && !Array.isArray(blocos))) {
    throw new Error('O arquivo é JSON, mas não tem blocos do Animablocos.');
  }
  const desconhecidos = [...new Set(tiposDeBloco(blocos ?? []))].filter((t) => !tiposConhecidos.includes(t));
  if (desconhecidos.length) throw new Error(`O arquivo tem blocos que o Animablocos não conhece: ${desconhecidos.join(', ')}.`);
  return estado;
}

/** Salvamento automático: guarda o projeto no navegador (localStorage). */
export function guardar(armazenamento, estado) {
  armazenamento.setItem(CHAVE, JSON.stringify(estado));
}

/** Devolve o projeto guardado no navegador, ou null se não houver (ou estiver estragado). */
export function recuperar(armazenamento, tiposConhecidos) {
  const texto = armazenamento.getItem(CHAVE);
  if (!texto) return null;
  try {
    return lerProjeto(texto, tiposConhecidos);
  } catch {
    return null;
  }
}
