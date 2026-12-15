import * as THREE from 'three';

/** Cria uma cena Three.js básica (câmera, luz, chão) dentro do elemento dado. */
export function criarCena(elemento) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(window.devicePixelRatio);
  elemento.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xffffff); // palco branco, como no Scratch

  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
  const cameraPadrao = () => {
    camera.position.set(0, 4, 13);
    camera.lookAt(0, 1, 0);
  };
  cameraPadrao();

  scene.add(new THREE.HemisphereLight(0xffffff, 0x444444, 1.5));
  const sol = new THREE.DirectionalLight(0xffffff, 2);
  sol.position.set(5, 10, 7);
  scene.add(sol);
  // Chão meio metro abaixo de y = 0: objetos de tamanho 1 em y = 0 ficam apoiados nele.
  const chao = new THREE.GridHelper(20, 20, 0xb8c4d6, 0xdde4ee);
  chao.position.y = -0.5;
  scene.add(chao);

  const relogio = new THREE.Clock();
  const mixers = new Set();
  const cena = { THREE, scene, camera, renderer, mixers, seguir: null };

  function redimensionar() {
    const { clientWidth: w, clientHeight: h } = elemento;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(redimensionar).observe(elemento);
  redimensionar();

  renderer.setAnimationLoop(() => {
    const dt = relogio.getDelta();
    for (const m of mixers) m.update(dt);
    // Encenação: o programa controla a câmera (interpretar() preenche "seguir").
    if (cena.seguir) {
      camera.position.copy(cena.seguir.posicao.position);
      camera.lookAt(cena.seguir.alvo.position);
    } else cameraPadrao();
    renderer.render(scene, camera);
  });

  return cena;
}
