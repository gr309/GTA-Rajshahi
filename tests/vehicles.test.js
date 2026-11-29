import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { VehicleRegistry } from '../src/vehicles/VehicleRegistry.js';
import { VehicleAssetLoader } from '../src/vehicles/VehicleAssetLoader.js';
import { Vehicle } from '../src/vehicles/Vehicle.js';
import { VehiclePhysics } from '../src/vehicles/VehiclePhysics.js';
import { VehicleInteraction } from '../src/vehicles/VehicleInteraction.js';
import { VehicleManager } from '../src/vehicles/VehicleManager.js';
import { VehicleController } from '../src/vehicles/VehicleController.js';
import { VehicleAudio } from '../src/vehicles/VehicleAudio.js';
import { VehicleCamera } from '../src/camera/VehicleCamera.js';
import { Player } from '../src/player/Player.js';
import { PlayerAnimation } from '../src/player/PlayerAnimation.js';
import { PlayerStateManager, PLAYER_STATES } from '../src/player/PlayerStateManager.js';
import { PhysicsWorld } from '../src/physics/PhysicsWorld.js';
import { CollisionSystem } from '../src/physics/CollisionSystem.js';
import { GeoBuildingGenerator } from '../src/world/geo/GeoBuildingGenerator.js';
import { AssetManager } from '../src/core/AssetManager.js';

function createMockInput() {
  const down = new Set();
  const pressed = new Set();
  return {
    down,
    pressed,
    mouseDeltaX: 0,
    mouseDeltaY: 0,
    isKeyDown: (code) => down.has(code),
    consumeKeyPress: (code) => {
      if (!pressed.has(code)) return false;
      pressed.delete(code);
      return true;
    },
    consumeMouseDelta(out) {
      out.x = this.mouseDeltaX;
      out.y = this.mouseDeltaY;
      this.mouseDeltaX = 0;
      this.mouseDeltaY = 0;
      return out;
    },
    consumeWheelDelta: () => 0,
  };
}

test('all three vehicle configs pass validation and preserve speed hierarchy', () => {
  const types = VehicleRegistry.listTypes();
  assert.deepEqual(types.sort(), ['auto-rickshaw', 'motorcycle', 'sedan']);

  const loaded = {};
  for (const typeId of types) {
    const cfgPath = path.resolve(`public/assets/vehicles/${typeId}/vehicle.config.json`);
    assert.ok(fs.existsSync(cfgPath), `Missing config at ${cfgPath}`);
    const raw = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
    loaded[typeId] = VehicleAssetLoader.validateConfig(raw);
  }

  assert.equal(loaded['auto-rickshaw'].maxSpeedKmh, 35);
  assert.equal(loaded['motorcycle'].maxSpeedKmh, 80);
  assert.equal(loaded['sedan'].maxSpeedKmh, 100);
  assert.ok(loaded['auto-rickshaw'].maxSpeedKmh < loaded['motorcycle'].maxSpeedKmh);
  assert.ok(loaded['motorcycle'].maxSpeedKmh < loaded['sedan'].maxSpeedKmh);
});

test('VehicleAssetLoader handles invalid config and missing GLB with graceful fallback', async () => {
  assert.throws(() => VehicleAssetLoader.validateConfig(null));
  assert.throws(() => VehicleAssetLoader.validateConfig({ id: 'bad', name: 'Bad' }));

  const fallbackCfg = await VehicleAssetLoader.loadConfig('auto-rickshaw');
  assert.equal(fallbackCfg.id, 'auto-rickshaw');
  assert.equal(fallbackCfg.maxSpeedKmh, 35);

  const glbFallback = await VehicleAssetLoader.loadGLBModel({
    ...fallbackCfg,
    modelUrl: '/non-existent-vehicle.glb',
  });
  assert.equal(glbFallback.root, null);
  assert.equal(glbFallback.isFallback, true);
});

test('VehicleManager spawns all 3 categories on shaheb-bazar and padma-para without overlaps', async () => {
  const shahebData = JSON.parse(
    fs.readFileSync(path.resolve('public/maps/rajshahi/shaheb-bazar/world.json'), 'utf8')
  );
  const padmaData = JSON.parse(
    fs.readFileSync(path.resolve('public/maps/neighborhood-v1.json'), 'utf8')
  );

  for (const [label, mapData, spawn] of [
    ['shaheb-bazar', shahebData, shahebData.spawn],
    ['padma-para', padmaData, { x: 6.3, y: 0.14, z: 6.3, yaw: 0 }],
  ]) {
    const scene = new THREE.Scene();
    const assets = new AssetManager();
    const physics = new PhysicsWorld();
    physics.setPlayableBounds(mapData.bounds.width, mapData.bounds.depth);

    if (mapData.kind === 'geo') {
      const bldGen = new GeoBuildingGenerator(assets, physics);
      bldGen.build(mapData.buildings, []);
    } else {
      for (const b of mapData.buildings) {
        const hw = b.width * 0.5;
        const hd = b.depth * 0.5;
        physics.addStaticBox(b.id, b.x - hw, 0, b.z - hd, b.x + hw, b.floors * 3.5, b.z + hd);
      }
    }

    const manager = new VehicleManager(scene, assets, physics);
    const fleet = await manager.spawnForMap(mapData, spawn);

    assert.equal(fleet.length, 7, `${label} expected 7 spawned vehicles`);
    const counts = { 'auto-rickshaw': 0, sedan: 0, motorcycle: 0 };
    for (let i = 0; i < fleet.length; i += 1) {
      const v = fleet[i];
      counts[v.config.id] += 1;
      assert.ok(Math.abs(v.position.x) < physics.playableLimitX);
      assert.ok(Math.abs(v.position.z) < physics.playableLimitZ);

      for (let j = i + 1; j < fleet.length; j += 1) {
        const dist = v.position.distanceTo(fleet[j].position);
        assert.ok(dist >= 4.0, `${label} vehicles ${i} and ${j} too close (${dist.toFixed(2)}m)`);
      }
    }

    assert.equal(counts['auto-rickshaw'], 3, `${label} auto-rickshaw count`);
    assert.equal(counts.sedan, 2, `${label} sedan count`);
    assert.equal(counts.motorcycle, 2, `${label} motorcycle count`);

    manager.dispose();
    assets.dispose();
  }
});

test('VehiclePhysics accelerates, brakes, reverses, steers, and clamps max speed per category', () => {
  const physics = new PhysicsWorld();
  physics.setPlayableBounds(500, 500);
  const vp = new VehiclePhysics(physics);

  const auto = new Vehicle('auto-1', VehicleRegistry.getDefaults('auto-rickshaw'), { x: 0, y: 0, z: 0, yaw: 0 });
  const sedan = new Vehicle('sedan-1', VehicleRegistry.getDefaults('sedan'), { x: 10, y: 0, z: 0, yaw: 0 });
  const moto = new Vehicle('moto-1', VehicleRegistry.getDefaults('motorcycle'), { x: 20, y: 0, z: 0, yaw: 0 });

  for (let i = 0; i < 400; i += 1) {
    vp.step(auto, { throttle: 1, brake: 0, steer: 0, handbrake: false }, 1 / 60, [auto]);
    vp.step(sedan, { throttle: 1, brake: 0, steer: 0, handbrake: false }, 1 / 60, [sedan]);
    vp.step(moto, { throttle: 1, brake: 0, steer: 0, handbrake: false }, 1 / 60, [moto]);
  }

  assert.ok(auto.speedKmh <= 35.1 && auto.speedKmh > 33.5, `Auto speed=${auto.speedKmh}`);
  assert.ok(sedan.speedKmh <= 100.1 && sedan.speedKmh > 90, `Sedan speed=${sedan.speedKmh}`);
  assert.ok(moto.speedKmh <= 80.1 && moto.speedKmh > 75, `Moto speed=${moto.speedKmh}`);
  assert.equal(sedan.gearLabel, 'FWD');

  // Brake to stop, then reverse
  for (let i = 0; i < 200; i += 1) {
    vp.step(sedan, { throttle: 0, brake: 1, steer: 0, handbrake: false }, 1 / 60, [sedan]);
  }
  assert.ok(sedan.forwardSpeed < 0, 'Should enter reverse after stopping');
  assert.equal(sedan.gearLabel, 'REV');

  // Steer left (+1) while moving forward increases yaw
  auto.reset({ x: 0, y: 0, z: 0, yaw: 0 });
  for (let i = 0; i < 90; i += 1) {
    vp.step(auto, { throttle: 1, brake: 0, steer: 1, handbrake: false }, 1 / 60, [auto]);
  }
  assert.ok(auto.yaw > 0.3, `Expected left steer to increase yaw, got ${auto.yaw}`);
});

test('VehiclePhysics exhibits frame-rate independence across 30 FPS and 120 FPS', () => {
  const physics = new PhysicsWorld();
  physics.setPlayableBounds(500, 500);
  const vp = new VehiclePhysics(physics);

  const runSim = (fps) => {
    const v = new Vehicle('sedan-fps', VehicleRegistry.getDefaults('sedan'), { x: 0, y: 0, z: 0, yaw: 0 });
    const dt = 1 / fps;
    const steps = fps * 2; // 2 seconds
    for (let i = 0; i < steps; i += 1) {
      vp.step(v, { throttle: 1, brake: 0, steer: 0.35, handbrake: false }, dt, [v]);
    }
    return v;
  };

  const v30 = runSim(30);
  const v120 = runSim(120);

  assert.ok(Math.abs(v30.speedKmh - v120.speedKmh) < 1.5);
  assert.ok(Math.abs(v30.yaw - v120.yaw) < 0.08);
  assert.ok(v30.position.distanceTo(v120.position) < 0.7);
});

test('VehiclePhysics prevents penetrating buildings, other vehicles, and world boundaries', () => {
  const physics = new PhysicsWorld();
  physics.setPlayableBounds(100, 100);
  physics.addStaticBox('wall', -5, 0, 12, 5, 6, 20);
  const vp = new VehiclePhysics(physics);

  const v = new Vehicle('auto-col', VehicleRegistry.getDefaults('auto-rickshaw'), { x: 0, y: 0, z: 5, yaw: 0 });
  const parked = new Vehicle('sedan-parked', VehicleRegistry.getDefaults('sedan'), { x: 25, y: 0, z: 12, yaw: 0 });

  // Drive straight into building box at z >= 12
  for (let i = 0; i < 180; i += 1) {
    vp.step(v, { throttle: 1, brake: 0, steer: 0, handbrake: false }, 1 / 60, [v, parked]);
  }
  assert.ok(v.position.z < 11.2, `Vehicle tunneled into building box: z=${v.position.z}`);

  // Drive toward parked sedan
  v.reset({ x: 25, y: 0, z: 4, yaw: 0 });
  for (let i = 0; i < 180; i += 1) {
    vp.step(v, { throttle: 1, brake: 0, steer: 0, handbrake: false }, 1 / 60, [v, parked]);
  }
  const gap = v.position.distanceTo(parked.position);
  assert.ok(gap >= 2.6, `Vehicles overlapped too closely: gap=${gap}`);

  // Drive into +Z world boundary
  v.reset({ x: -20, y: 0, z: 45, yaw: 0 });
  for (let i = 0; i < 180; i += 1) {
    vp.step(v, { throttle: 1, brake: 0, steer: 0, handbrake: false }, 1 / 60, [v]);
  }
  assert.ok(v.position.z <= physics.playableLimitZ);
});

test('On-foot player collides with parked vehicles instead of walking through them', () => {
  const scene = new THREE.Scene();
  const physics = new PhysicsWorld();
  const manager = new VehicleManager(scene, null, physics);
  const parked = new Vehicle('sedan-obs', VehicleRegistry.getDefaults('sedan'), { x: 0, y: 0, z: 0, yaw: 0 });
  manager.vehicles.push(parked);

  const player = new Player();
  player.position.set(0.2, 0.05, 0.3);
  manager.resolvePlayerCollisions(player);

  const inside = CollisionSystem.pointInOBB(
    player.position.x,
    player.position.z,
    parked.position.x,
    parked.position.z,
    parked.yaw,
    parked.dimensions.width * 0.5,
    parked.dimensions.length * 0.5,
    0.05
  );
  assert.equal(inside, false, 'Player should be pushed outside parked vehicle OBB');
});

test('VehicleInteraction, PlayerStateManager, and PlayerAnimation handle enter, DRIVING state, and safe exit', () => {
  const physics = new PhysicsWorld();
  physics.setPlayableBounds(200, 200);
  // Put a wall blocking left-side exit (-X) of vehicle at x=0, z=0
  physics.addStaticBox('left-wall', -3.0, 0, -4, -0.9, 5, 4);

  const vehicle = new Vehicle('auto-int', VehicleRegistry.getDefaults('auto-rickshaw'), { x: 0, y: 0, z: 0, yaw: 0 });
  const player = new Player();
  player.useProceduralFallback();
  player.position.set(2.0, 0.04, 0.5);

  const anim = new PlayerAnimation(player);
  const stateMgr = new PlayerStateManager();
  const interaction = new VehicleInteraction();
  const scratch = new THREE.Vector3();

  const nearest = interaction.findNearestInteractable(player, [vehicle]);
  assert.equal(nearest?.vehicle, vehicle);

  stateMgr.beginEnter(vehicle, player, 0);
  assert.equal(stateMgr.state, PLAYER_STATES.DRIVING);
  assert.equal(vehicle.driver, player);

  anim.setDrivingMode(true);
  anim.update(0.05);
  assert.equal(anim.state, 'DRIVING');

  stateMgr.update(0.016, player, scratch);
  assert.ok(player.position.distanceTo(vehicle.getWorldSeatPosition(scratch)) < 0.01);

  // Reject exit while moving faster than 12 km/h
  vehicle.forwardSpeed = 8.0; // ~28.8 km/h
  const fastExit = interaction.findSafeExitPose(vehicle, physics, [vehicle], player.radius, player.height);
  assert.equal(fastExit.ok, false);

  // Stop vehicle and verify exit chooses clear right side instead of blocked left wall
  vehicle.forwardSpeed = 0;
  const safeExit = interaction.findSafeExitPose(vehicle, physics, [vehicle], player.radius, player.height);
  assert.equal(safeExit.ok, true);
  assert.ok(safeExit.pose.x > 0.8, `Expected safe exit on clear right side (+X), got x=${safeExit.pose.x}`);

  stateMgr.beginExit(safeExit.pose, player, 0);
  assert.equal(stateMgr.state, PLAYER_STATES.ON_FOOT);
  assert.equal(vehicle.driver, null);

  anim.setDrivingMode(false);
  anim.update(0.05);
  assert.equal(anim.state, 'IDLE');
});

test('VehicleController consumes R for recovery, C for camera switch, and H for horn cleanly', () => {
  const input = createMockInput();
  const ctrl = new VehicleController(input);

  let recovered = 0;
  let camCycled = 0;
  let horned = 0;
  ctrl.onRecoverRequested = () => { recovered += 1; };
  ctrl.onCameraCycleRequested = () => { camCycled += 1; };
  ctrl.onHornTriggered = () => { horned += 1; };

  input.down.add('KeyW');
  input.down.add('KeyD');
  input.down.add('Space');
  input.down.add('KeyH');
  input.pressed.add('KeyR');
  input.pressed.add('KeyC');

  const out = ctrl.sampleInput();
  assert.equal(out.throttle, 1);
  assert.equal(out.steer, -1);
  assert.equal(out.handbrake, true);
  assert.equal(out.hornHeld, true);
  assert.equal(recovered, 1);
  assert.equal(camCycled, 1);
  assert.equal(horned, 1);
});

test('VehicleManager.recoverVehicle places stuck vehicle back onto nearest clear road', () => {
  const scene = new THREE.Scene();
  const physics = new PhysicsWorld();
  physics.setPlayableBounds(200, 200);
  const manager = new VehicleManager(scene, null, physics);

  manager._roadSegments = [
    { x0: -40, z0: 0, x1: 40, z1: 0, width: 10, length: 80, midX: 0, midZ: 0, yaw: Math.PI / 2 },
  ];

  const sedan = new Vehicle('sedan-rec', VehicleRegistry.getDefaults('sedan'), { x: 5, y: 0, z: 32, yaw: 1.2 });
  sedan.forwardSpeed = 14;
  manager.vehicles.push(sedan);

  manager.recoverVehicle(sedan);
  assert.equal(sedan.position.x, 0);
  assert.equal(sedan.position.z, 0);
  assert.equal(sedan.forwardSpeed, 0);
});

test('VehicleCamera cycles across Chase, Near, and Driver modes and pulls in from walls', () => {
  const camera = new THREE.PerspectiveCamera(60, 1.6, 0.15, 500);
  const physics = new PhysicsWorld();
  physics.setPlayableBounds(200, 200);
  // Wall right behind vehicle (-Z at -2.2)
  physics.addStaticBox('rear-wall', -5, 0, -4, 5, 6, -2.2);

  const vCam = new VehicleCamera(camera, physics);
  const vehicle = new Vehicle('sedan-cam', VehicleRegistry.getDefaults('sedan'), { x: 0, y: 0, z: 0, yaw: 0 });
  const input = createMockInput();

  vCam.reset(vehicle);
  assert.equal(vCam.modeName, 'Chase');

  for (let i = 0; i < 20; i += 1) {
    vCam.update(0.05, vehicle, input);
  }
  assert.ok(camera.position.z > -2.3, `Expected camera ray pull-in before wall at -2.2, got z=${camera.position.z}`);

  assert.equal(vCam.cycleMode(), 'Near');
  assert.equal(vCam.cycleMode(), 'Driver');
  vCam.update(0.05, vehicle, input);
  assert.ok(camera.position.distanceTo(vehicle.position) < 2.2);
  assert.equal(vCam.cycleMode(), 'Chase');
});

test('VehicleAudio and VehicleManager dispose safely in headless Node', () => {
  const audio = new VehicleAudio();
  const auto = new Vehicle('auto-aud', VehicleRegistry.getDefaults('auto-rickshaw'), { x: 0, y: 0, z: 0, yaw: 0 });
  assert.doesNotThrow(() => {
    audio.update(auto, true);
    audio.playHorn(auto);
    audio.silence();
    audio.dispose();
  });
});
