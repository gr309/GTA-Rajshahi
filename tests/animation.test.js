import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { CharacterLoader } from '../src/player/CharacterLoader.js';
import { Player } from '../src/player/Player.js';
import { PlayerAnimation } from '../src/player/PlayerAnimation.js';

const charConfigPath = path.resolve('public/assets/characters/default/character.config.json');
const charConfig = JSON.parse(fs.readFileSync(charConfigPath, 'utf8'));

test('default character.config.json passes CharacterLoader validation and references existing GLB', () => {
  const validated = CharacterLoader.validateConfig(charConfig);
  assert.equal(validated.targetHeight, 1.8);
  assert.ok(validated.animationClips.IDLE);
  assert.ok(validated.animationClips.WALK);
  assert.ok(validated.animationClips.RUN);
  assert.ok(validated.animationClips.JUMP);
  assert.ok(validated.animationClips.FALL);
  assert.ok(validated.animationClips.LAND);

  const glbPath = path.resolve('public', validated.modelUrl.replace(/^\//, ''));
  assert.ok(fs.existsSync(glbPath), `Missing GLB file at ${glbPath}`);
});

test('CharacterLoader.validateConfig rejects invalid configurations', () => {
  assert.throws(() => CharacterLoader.validateConfig(null));
  assert.throws(() => CharacterLoader.validateConfig({ targetHeight: 1.8, animationClips: {} }));
  assert.throws(() =>
    CharacterLoader.validateConfig({ modelUrl: '/a.glb', targetHeight: -1, animationClips: {} })
  );
});

test('CharacterLoader.normalizeModel scales arbitrary character height to 1.8m and aligns feet at y=0', () => {
  const group = new THREE.Group();
  // Create a 3.6m tall mesh whose feet start at y = 0.5
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.8, 3.6, 0.5),
    new THREE.MeshStandardMaterial()
  );
  mesh.position.set(1.2, 2.3, -0.4); // minY=0.5, maxY=4.1
  group.add(mesh);

  const normalized = CharacterLoader.normalizeModel(group, {
    targetHeight: 1.8,
    facingOffsetYaw: 0,
  });

  const box = new THREE.Box3().setFromObject(normalized.root);
  const height = box.max.y - box.min.y;
  assert.ok(Math.abs(height - 1.8) < 1e-4, `Expected height 1.8, got ${height}`);
  assert.ok(Math.abs(box.min.y) < 1e-4, `Expected feet at y=0, got minY=${box.min.y}`);
  assert.equal(mesh.castShadow, true);
  assert.equal(mesh.receiveShadow, true);
});

test('CharacterLoader.loadCharacter falls back gracefully when config/asset is missing', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response('Not Found', { status: 404 });
  try {
    const result = await CharacterLoader.loadCharacter('/assets/characters/missing/character.config.json');
    assert.equal(result.status, 'fallback');
    assert.equal(result.isFallback, true);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('PlayerAnimation transitions across IDLE, WALK, RUN, JUMP, FALL, LAND with AnimationMixer', () => {
  const player = new Player();
  const root = new THREE.Group();
  const bone = new THREE.Object3D();
  bone.name = 'Hips';
  root.add(bone);

  const makeClip = (name, dur = 1.0) =>
    new THREE.AnimationClip(name, dur, [
      new THREE.VectorKeyframeTrack('Hips.position', [0, dur], [0, 0, 0, 0, 0, 0]),
    ]);

  const clips = [
    makeClip(charConfig.animationClips.IDLE.clip, 2.0),
    makeClip(charConfig.animationClips.WALK.clip, 1.2),
    makeClip(charConfig.animationClips.RUN.clip, 0.7),
    makeClip(charConfig.animationClips.JUMP.clip, 0.5),
    makeClip(charConfig.animationClips.FALL.clip, 1.5),
    makeClip(charConfig.animationClips.LAND.clip, 0.6),
    makeClip(charConfig.animationClips.DRIVING.clip, 1.6),
  ];

  const bindings = CharacterLoader.buildClipBindings(charConfig, clips);
  player.setModel(root, clips, {
    clipBindings: bindings,
    status: 'loaded',
    isFallback: false,
    name: 'Test Humanoid',
  });

  const anim = new PlayerAnimation(player);
  anim.initMixerFromPlayer();
  assert.equal(anim.state, 'IDLE');
  assert.equal(anim.clipName, charConfig.animationClips.IDLE.clip);

  // Walk
  player.horizontalSpeed = 2.5;
  player.isRunning = false;
  anim.update(0.016);
  assert.equal(anim.state, 'WALK');
  assert.equal(anim.clipName, charConfig.animationClips.WALK.clip);

  // Run
  player.horizontalSpeed = 5.5;
  player.isRunning = true;
  anim.update(0.016);
  assert.equal(anim.state, 'RUN');
  assert.equal(anim.clipName, charConfig.animationClips.RUN.clip);

  // Jump
  player.grounded = false;
  player.velocity.y = 7.4;
  anim.update(0.016);
  assert.equal(anim.state, 'JUMP');
  assert.equal(anim.clipName, charConfig.animationClips.JUMP.clip);

  // Fall
  player.velocity.y = -2.5;
  anim.update(0.25);
  assert.equal(anim.state, 'FALL');
  assert.equal(anim.clipName, charConfig.animationClips.FALL.clip);

  // Land after sustained airtime
  player.grounded = true;
  player.velocity.y = 0;
  player.horizontalSpeed = 0.0;
  player.isRunning = false;
  anim.update(0.016);
  assert.equal(anim.state, 'LAND');
  assert.equal(anim.clipName, charConfig.animationClips.LAND.clip);

  // Return to IDLE after land duration
  anim.update(0.3);
  assert.equal(anim.state, 'IDLE');
  assert.equal(anim.clipName, charConfig.animationClips.IDLE.clip);

  // Reset & Dispose cleanly
  anim.reset();
  assert.equal(anim.state, 'IDLE');
  anim.dispose();
  player.dispose();
});

test('PlayerAnimation avoids FALL/LAND flicker on brief 0.14m curb step-down', () => {
  const player = new Player();
  const anim = new PlayerAnimation(player);

  player.grounded = true;
  player.horizontalSpeed = 2.5;
  anim.update(0.016);
  assert.equal(anim.state, 'WALK');

  // Brief ~0.08s step-off drop
  player.grounded = false;
  player.velocity.y = -0.8;
  anim.update(0.08);
  assert.equal(anim.state, 'WALK');

  // Back on asphalt road
  player.grounded = true;
  player.velocity.y = 0;
  anim.update(0.016);
  assert.equal(anim.state, 'WALK');
});

test('Player model replacement and procedural fallback work cleanly', () => {
  const player = new Player();
  assert.equal(player.isFallback, true);
  assert.ok(player.rig !== null);

  const customRoot = new THREE.Group();
  customRoot.add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.8, 0.5), new THREE.MeshStandardMaterial()));
  player.setModel(customRoot, [], { status: 'loaded', isFallback: false, name: 'Custom' });
  assert.equal(player.isFallback, false);
  assert.equal(player.rig, null);
  assert.equal(player.modelStatus, 'loaded');

  player.useProceduralFallback();
  assert.equal(player.isFallback, true);
  assert.ok(player.rig !== null);
  player.dispose();
});
