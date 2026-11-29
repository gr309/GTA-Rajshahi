import { GeoCoordinates } from '../../src/world/geo/GeoCoordinates.js';

export { GeoCoordinates };

/**
 * Build a GeoCoordinates projection and WGS84 bounding box for map scripts.
 * @param {number} lat
 * @param {number} lon
 * @param {number} widthMeters
 * @param {number} depthMeters
 */
export function createProjectionAndBbox(lat, lon, widthMeters, depthMeters) {
  const projection = new GeoCoordinates(lat, lon);
  const bbox = projection.computeBoundingBox(widthMeters, depthMeters);
  return { projection, bbox };
}
