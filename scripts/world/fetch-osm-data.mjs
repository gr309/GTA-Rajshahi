import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GeoCoordinates } from '../../src/world/geo/GeoCoordinates.js';

const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];

function parseArgs(argv) {
  const args = {
    lat: 24.365344,
    lon: 88.599947,
    width: 1000,
    depth: 1000,
    out: 'public/worlds/rajshahi/raw-osm.json',
    force: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const k = argv[i];
    const v = argv[i + 1];
    if (k === '--lat' && v) args.lat = Number(v);
    else if (k === '--lon' && v) args.lon = Number(v);
    else if (k === '--width' && v) args.width = Number(v);
    else if (k === '--depth' && v) args.depth = Number(v);
    else if (k === '--out' && v) args.out = v;
    else if (k === '--force') args.force = true;
  }
  return args;
}

export function buildExpandedOverpassQuery(bbox) {
  const b = `${bbox.south.toFixed(7)},${bbox.west.toFixed(7)},${bbox.north.toFixed(7)},${bbox.east.toFixed(7)}`;
  return [
    '[out:json][timeout:120];',
    '(',
    `  way["highway"](${b});`,
    `  way["building"](${b});`,
    `  relation["building"](${b});`,
    `  way["leisure"~"park|garden|playground"](${b});`,
    `  relation["leisure"~"park|garden"](${b});`,
    `  way["natural"="water"](${b});`,
    `  way["waterway"~"river|riverbank|canal"](${b});`,
    `  relation["waterway"~"river|riverbank"](${b});`,
    `  way["landuse"~"reservoir|grass|recreation_ground|commercial|residential|education"](${b});`,
    `  relation["natural"="water"](${b});`,
    `  way["railway"~"rail|narrow_gauge"](${b});`,
    `  node["natural"="tree"](${b});`,
    `  node["amenity"](${b});`,
    `  node["historic"](${b});`,
    `  node["place"](${b});`,
    `  node["name"](${b});`,
    `  way["name"]["amenity"](${b});`,
    ');',
    'out body;',
    '>;',
    'out skel qt;',
  ].join('\n');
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
          'User-Agent': 'ProjectPadma/0.13 (offline-world-builder)',
        },
        body: new URLSearchParams({ data: query }),
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} ${res.statusText}`);
      }
      const data = await res.json();
      if (!data || !Array.isArray(data.elements) || data.elements.length === 0) {
        throw new Error('Overpass returned empty elements.');
      }
      return { data, endpoint };
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError ?? new Error('All Overpass endpoints failed.');
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const outPath = path.resolve(process.cwd(), args.out);
  if (fs.existsSync(outPath) && !args.force) {
    console.log(`[world:fetch] Existing file found at ${outPath} (use --force to overwrite).`);
    return;
  }

  const proj = new GeoCoordinates(args.lat, args.lon);
  const bbox = proj.computeBoundingBox(args.width, args.depth);
  const query = buildExpandedOverpassQuery(bbox);

  console.log(`[world:fetch] Fetching ${args.width}x${args.depth}m Rajshahi OSM around (${args.lat}, ${args.lon})...`);
  const { data, endpoint } = await fetchFromOverpass(query);
  data.padmaMeta = {
    source: 'OpenStreetMap (Overpass API)',
    endpoint,
    license: 'ODbL 1.0',
    acquiredAt: new Date().toISOString(),
    origin: { lat: args.lat, lon: args.lon },
    dimensionsMeters: { width: args.width, depth: args.depth },
    bbox,
  };

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(data));
  const mb = (fs.statSync(outPath).size / (1024 * 1024)).toFixed(2);
  console.log(`[world:fetch] Saved ${data.elements.length} OSM elements (${mb} MB) to ${outPath}`);
}

const isCli = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCli) {
  main().catch((err) => {
    console.error('[world:fetch] Failed:', err.message);
    process.exit(1);
  });
}
