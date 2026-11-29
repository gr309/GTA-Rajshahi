/**
 * Loads and validates external neighborhood map JSON files.
 * Designed so a future OpenStreetMap converter can output the same schema.
 */
export class MapLoader {
  /**
   * Fetch and validate map configuration from a URL.
   * @param {string} url
   * @returns {Promise<object>}
   */
  static async load(url) {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Failed to load map "${url}": HTTP ${response.status}`);
    }
    const data = await response.json();
    return MapLoader.validate(data);
  }

  /**
   * Validate required neighborhood map structure.
   * @param {any} data
   * @returns {object}
   */
  static validate(data) {
    if (!data || typeof data !== 'object') {
      throw new Error('Map data must be a valid JSON object.');
    }
    if (!data.bounds || typeof data.bounds.width !== 'number' || typeof data.bounds.depth !== 'number') {
      throw new Error('Map data missing valid bounds { width, depth }.');
    }
    if (!Array.isArray(data.roads) || data.roads.length === 0) {
      throw new Error('Map data must include a non-empty roads array.');
    }
    if (!Array.isArray(data.buildings) || data.buildings.length === 0) {
      throw new Error('Map data must include a non-empty buildings array.');
    }
    for (const b of data.buildings) {
      if (
        typeof b.x !== 'number' ||
        typeof b.z !== 'number' ||
        typeof b.width !== 'number' ||
        typeof b.depth !== 'number' ||
        typeof b.floors !== 'number'
      ) {
        throw new Error(`Invalid building entry: ${b?.id ?? 'unknown'}`);
      }
    }
    return data;
  }
}
