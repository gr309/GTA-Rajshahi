import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createProjectionAndBbox } from './coordinates.mjs';

const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];

function parseArgs(argv) {
  const args = {
    lat: 24.365344,
    lon: 88.599947,
    width: 500,
    depth: 500,
    out: 'public/maps/rajshahi/shaheb-bazar/raw-osm.json',
    force: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const key = argv[i];
    const val = argv[i + 1];
    if (key === '--lat' && val) args.lat = Number(val);
    else if (key === '--lon' && val) args.lon = Number(val);
    else if (key === '--width' && val) args.width = Number(val);
    else if (key === '--depth' && val) args.depth = Number(val);
    else if (key === '--out' && val) args.out = val;
    else if (key === '--force') args.force = true;
  }
  return args;
}

/**
 * Build Overpass QL query extracting highways, buildings, parks, water bodies,
 * trees, and relevant public landmarks within the bounding box.
 * @param {{ south: number, west: number, north: number, east: number }} bbox
 */
export function buildOverpassQuery(bbox) {
  const b = `${bbox.south.toFixed(7)},${bbox.west.toFixed(7)},${bbox.north.toFixed(7)},${bbox.east.toFixed(7)}`;
  return [
    '[out:json][timeout:45];',
    '(',
    `  way["highway"](${b});`,
    `  way["building"](${b});`,
    `  relation["building"](${b});`,
    `  way["leisure"~"park|garden|playground"](${b});`,
    `  relation["leisure"~"park|garden"](${b});`,
    `  way["natural"="water"](${b});`,
    `  way["waterway"~"riverbank|canal"](${b});`,
    `  way["landuse"~"reservoir|grass|recreation_ground"](${b});`,
    `  relation["natural"="water"](${b});`,
    `  node["natural"="tree"](${b});`,
    `  node["highway"~"crossing|street_lamp"](${b});`,
    `  node["amenity"](${b});`,
    `  node["historic"](${b});`,
    ');',
    'out body;',
    '>;',
    'out skel qt;',
  ].join('\n');
}

/**
 * Validate Overpass JSON response structure.
 * @param {any} data
 */
export function validateOverpassResponse(data) {
  if (!data || typeof data !== 'object' || !Array.isArray(data.elements)) {
    throw new Error('Invalid Overpass response: missing elements array.');
  }
  if (data.elements.length === 0) {
    throw new Error('Overpass response returned zero map elements for target bounding box.');
  }
  return data;
}

async function fetchFromOverpass(query) {
  let lastError = null;
  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
          Accept: 'application/json',
          'User-Agent': 'ProjectPadma/0.3 (https://github.com/project-padma; offline-map-builder)',
        },
        body: new URLSearchParams({ data: query }),
      });

      if (!res.ok) {
        throw new Error(`HTTP ${res.status} from ${endpoint}`);
      }
      const data = await res.json();
      return validateOverpassResponse(data);
    } catch (err) {
      lastError = err;
      console.warn(`[download-osm] Endpoint failed (${endpoint}): ${err.message}`);
    }
  }
  throw lastError ?? new Error('All Overpass endpoints failed.');
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const outPath = path.resolve(args.out);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });

  if (!args.force && fs.existsSync(outPath)) {
    const cached = JSON.parse(fs.readFileSync(outPath, 'utf8'));
    validateOverpassResponse(cached);
    console.log(`[download-osm] Using cached OSM data at ${outPath} (${cached.elements.length} elements).`);
    return;
  }

  const { bbox } = createProjectionAndBbox(args.lat, args.lon, args.width, args.depth);
  const query = buildOverpassQuery(bbox);

  console.log(`[download-osm] Downloading OSM data around (${args.lat}, ${args.lon}) [${args.width}m x ${args.depth}m]...`);
  console.log(`[download-osm] BBox: S=${bbox.south.toFixed(6)}, W=${bbox.west.toFixed(6)}, N=${bbox.north.toFixed(6)}, E=${bbox.east.toFixed(6)}`);

  const data = await fetchFromOverpass(query);
  const payload = {
    ...data,
    _meta: {
      downloadedAt: new Date().toISOString(),
      origin: { lat: args.lat, lon: args.lon },
      dimensionsMeters: { width: args.width, depth: args.depth },
      boundingBox: bbox,
      source: 'OpenStreetMap via Overpass API',
      license: 'ODbL 1.0 (© OpenStreetMap contributors)',
    },
  };

  fs.writeFileSync(outPath, JSON.stringify(payload, null, 2));
  console.log(`[download-osm] Saved ${data.elements.length} OSM elements to ${outPath}`);
}

const isCli = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isCli) {
  main().catch((err) => {
    console.error('[download-osm] Error:', err);
    process.exit(1);
  });
}
