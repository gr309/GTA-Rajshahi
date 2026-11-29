import * as THREE from 'three';

function createMotoWheel(radius, tireMat, rimMat) {
  const wheel = new THREE.Group();
  const tire = new THREE.Mesh(new THREE.TorusGeometry(radius - 0.05, 0.055, 8, 20), tireMat);
  tire.rotation.y = Math.PI * 0.5;
  tire.castShadow = true;
  wheel.add(tire);

  const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.5, radius * 0.5, 0.08, 10), rimMat);
  hub.rotation.z = Math.PI * 0.5;
  wheel.add(hub);
  return wheel;
}

/**
 * Builds a stylized Commuter Motorcycle:
 * 2 wheels, fuel tank, engine block, seat, steerable front fork & handlebars,
 * headlight, and tail brake light. Faces +Z in local space.
 */
export function buildMotorcycleVisual(vehicle, tankColorHex = 0xb8332a) {
  const root = new THREE.Group();
  root.name = 'MotorcycleMesh';

  const tankMat = new THREE.MeshStandardMaterial({ color: tankColorHex, roughness: 0.35, metalness: 0.35 });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x20252b, roughness: 0.5, metalness: 0.6 });
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x1b1b1e, roughness: 0.85 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x16181a, roughness: 0.9 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xc2c8ce, roughness: 0.4, metalness: 0.6 });
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xfff8de,
    emissive: 0xfff0b3,
    emissiveIntensity: 0.9,
  });
  const brakeMat = new THREE.MeshStandardMaterial({
    color: 0x8a1515,
    emissive: 0xff2222,
    emissiveIntensity: 0.25,
  });

  const wr = vehicle.wheelRadius;

  // Frame & engine block
  const engine = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.32, 0.46), frameMat);
  engine.position.set(0, wr + 0.08, 0.04);
  engine.castShadow = true;
  root.add(engine);

  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.82, 8), rimMat);
  exhaust.rotation.x = Math.PI * 0.5;
  exhaust.position.set(0.18, wr - 0.02, -0.35);
  root.add(exhaust);

  // Fuel tank & seat
  const tank = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.56), tankMat);
  tank.position.set(0, wr + 0.42, 0.26);
  tank.castShadow = true;
  root.add(tank);

  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.14, 0.72), seatMat);
  seat.position.set(0, wr + 0.36, -0.34);
  seat.castShadow = true;
  root.add(seat);

  // Steerable front fork + handlebars + headlight
  const frontSteerPivot = new THREE.Group();
  frontSteerPivot.position.set(0, wr, 0.7);
  root.add(frontSteerPivot);

  const frontWheel = createMotoWheel(wr, tireMat, rimMat);
  frontSteerPivot.add(frontWheel);

  const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.68, 8), rimMat);
  fork.position.set(0, 0.32, -0.06);
  fork.rotation.x = -0.26;
  frontSteerPivot.add(fork);

  const handleBar = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.04, 0.04), frameMat);
  handleBar.position.set(0, 0.62, -0.15);
  frontSteerPivot.add(handleBar);

  const headlight = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.08, 12), headMat);
  headlight.rotation.x = Math.PI * 0.5;
  headlight.position.set(0, 0.48, 0.04);
  frontSteerPivot.add(headlight);

  // Rear wheel & tail brake light
  const rearWheel = createMotoWheel(wr, tireMat, rimMat);
  rearWheel.position.set(0, wr, -0.68);
  root.add(rearWheel);

  const tailLight = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.06), brakeMat);
  tailLight.position.set(0, wr + 0.36, -0.76);
  root.add(tailLight);

  vehicle.wheelMeshes = [frontWheel, rearWheel];
  vehicle.frontSteerPivots = [frontSteerPivot];
  vehicle.steeringControl = null; // Fork handles visual steering
  vehicle.brakeLightMat = brakeMat;
  vehicle.reverseLightMat = null;
  vehicle.setVisualModel(root, true);
}
