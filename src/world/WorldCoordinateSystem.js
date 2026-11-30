import { GeoCoordinates } from './geo/GeoCoordinates.js';

export const DEFAULT_CHUNK_SIZE = 250;

/**
 * Deterministic spatial chunk coordinate system preserving Project Padma's
 * Shaheb Bazar origin (+X = East, -Z = North, 1 unit = 1 meter).
 */
export class WorldCoordinateSystem {
  /**
   * @param {number} [originLat=24.365344]
   * @param {number} [originLon=88.599947]
   * @param {number} [chunkSize=DEFAULT_CHUNK_SIZE]
   */
  constructor(originLat = 24.365344, originLon = 88.599947, chunkSize = DEFAULT_CHUNK_SIZE) {
    this.geo = new GeoCoordinates(originLat, originLon);
    this.chunkSize = chunkSize;
  }

  /** @param {number} x @param {number} z */
  worldToChunk(x, z) {
    return {
      cx: Math.floor(x / this.chunkSize),
      cz: Math.floor(z / this.chunkSize),
    };
  }

  /** @param {number} cx @param {number} cz */
  static chunkId(cx, cz) {
    return `chunk_${cx}_${cz}`;
  }

  /** @param {number} cx @param {number} cz */
  getChunkWorldBounds(cx, cz) {
    const minX = cx * this.chunkSize;
    const maxX = minX + this.chunkSize;
    const minZ = cz * this.chunkSize;
    const maxZ = minZ + this.chunkSize;
    return {
      minX,
      maxX,
      minZ,
      maxZ,
      centerX: minX + this.chunkSize * 0.5,
      centerZ: minZ + this.chunkSize * 0.5,
      width: this.chunkSize,
      depth: this.chunkSize,
    };
  }

  /** @param {number} cx @param {number} cz */
  getChunkGeoBounds(cx, cz) {
    const wb = this.getChunkWorldBounds(cx, cz);
    const sw = this.geo.gameToGeo(wb.minX, wb.maxZ);
    const ne = this.geo.gameToGeo(wb.maxX, wb.minZ);
    return {
      south: sw.lat,
      west: sw.lon,
      north: ne.lat,
      east: ne.lon,
    };
  }

  /** @param {number} cx @param {number} cz */
  static getNeighborCoords(cx, cz) {
    const out = [];
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        if (dx === 0 && dz === 0) continue;
        out.push({ cx: cx + dx, cz: cz + dz, id: WorldCoordinateSystem.chunkId(cx + dx, cz + dz) });
      }
    }
    return out;
  }
}
