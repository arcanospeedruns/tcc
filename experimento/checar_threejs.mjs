// Checa se um código Three.js gerado pela IA roda e produz animação.
//
//   node --permission --allow-fs-read=<raiz> experimento/checar_threejs.mjs arquivo.js
//
// Contrato pedido à IA: o arquivo define `function criarAnimacao(THREE)` que
// devolve { cena: THREE.Scene, clipes: THREE.AnimationClip[] }.
// Critério de erro (mesmo espírito da validação dos blocos):
//   sintaxe inválida, exceção ao executar, retorno fora do contrato,
//   clipe vazio ou inválido (clip.validate()), exceção no AnimationMixer.
// Sem WebGL: só a parte de cena/animação do Three.js, que roda no Node.
//
// AVISO: isto executa código gerado por IA. O script Python roda este
// arquivo com o modelo de permissões do Node (sem escrita em disco, sem
// processos filhos) e com tempo limite. Não é uma sandbox completa
// (rede continua liberada): rode só na máquina de quem faz o experimento.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import * as THREE from 'three';

function resultado(ok, erro, extra = {}) {
  process.stdout.write(JSON.stringify({ ok, erro, ...extra }) + '\n');
  process.exit(0);
}

// O Three.js avisa (sem lançar exceção) quando uma trilha aponta para um
// objeto ou propriedade que não existe. Isso conta como erro.
const avisos = [];
console.warn = console.error = (...a) => avisos.push(a.join(' '));

const codigo = readFileSync(process.argv[2], 'utf8');
const contexto = vm.createContext({ console: { log() {}, warn() {}, error() {} }, Math });
try {
  new vm.Script(codigo, { filename: 'gerado.js' });
} catch (e) {
  resultado(false, `sintaxe: ${e.message}`);
}
try {
  vm.runInContext(codigo, contexto, { timeout: 5000 });
  if (typeof contexto.criarAnimacao !== 'function') {
    resultado(false, 'contrato: função criarAnimacao(THREE) não definida');
  }
  const saida = contexto.criarAnimacao(THREE);
  if (!(saida?.cena instanceof THREE.Scene)) resultado(false, 'contrato: "cena" não é THREE.Scene');
  const clipes = saida.clipes;
  if (!Array.isArray(clipes) || clipes.length === 0) resultado(false, 'contrato: nenhum clipe');
  let trilhas = 0;
  for (const c of clipes) {
    if (!(c instanceof THREE.AnimationClip)) resultado(false, 'contrato: item não é AnimationClip');
    if (!c.validate()) resultado(false, `clipe inválido: ${c.name}`);
    if (c.tracks.length === 0 || !(c.duration > 0)) resultado(false, `clipe vazio: ${c.name}`);
    trilhas += c.tracks.length;
  }
  const mixer = new THREE.AnimationMixer(saida.cena);
  for (const c of clipes) mixer.clipAction(c).play();
  for (let i = 0; i < 120; i++) mixer.update(1 / 30);
  const quebrados = avisos.filter((a) => /PropertyBinding|No target node|wasn't found/i.test(a));
  if (quebrados.length) resultado(false, `trilha sem alvo: ${quebrados[0].slice(0, 200)}`);
  resultado(true, null, { clipes: clipes.length, trilhas });
} catch (e) {
  resultado(false, `execução: ${e?.message ?? e}`);
}
