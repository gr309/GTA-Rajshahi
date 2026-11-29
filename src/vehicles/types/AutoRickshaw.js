import * as THREE from 'three';

function createWheel(radius, width, tireMat, rimMat) {
  const wheel = new THREE.Group();
  const tire = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, width, 16),
    tireMat
  );
  tire.rotation.z = Math.PI * 0.5;
  tire.castShadow = true;
  wheel.add(tire);

  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.54, radius * 0.54, width + 0.02, 10),
    rimMat
  );
  hub.rotation.z = Math.PI * 0.5;
  wheel.add(hub);
  return wheel;
}

/**
 * Builds a stylized Rajshahi Electric Auto-Rickshaw ("Easybike / Mishuk"):
 * emerald green body, yellow/cream roof canopy, 3-wheel steerable front fork,
 * handlebar steering, driver seat, rear passenger compartment, and tail lights.
 * Faces +Z in local space.
 */
export function buildAutoRickshawVisual(vehicle, accentHex = 0x107852) {
  const root = new THREE.Group();
  root.name = 'AutoRickshawMesh';

  const bodyMat = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.45, metalness: 0.15 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xf0c94d, roughness: 0.65 });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x222830, roughness: 0.5, metalness: 0.5 });
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x3b2a22, roughness: 0.85 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xaad8ec,
    transparent: true,
    opacity: 0.45,
    roughness: 0.15,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x1b1e22, roughness: 0.9 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xc2c8ce, roughness: 0.4, metalness: 0.6 });
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xfff8dc,
    emissive: 0xfff0b3,
    emissiveIntensity: 0.9,
  });
  const brakeMat = new THREE.MeshStandardMaterial({
    color: 0x8a1515,
    emissive: 0xff2222,
    emissiveIntensity: 0.25,
  });
  const reverseMat = new THREE.MeshStandardMaterial({
    color: 0xd8dce0,
    emissive: 0xffffff,
    emissiveIntensity: 0.05,
  });

  const wr = vehicle.wheelRadius;

  // Chassis floor platform
  const floor = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.12, 2.25), frameMat);
  floor.position.set(0, wr + 0.06, -0.1);
  floor.castShadow = true;
  floor.receiveShadow = true;
  root.add(floor);

  // Front cowl & nose shield
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.72, 0.52), bodyMat);
  nose.position.set(0, wr + 0.46, 0.95);
  nose.castShadow = true;
  root.add(nose);

  const windshieldFrame = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.62, 0.06), frameMat);
  windshieldFrame.position.set(0, wr + 1.1, 0.96);
  windshieldFrame.rotation.x = -0.14;
  root.add(windshieldFrame);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.52, 0.07), glassMat);
  windshield.position.copy(windshieldFrame.position);
  windshield.rotation.copy(windshieldFrame.rotation);
  root.add(windshield);

  // Headlight
  const headlight = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.06, 12), headMat);
  headlight.rotation.x = Math.PI * 0.5;
  headlight.position.set(0, wr + 0.56, 1.22);
  root.add(headlight);

  // Side passenger cabin walls & rear panel
  for (const sx of [-0.6, 0.6]) {
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.62, 1.38), bodyMat);
    sideWall.position.set(sx, wr + 0.42, -0.52);
    sideWall.castShadow = true;
    root.add(sideWall);
  }
  const backPanel = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.66, 0.1), bodyMat);
  backPanel.position.set(0, wr + 0.44, -1.2);
  backPanel.castShadow = true;
  root.add(backPanel);

  // Canopy roof & 4 support pillars
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.1, 2.38), roofMat);
  roof.position.set(0, wr + 1.48, -0.08);
  roof.castShadow = true;
  root.add(roof);

  const pillarPositions = [
    [-0.56, 0.85],
    [0.56, 0.85],
    [-0.56, -1.16],
    [0.56, -1.16],
  ];
  for (const [px, pz] of pillarPositions) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.1, 6), frameMat);
    pillar.position.set(px, wr + 0.96, pz);
    pillar.castShadow = true;
    root.add(pillar);
  }

  // Driver seat & passenger bench
  const driverSeat = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.14, 0.45), seatMat);
  driverSeat.position.set(0, wr + 0.24, 0.35);
  root.add(driverSeat);

  const driverBack = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.42, 0.1), seatMat);
  driverBack.position.set(0, wr + 0.46, 0.15);
  root.add(driverBack);

  const paxBench = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.16, 0.52), seatMat);
  paxBench.position.set(0, wr + 0.28, -0.88);
  root.add(paxBench);

  // Steerable front fork + wheel + handlebar
  const frontSteerPivot = new THREE.Group();
  frontSteerPivot.position.set(0, wr, 1.0);
  root.add(frontSteerPivot);

  const frontWheel = createWheel(wr, 0.14, tireMat, rimMat);
  frontSteerPivot.add(frontWheel);

  const steerCol = new THREE.Group();
  steerCol.position.set(0, wr + 0.58, 0.78);
  root.add(steerCol);

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.55, 8), frameMat);
  stem.position.y = -0.15;
  steerCol.add(stem);

  const handleBar = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.04, 0.04), frameMat);
  handleBar.position.y = 0.12;
  steerCol.add(handleBar);

  // Rear left & right wheels
  const rearLeft = createWheel(wr, 0.16, tireMat, rimMat);
  rearLeft.position.set(-0.62, wr, -0.9);
  const rearRight = createWheel(wr, 0.16, tireMat, rimMat);
  rearRight.position.set(0.62, wr, -0.9);
  root.add(rearLeft, rearRight);

  // Brake & reverse lights
  for (const lx of [-0.46, 0.46]) {
    const bLight = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.04), brakeMat);
    bLight.position.set(lx, wr + 0.48, -1.26);
    root.add(bLight);

    const rLight = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.04), reverseMat);
    rLight.position.set(lx * 0.72, wr + 0.48, -1.26);
    root.add(rLight);
  }

  vehicle.wheelMeshes = [frontWheel, rearLeft, rearRight];
  vehicle.frontSteerPivots = [frontSteerPivot];
  vehicle.steeringControl = steerCol;
  vehicle.brakeLightMat = brakeMat;
  vehicle.reverseLightMat = reverseMat;
  vehicle.setVisualModel(root, true);
}
