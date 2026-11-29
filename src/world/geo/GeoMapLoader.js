/**
 * Loads and validates pre-processed real-world geographic map JSON (`world.json`)
 * generated offline from OpenStreetMap data. Never makes live Overpass API calls.
 */
export class GeoMapLoader {
  /**
   * Fetch and validate a processed geo world map.
   * @param {string} url
   * @returns {Promise<object>}
   */
  static async load(url) {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Failed to load geographic map "${url}": HTTP ${response.status}`);
    }
    const data = await response.json();
    return GeoMapLoader.validate(data);
  }

  /**
   * Validate required schema for a processed geo world JSON.
   * @param {any} data
   * @returns {object}
   */
  static validate(data) {
    if (!data || typeof data !== 'object' || data.kind !== 'geo-world') {
      throw new Error('Geo map data must be an object with kind="geo-world".');
    }
    if (!data.origin || typeof data.origin.lat !== 'number' || typeof data.origin.lon !== 'number') {
      throw new Error('Geo map missing valid origin { lat, lon }.');
    }
    if (!data.bounds || typeof data.bounds.width !== 'number' || typeof data.bounds.depth !== 'number') {
      throw new Error('Geo map missing valid bounds { width, depth }.');
    }
    if (!Array.isArray(data.roads) || data.roads.length === 0) {
      throw new Error('Geo map must include a non-empty roads array.');
    }
    if (!Array.isArray(data.buildings) || data.buildings.length === 0) {
      throw new Error('Geo map must include a non-empty buildings array.');
    }
    return data;
  }
}
