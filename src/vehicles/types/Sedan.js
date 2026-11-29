import * as THREE from 'three';

function createCarWheel(radius, width, tireMat, rimMat) {
  const wheel = new THREE.Group();
  const tire = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, width, 18),
    tireMat
  );
  tire.rotation.z = Math.PI * 0.5;
  tire.castShadow = true;
  wheel.add(tire);

  const rim = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.58, radius * 0.58, width + 0.02, 10),
    rimMat
  );
  rim.rotation.z = Math.PI * 0.5;
  wheel.add(rim);
  return wheel;
}

/**
 * Builds a stylized Urban Sedan:
 * 4 wheels with front steering knuckles, sculpted hood/cabin/trunk, interior steering wheel,
 * headlights, brake lights, and reverse lights. Faces +Z in local space.
 */
export function buildSedanVisual(vehicle, bodyColorHex = 0xdbe2ea) {
  const root = new THREE.Group();
  root.name = 'SedanMesh';

  const paintMat = new THREE.MeshStandardMaterial({ color: bodyColorHex, roughness: 0.35, metalness: 0.35 });
  const bumperMat = new THREE.MeshStandardMaterial({ color: 0x252a30, roughness: 0.75 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x2b455a,
    transparent: true,
    opacity: 0.65,
    roughness: 0.12,
    metalness: 0.3,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x181a1d, roughness: 0.9 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xcfd6de, roughness: 0.35, metalness: 0.65 });
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xfff8de,
    emissive: 0xfff0b8,
    emissiveIntensity: 0.85,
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

  // Lower body chassis
  const lower = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.56, 4.22), paintMat);
  lower.position.set(0, wr + 0.24, 0);
  lower.castShadow = true;
  lower.receiveShadow = true;
  root.add(lower);

  // Front & rear bumpers
  for (const bz of [2.1, -2.1]) {
    const bumper = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.22, 0.16), bumperMat);
    bumper.position.set(0, wr + 0.08, bz);
    root.add(bumper);
  }

  // Upper greenhouse / cabin
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.62, 2.08), paintMat);
  cabin.position.set(0, wr + 0.79, -0.12);
  cabin.castShadow = true;
  root.add(cabin);

  // Windshield, rear glass & side windows
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.5, 0.08), glassMat);
  windshield.position.set(0, wr + 0.77, 0.94);
  windshield.rotation.x = -0.34;
  root.add(windshield);

  const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.5, 0.08), glassMat);
  rearGlass.position.set(0, wr + 0.77, -1.18);
  rearGlass.rotation.x = 0.34;
  root.add(rearGlass);

  for (const sx of [-0.77, 0.77]) {
    const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.38, 1.72), glassMat);
    sideGlass.position.set(sx, wr + 0.74, -0.12);
    root.add(sideGlass);
  }

  // Interior steering wheel
  const steeringWheel = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.025, 8, 16), bumperMat);
  steeringWheel.position.set(-0.38, wr + 0.56, 0.56);
  steeringWheel.rotation.x = 0.45;
  root.add(steeringWheel);

  // Headlights & brake/reverse lights
  for (const lx of [-0.66, 0.66]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.06), headMat);
    hl.position.set(lx, wr + 0.3, 2.12);
    root.add(hl);

    const bl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.06), brakeMat);
    bl.position.set(lx, wr + 0.34, -2.12);
    root.add(bl);

    const rl = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.06), reverseMat);
    rl.position.set(lx * 0.66, wr + 0.34, -2.12);
    root.add(rl);
  }

  // 4 Wheels (front pair inside steer pivots)
  const frontSteerPivots = [];
  const wheelMeshes = [];

  for (const wx of [-0.84, 0.84]) {
    const pivot = new THREE.Group();
    pivot.position.set(wx, wr, 1.32);
    root.add(pivot);

    const fw = createCarWheel(wr, 0.22, tireMat, rimMat);
    pivot.add(fw);
    frontSteerPivots.push(pivot);
    wheelMeshes.push(fw);

    const rw = createCarWheel(wr, 0.22, tireMat, rimMat);
    rw.position.set(wx, wr, -1.32);
    root.add(rw);
    wheelMeshes.push(rw);
  }

  vehicle.wheelMeshes = wheelMeshes;
  vehicle.frontSteerPivots = frontSteerPivots;
  vehicle.steeringControl = steeringWheel;
  vehicle.brakeLightMat = brakeMat;
  vehicle.reverseLightMat = reverseMat;
  vehicle.setVisualModel(root, true);
}
