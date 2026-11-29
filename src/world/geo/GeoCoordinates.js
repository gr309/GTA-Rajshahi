const DEG_TO_RAD = Math.PI / 180;
const EARTH_EQUATORIAL_RADIUS_M = 6378137;

/**
 * Local tangent-plane coordinate projection converting WGS84 (lat, lon)
 * into Project Padma local world meters (X = East, -Z = North, Y = Up).
 */
export class GeoCoordinates {
  /**
   * @param {number} originLat Reference latitude in decimal degrees
   * @param {number} originLon Reference longitude in decimal degrees
   */
  constructor(originLat, originLon) {
    if (!Number.isFinite(originLat) || !Number.isFinite(originLon)) {
      throw new Error('GeoCoordinates requires finite originLat and originLon.');
    }
    this.originLat = originLat;
    this.originLon = originLon;

    const latRad = originLat * DEG_TO_RAD;
    // WGS84 meridional arc meters-per-degree latitude & parallel meters-per-degree longitude
    this.metersPerDegLat =
      111132.92 -
      559.82 * Math.cos(2 * latRad) +
      1.175 * Math.cos(4 * latRad);
    this.metersPerDegLon =
      DEG_TO_RAD * EARTH_EQUATORIAL_RADIUS_M * Math.cos(latRad);
  }

  /**
   * Convert (lat, lon) to local game world coordinates (x, z) in meters.
   * +X = East, -Z = North, +Z = South.
   * @param {number} lat
   * @param {number} lon
   * @returns {{ x: number, z: number }}
   */
  geoToGame(lat, lon) {
    return {
      x: (lon - this.originLon) * this.metersPerDegLon,
      z: -(lat - this.originLat) * this.metersPerDegLat,
    };
  }

  /**
   * Convert local game world coordinates (x, z) back to WGS84 (lat, lon).
   * @param {number} x
   * @param {number} z
   * @returns {{ lat: number, lon: number }}
   */
  gameToGeo(x, z) {
    return {
      lat: this.originLat - z / this.metersPerDegLat,
      lon: this.originLon + x / this.metersPerDegLon,
    };
  }

  /**
   * Compute geographic bounding box centered on the origin for width x depth meters.
   * @param {number} widthMeters East-West extent
   * @param {number} depthMeters North-South extent
   * @returns {{ south: number, west: number, north: number, east: number }}
   */
  computeBoundingBox(widthMeters, depthMeters) {
    const halfLatDeg = (depthMeters * 0.5) / this.metersPerDegLat;
    const halfLonDeg = (widthMeters * 0.5) / this.metersPerDegLon;
    return {
      south: this.originLat - halfLatDeg,
      west: this.originLon - halfLonDeg,
      north: this.originLat + halfLatDeg,
      east: this.originLon + halfLonDeg,
    };
  }
}
