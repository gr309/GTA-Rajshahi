#!/usr/bin/env node
/**
 * Validates Project Padma GLB runtime assets (header, mesh counts, PBR materials,
 * texture/color attributes, animations, and expected hierarchy nodes).
 *
 * Usage:
 *   node scripts/assets/validate-glb.mjs [path/to/model.glb ...]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export function parseGlbHeader(filePath) {
  const buf = fs.readFileSync(filePath);
  if (buf.length < 20) {
    throw new Error(`GLB file too small: ${filePath}`);
  }
  const magic = buf.toString('ascii', 0, 4);
  if (magic !== 'glTF') {
    throw new Error(`Invalid GLB magic "${magic}" in ${filePath}`);
  }
  const version = buf.readUInt32LE(4);
  if (version !== 2) {
    throw new Error(`Unsupported glTF version ${version} in ${filePath}`);
  }
  const jsonLen = buf.readUInt32LE(12);
  const chunkType = buf.readUInt32LE(16);
  if (chunkType !== 0x4e4f534a) {
    throw new Error(`First GLB chunk must be JSON in ${filePath}`);
  }
  const gltf = JSON.parse(buf.toString('utf8', 20, 20 + jsonLen));
  return {
    filePath,
    sizeBytes: buf.length,
    gltf,
  };
}

export function validateGlbFile(filePath, opts = {}) {
  const { sizeBytes, gltf } = parseGlbHeader(filePath);
  const meshes = gltf.meshes ?? [];
  const materials = gltf.materials ?? [];
  const images = gltf.images ?? [];
  const animations = (gltf.animations ?? []).map((a) => a.name || 'unnamed');
  const nodeNames = new Set((gltf.nodes ?? []).map((n) => n.name).filter(Boolean));
  const skins = gltf.skins ?? [];

  if (meshes.length === 0) {
    throw new Error(`${filePath}: contains zero meshes`);
  }
  if (materials.length === 0) {
    throw new Error(`${filePath}: contains zero PBR materials`);
  }

  let hasColorOrTex = images.length > 0;
  let totalVerts = 0;
  for (const m of meshes) {
    for (const prim of m.primitives ?? []) {
      const attrs = prim.attributes ?? {};
      if (attrs.COLOR_0 !== undefined || attrs.TEXCOORD_0 !== undefined) {
        hasColorOrTex = true;
      }
      const posAcc = gltf.accessors?.[attrs.POSITION];
      if (posAcc) totalVerts += posAcc.count ?? 0;
    }
  }

  if (!hasColorOrTex) {
    throw new Error(`${filePath}: lacks both textures and vertex color attributes`);
  }

  if (Array.isArray(opts.requiredNodes)) {
    for (const req of opts.requiredNodes) {
      if (!nodeNames.has(req)) {
        throw new Error(`${filePath}: missing expected hierarchy node "${req}"`);
      }
    }
  }

  if (Array.isArray(opts.requiredAnimations)) {
    for (const req of opts.requiredAnimations) {
      if (!animations.includes(req)) {
        throw new Error(`${filePath}: missing required animation "${req}"`);
      }
    }
  }

  if (opts.requireRig && skins.length === 0) {
    throw new Error(`${filePath}: expected rigged skeleton (skins > 0)`);
  }

  return {
    filePath,
    sizeKb: Math.round(sizeBytes / 1024),
    meshes: meshes.length,
    vertices: totalVerts,
    materials: materials.length,
    images: images.length,
    skins: skins.length,
    animations,
    nodeCount: (gltf.nodes ?? []).length,
  };
}

function main() {
  const targets = process.argv.slice(2);
  const defaults = [
    {
      path: 'public/assets/characters/default/character.glb',
      opts: {
        requireRig: true,
        requiredAnimations: ['Idle', 'Walk', 'Run', 'Jump_Start', 'Jump_Loop', 'Jump_Land', 'Driving_Loop'],
      },
    },
    {
      path: 'public/assets/vehicles/sedan/sedan.glb',
      opts: { requiredNodes: ['steer-fl', 'steer-fr', 'wheel-fl', 'wheel-fr', 'wheel-rl', 'wheel-rr'] },
    },
    {
      path: 'public/assets/vehicles/motorcycle/motorcycle.glb',
      opts: { requiredNodes: ['steer-f', 'wheel-f', 'wheel-r'] },
    },
    {
      path: 'public/assets/landmarks/boro-masjid.glb',
      opts: {},
    },
  ];

  const entries =
    targets.length > 0
      ? targets.map((p) => ({ path: p, opts: {} }))
      : defaults.filter((d) => fs.existsSync(d.path));

  for (const item of entries) {
    const abs = path.resolve(item.path);
    const report = validateGlbFile(abs, item.opts);
    console.log(
      `[validate-glb] OK ${item.path} (${report.sizeKb} KB, ${report.vertices} verts, ${report.materials} mats, ${report.images} imgs, ${report.animations.length} anims)`
    );
  }
}

const isCli =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isCli) {
  main();
}
