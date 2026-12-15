import * as THREE from 'three';

/** Cria uma cena Three.js básica (câmera, luz, chão) dentro do elemento dado. */
export function criarCena(elemento) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(window.devicePixelRatio);
  elemento.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1e1e24);

  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
  camera.position.set(0, 3, 10);
  camera.lookAt(0, 1, 0);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x444444, 1.5));
  const sol = new THREE.DirectionalLight(0xffffff, 2);
  sol.position.set(5, 10, 7);
  scene.add(sol);
  scene.add(new THREE.GridHelper(20, 20, 0x555555, 0x333333));

  const relogio = new THREE.Clock();
  const mixers = new Set();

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
    renderer.render(scene, camera);
  });

  return { THREE, scene, camera, renderer, mixers };
}
