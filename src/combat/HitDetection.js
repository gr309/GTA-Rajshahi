/**
 * Occlusion-aware melee & abstract ranged hit detection using PhysicsWorld.raycastStatic.
 */
export class HitDetection {
  /**
   * Find closest valid target along `forward` within `range` that is not blocked by static colliders.
   * @param {{ x: number, z: number }} origin
   * @param {{ x: number, z: number }} forwardXZ  normalized
   * @param {number} range
   * @param {Array<{ id: string, position: {x:number,z:number}, radius?: number, health: any, isProtected?: boolean, isHostile?: boolean }>} targets
   * @param {import('../physics/PhysicsWorld.js').PhysicsWorld | null} physics
   * @param {boolean} [isMelee=true]
   */
  static findHitTarget(origin, forwardXZ, range, targets, physics = null, isMelee = true) {
    let bestTarget = null;
    let bestDist = Infinity;

    const fx = forwardXZ.x;
    const fz = forwardXZ.z;
    const cosCone = isMelee ? 0.35 : 0.88; // wide melee arc vs focused ranged aim

    for (const t of targets) {
      if (!t?.health?.isAlive) continue;
      const dx = t.position.x - origin.x;
      const dz = t.position.z - origin.z;
      const dist = Math.hypot(dx, dz);
      const hitRad = (t.radius ?? 0.45) + 0.35;
      if (dist > range + hitRad || dist < 0.05) continue;

      const dot = (dx / dist) * fx + (dz / dist) * fz;
      if (dot < cosCone) continue;

      // Occlusion check against buildings & walls
      if (physics && typeof physics.raycastStatic === 'function') {
        const wallHit = physics.raycastStatic(
          { x: origin.x, y: 1.25, z: origin.z },
          { x: dx / dist, y: 0, z: dz / dist },
          dist
        );
        if (wallHit !== null && wallHit < dist - 0.25) continue;
      }

      if (dist < bestDist) {
        bestDist = dist;
        bestTarget = t;
      }
    }

    return bestTarget ? { target: bestTarget, distance: bestDist } : null;
  }
}
