import * as THREE from 'three';

/**
 * Canonical interactable types in Project Padma V0.8.
 */
export const INTERACTION_TYPES = {
  NPC: 'NPC',
  SHOP: 'SHOP',
  JOB_PROVIDER: 'JOB_PROVIDER',
  VEHICLE: 'VEHICLE',
  PICKUP: 'PICKUP',
  DELIVERY: 'DELIVERY',
  SERVICE: 'SERVICE',
  MISSION_MARKER: 'MISSION_MARKER',
  COLLECTIBLE: 'COLLECTIBLE',
};

const MARKER_COLORS = {
  SHOP: 0x34d399,
  JOB_PROVIDER: 0xf59e0b,
  PICKUP: 0x38bdf8,
  DELIVERY: 0xa855f7,
  SERVICE: 0x60a5fa,
  NPC: 0xfbbf24,
  COLLECTIBLE: 0xf43f5e,
};

/**
 * Represents an interactive world object, NPC, shop entrance, job provider, or objective marker.
 */
export class Interactable {
  /**
   * @param {{
   *   id: string,
   *   type: string,
   *   name: string,
   *   promptLabel?: string,
   *   position: { x: number, y?: number, z: number },
   *   radius?: number,
   *   isAvailable?: (context: any) => boolean,
   *   onInteract: (context: any) => void,
   *   showMarker?: boolean,
   *   markerColor?: number,
   *   meta?: object
   * }} opts
   */
  constructor(opts) {
    this.id = opts.id;
    this.type = opts.type;
    this.name = opts.name;
    this.promptLabel = opts.promptLabel ?? `Interact with ${opts.name}`;
    this.position = {
      x: opts.position.x,
      y: opts.position.y ?? 0,
      z: opts.position.z,
    };
    this.radius = opts.radius ?? 3.2;
    this.isAvailable = opts.isAvailable ?? (() => true);
    this.onInteract = opts.onInteract;
    this.meta = opts.meta ?? {};

    /** @type {THREE.Group | null} */
    this.markerGroup = null;
    if (opts.showMarker) {
      this._createMarker(opts.markerColor ?? MARKER_COLORS[this.type] ?? 0x38bdf8);
    }
  }

  _createMarker(colorHex) {
    const group = new THREE.Group();
    group.name = `Marker_${this.id}`;
    group.position.set(this.position.x, (this.position.y ?? 0) + 0.06, this.position.z);

    const ringGeo = new THREE.RingGeometry(0.65, 0.9, 20);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: colorHex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.78,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    group.add(ring);

    const pillarGeo = new THREE.CylinderGeometry(0.12, 0.12, 1.5, 8);
    const pillarMat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.35,
    });
    const pillar = new THREE.Mesh(pillarGeo, pillarMat);
    pillar.position.y = 0.85;
    group.add(pillar);

    this.markerGroup = group;
  }

  dispose() {
    if (!this.markerGroup) return;
    this.markerGroup.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) obj.material.dispose();
    });
    this.markerGroup = null;
  }
}
