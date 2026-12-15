// Backend Three.js (add-on): trilhas de keyframes -> AnimationClip.
//
// O núcleo do interpretador não depende do Three.js. Este arquivo só
// traduz as trilhas genéricas para as classes de animação do Three.js:
//   posicao -> VectorKeyframeTrack     "<id>.position"
//   escala  -> VectorKeyframeTrack     "<id>.scale"
//   rotacao -> QuaternionKeyframeTrack "<id>.quaternion" (graus -> quaternion)
//   alvo    -> VectorKeyframeTrack     "<id>_alvo.position" (só a câmera)
// O THREE é recebido por parâmetro para o núcleo continuar sem dependências.

import { astParaTimeline } from '../timeline.js';
import { amostrarTimeline } from '../amostragem.js';

const NOMES = { posicao: 'position', escala: 'scale', rotacao: 'quaternion' };

/** Cria um AnimationClip único com as trilhas de todos os objetos. */
export function criarClip(THREE, timeline, trilhas, nome = 'programa') {
  const tracks = trilhas.map((t) => {
    const nomeTrack = t.propriedade === 'alvo' ? `${t.objeto}_alvo.position` : `${t.objeto}.${NOMES[t.propriedade]}`;
    if (t.propriedade === 'rotacao') {
      return new THREE.QuaternionKeyframeTrack(nomeTrack, t.tempos, quaternions(THREE, t.valores));
    }
    return new THREE.VectorKeyframeTrack(nomeTrack, t.tempos, t.valores.flat());
  });
  return new THREE.AnimationClip(nome, timeline.duracao, tracks);
}

// Graus (Euler XYZ) -> quaternions, mantendo o sinal contínuo para a
// interpolação (slerp) não dar a volta pelo caminho mais longo.
function quaternions(THREE, valores) {
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const r = THREE.MathUtils.degToRad;
  const saida = [];
  let ant = null;
  for (const [x, y, z] of valores) {
    q.setFromEuler(e.set(r(x), r(y), r(z), 'XYZ'));
    if (ant && ant.dot(q) < 0) q.set(-q.x, -q.y, -q.z, -q.w);
    saida.push(q.x, q.y, q.z, q.w);
    ant = q.clone();
  }
  return saida;
}

const GEOMETRIAS = {
  esfera: (T) => new T.SphereGeometry(0.5, 32, 16),
  cubo: (T) => new T.BoxGeometry(1, 1, 1),
  cone: (T) => new T.ConeGeometry(0.5, 1, 32),
  cilindro: (T) => new T.CylinderGeometry(0.5, 0.5, 1, 32),
};

/**
 * Cria os meshes da AST (nome do mesh = id do objeto, usado pelas trilhas).
 * A câmera vira dois Object3D invisíveis, "camera" e "camera_alvo"; quem
 * desenha a cena copia a posição deles para a câmera real (ver src/cena.js).
 */
export function criarObjetos(THREE, timeline) {
  const grupo = new THREE.Group();
  grupo.name = 'objetos-animacao';
  for (const [id, o] of Object.entries(timeline.objetos)) {
    if (o.forma === 'camera') {
      for (const [nome, pos] of [[id, o.inicial.posicao], [`${id}_alvo`, o.inicial.alvo]]) {
        const marcador = new THREE.Object3D();
        marcador.name = nome;
        marcador.position.fromArray(pos);
        grupo.add(marcador);
      }
      continue;
    }
    const geo = (GEOMETRIAS[o.forma] ?? GEOMETRIAS.cubo)(THREE);
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: o.cor ?? '#4488ff' }));
    mesh.name = id;
    const r = THREE.MathUtils.degToRad;
    mesh.position.fromArray(o.inicial.posicao);
    mesh.rotation.set(r(o.inicial.rotacao[0]), r(o.inicial.rotacao[1]), r(o.inicial.rotacao[2]));
    mesh.scale.fromArray(o.inicial.escala);
    grupo.add(mesh);
  }
  return grupo;
}

/**
 * Atalho: AST -> { grupo, clip, mixer, acao }. Adicione "grupo" à cena e
 * chame mixer.update(delta) a cada quadro.
 */
export function montarAnimacao(THREE, ast, { fps = 30, repetir = false } = {}) {
  const timeline = astParaTimeline(ast);
  const trilhas = amostrarTimeline(timeline, { fps });
  const grupo = criarObjetos(THREE, timeline);
  const clip = criarClip(THREE, timeline, trilhas);
  const mixer = new THREE.AnimationMixer(grupo);
  const acao = mixer.clipAction(clip);
  if (!repetir) {
    acao.setLoop(THREE.LoopOnce, 1);
    acao.clampWhenFinished = true;
  }
  acao.play();
  return { timeline, trilhas, grupo, clip, mixer, acao };
}
