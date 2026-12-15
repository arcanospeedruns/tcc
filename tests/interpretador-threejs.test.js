// Testes do backend Three.js (precisa do pacote "three" instalado).
import { test } from 'vitest';
import assert from 'node:assert/strict';
import * as THREE from 'three';

import { montarAnimacao } from '../src/interpretador/backends/threejs.js';

const ast = {
  versao: 1,
  objetos: [{
    id: 'bola', forma: 'esfera', cor: '#ff5533', posicao: [0, 0, 0],
    sequencia: [
      { tipo: 'arco', para: [2, 0, 0], altura: 1, duracao: 1 },
      { tipo: 'girar', para: [0, 270, 0], duracao: 1 },
      { tipo: 'comprimir_esticar', fator: 0.7, duracao: 0.6 },
    ],
  }],
};

test('gera AnimationClip com tracks nomeadas pelo id do objeto', () => {
  const { clip, grupo } = montarAnimacao(THREE, ast);
  assert.equal(clip.duration, 2.6);
  assert.deepEqual(clip.tracks.map((t) => t.name).sort(), ['bola.position', 'bola.quaternion', 'bola.scale']);
  assert.ok(clip.validate());
  assert.equal(grupo.getObjectByName('bola').type, 'Mesh');
});

test('AnimationMixer leva o mesh aos valores esperados', () => {
  const { mixer, grupo } = montarAnimacao(THREE, ast);
  const bola = grupo.getObjectByName('bola');
  mixer.update(0.5);
  assert.ok(Math.abs(bola.position.x - 1) < 1e-3 && Math.abs(bola.position.y - 1) < 1e-3, 'topo do arco');
  mixer.update(1.5); // t = 2.0: fim do girar
  const esperado = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), THREE.MathUtils.degToRad(270));
  assert.ok(Math.abs(Math.abs(bola.quaternion.dot(esperado)) - 1) < 1e-4, 'girou 270° em Y');
  mixer.update(1); // passou do fim: LoopOnce segura o último quadro
  assert.ok(Math.abs(bola.scale.y - 1) < 1e-6);
  assert.ok(Math.abs(bola.position.x - 2) < 1e-6);
});

test('câmera vira dois marcadores animados (posição e alvo), sem mesh', () => {
  const comCamera = { ...ast, camera: { posicao: [0, 3, 10], olhar: [0, 0, 0], sequencia: [
    { tipo: 'olhar_para', para: [2, 0, 0], duracao: 1 },
  ] } };
  const { grupo, clip, mixer } = montarAnimacao(THREE, comCamera);
  assert.ok(clip.tracks.some((t) => t.name === 'camera_alvo.position'));
  assert.equal(grupo.getObjectByName('camera').type, 'Object3D');
  mixer.update(1);
  assert.deepEqual(grupo.getObjectByName('camera_alvo').position.toArray().map((v) => Math.round(v * 1e6) / 1e6), [2, 0, 0]);
});
