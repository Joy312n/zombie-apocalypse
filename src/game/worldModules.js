import * as THREE from 'three';
import { createRng } from './prng.js';

/**
 * Modular 3D world builder & road stitcher.
 * Assembles interconnected straight roads, curves, sharp corners, T-junctions,
 * narrow alleys, parking lots, blocked-road bypasses, tunnels, and plazas
 * with exact transform chaining, OBB colliders, shootable hazard barrels,
 * tagged spawn anchors, and per-module visibility culling for Intel UHD 730.
 */

export function localToWorldXZ(lx, lz, cx, cz, heading) {
  const c = Math.cos(heading);
  const s = Math.sin(heading);
  return {
    x: cx + lx * c + lz * s,
    z: cz - lx * s + lz * c
  };
}

function createSharedAssetPack(envType, textureLib, quality) {
  const disposables = { geometries: [], materials: [] };
  const trackGeo = (g) => {
    disposables.geometries.push(g);
    return g;
  };
  const trackMat = (m) => {
    disposables.materials.push(m);
    return m;
  };

  const pbrMat = (key, repeatX, repeatY, extra = {}) => {
    const pbr = textureLib.getPBRSet(key, { repeatX, repeatY });
    return trackMat(
      new THREE.MeshStandardMaterial({
        map: pbr.map,
        normalMap: pbr.normalMap,
        normalScale: new THREE.Vector2(0.85, 0.85),
        roughnessMap: pbr.roughnessMap || null,
        roughness: pbr.roughnessMap ? 1.0 : 0.86,
        ...extra
      })
    );
  };

  const mats = {
    asphalt: pbrMat('asphalt', 1, 4),
    concrete: pbrMat('concrete', 2, 2),
    facade: pbrMat('facade', 2, 2),
    brick: pbrMat('brick', 2, 2),
    siding: pbrMat('suburbSiding', 2, 2),
    rust: pbrMat('rustMetal', 1, 1, { metalness: 0.48 }),
    grass: pbrMat('grass', 4, 4, { roughness: 0.94 }),
    camo: pbrMat('camo', 2, 2, { roughness: 0.78 }),
    hospitalTile: pbrMat('hospitalTile', 4, 6),
    darkMetal: trackMat(
      new THREE.MeshStandardMaterial({ color: 0x333a44, metalness: 0.65, roughness: 0.38 })
    ),
    tire: trackMat(new THREE.MeshStandardMaterial({ color: 0x1a1c20, roughness: 0.88 })),
    glass: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x5c85a6,
        metalness: 0.35,
        roughness: 0.12,
        transparent: true,
        opacity: 0.72
      })
    ),
    wood: trackMat(new THREE.MeshStandardMaterial({ color: 0x785538, roughness: 0.86 })),
    trunk: trackMat(new THREE.MeshStandardMaterial({ color: 0x453429, roughness: 0.92 })),
    foliage: trackMat(new THREE.MeshStandardMaterial({ color: 0x36522e, roughness: 0.86 })),
    hazardStripe: trackMat(new THREE.MeshStandardMaterial({ color: 0xe3a82b, roughness: 0.52 })),
    hazardBarrel: trackMat(
      new THREE.MeshStandardMaterial({
        color: envType === 'hospital' ? 0x26d968 : 0xd93829,
        emissive: envType === 'hospital' ? 0x0c5e2a : 0x4a100a,
        emissiveIntensity: 0.45,
        roughness: 0.38,
        metalness: 0.4
      })
    ),
    bioGreen: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x30ff88,
        emissive: 0x16b854,
        emissiveIntensity: 1.35,
        transparent: true,
        opacity: 0.76
      })
    ),
    intelCyan: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x4cc9f0,
        emissive: 0x1e88b8,
        emissiveIntensity: 1.4,
        roughness: 0.25,
        metalness: 0.4
      })
    ),
    gateLockAmber: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffb830,
        emissive: 0xe07000,
        emissiveIntensity: 1.55,
        roughness: 0.3,
        metalness: 0.5
      })
    ),
    lampGlow: trackMat(new THREE.MeshBasicMaterial({ color: 0xffd584 })),
    hazardRed: trackMat(new THREE.MeshBasicMaterial({ color: 0xff3b3b })),
    headlightGlow: trackMat(new THREE.MeshBasicMaterial({ color: 0xfff0c2 })),
    taillightGlow: trackMat(new THREE.MeshBasicMaterial({ color: 0xff3528 })),
    fireEmissive: trackMat(new THREE.MeshBasicMaterial({ color: 0xff7b29 }))
  };

  // Distinct vehicle paint materials pooled once per level with PBR rust normal/roughness
  const rustPbr = textureLib.getPBRSet('rustMetal', { repeatX: 1, repeatY: 1 });
  const vehiclePaints = [0xd4a42c, 0x456080, 0x993a35, 0x5d6b4b, 0xc89a28, 0x5b6775].map((hex) =>
    trackMat(
      new THREE.MeshStandardMaterial({
        map: rustPbr.map,
        normalMap: rustPbr.normalMap,
        normalScale: new THREE.Vector2(0.5, 0.5),
        roughnessMap: rustPbr.roughnessMap,
        color: hex,
        metalness: 0.42,
        roughness: 0.9
      })
    )
  );

  const geos = {
    box1: trackGeo(new THREE.BoxGeometry(1, 1, 1)),
    cyl: trackGeo(new THREE.CylinderGeometry(0.5, 0.5, 1, 10)),
    cone: trackGeo(new THREE.ConeGeometry(0.5, 1, 7)),
    wheel: trackGeo(new THREE.CylinderGeometry(0.36, 0.36, 0.24, 10))
  };
  geos.wheel.rotateZ(Math.PI / 2);

  return {
    envType,
    quality,
    mats,
    vehiclePaints,
    geos,
    trackGeo,
    dispose() {
      disposables.geometries.forEach((g) => g.dispose());
      disposables.materials.forEach((m) => m.dispose());
    }
  };
}

/**
 * Generates a single-mesh planar quad-strip ribbon along a 2D XZ curve from entry (0,0)
 * to exit, preventing any overlapping slabs or Z-fighting at turns and seams.
 */
function createRibbonGeometry(samples, halfWidths, y = 0.02, uvTilesY = 3) {
  const count = samples.length;
  const positions = new Float32Array(count * 2 * 3);
  const normals = new Float32Array(count * 2 * 3);
  const uvs = new Float32Array(count * 2 * 2);
  const indices = [];

  let accumDist = 0;
  for (let i = 0; i < count; i += 1) {
    const p = samples[i];
    if (i > 0) {
      accumDist += Math.hypot(p.x - samples[i - 1].x, p.z - samples[i - 1].z);
    }

    // Forward tangent in XZ; exact entry tangent (0,-1) and exit tangent if provided
    let tx;
    let tz;
    if (i === 0) {
      tx = 0;
      tz = -1;
    } else if (i === count - 1 && p.tx !== undefined) {
      tx = p.tx;
      tz = p.tz;
    } else if (i === count - 1) {
      tx = p.x - samples[i - 1].x;
      tz = p.z - samples[i - 1].z;
    } else {
      tx = samples[i + 1].x - samples[i - 1].x;
      tz = samples[i + 1].z - samples[i - 1].z;
    }
    const len = Math.hypot(tx, tz) || 1;
    tx /= len;
    tz /= len;

    // Right normal = forward x up = (-tz, tx) since forward (0,-1) -> right (+1, 0)
    const rx = -tz;
    const rz = tx;
    const hw = Array.isArray(halfWidths) ? halfWidths[i] : halfWidths;

    const vIdx = i * 2;
    positions[vIdx * 3] = p.x - rx * hw;
    positions[vIdx * 3 + 1] = y;
    positions[vIdx * 3 + 2] = p.z - rz * hw;

    positions[(vIdx + 1) * 3] = p.x + rx * hw;
    positions[(vIdx + 1) * 3 + 1] = y;
    positions[(vIdx + 1) * 3 + 2] = p.z + rz * hw;

    normals[vIdx * 3 + 1] = 1;
    normals[(vIdx + 1) * 3 + 1] = 1;

    const vCoord = (accumDist / 24) * uvTilesY;
    uvs[vIdx * 2] = 0;
    uvs[vIdx * 2 + 1] = vCoord;
    uvs[(vIdx + 1) * 2] = 1;
    uvs[(vIdx + 1) * 2 + 1] = vCoord;

    if (i < count - 1) {
      const a = vIdx;
      const b = vIdx + 1;
      const c = vIdx + 2;
      const d = vIdx + 3;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

function buildModuleCenterlineSamples(blueprint, steps = 8) {
  const { exit } = blueprint;
  const endTx = -Math.sin(exit.headingDelta);
  const endTz = -Math.cos(exit.headingDelta);

  // Cubic Hermite interpolation from (0,0) dir (0,-1) to (exit.x, exit.z) dir (endTx, endTz)
  const chord = Math.hypot(exit.x, exit.z) || 24;
  const tScale = chord * 0.72;
  const p0x = 0;
  const p0z = 0;
  const m0x = 0;
  const m0z = -tScale;
  const p1x = exit.x;
  const p1z = exit.z;
  const m1x = endTx * tScale;
  const m1z = endTz * tScale;

  const samples = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const t2 = t * t;
    const t3 = t2 * t;
    const h00 = 2 * t3 - 3 * t2 + 1;
    const h10 = t3 - 2 * t2 + t;
    const h01 = -2 * t3 + 3 * t2;
    const h11 = t3 - t2;

    const x = h00 * p0x + h10 * m0x + h01 * p1x + h11 * m1x;
    const z = h00 * p0z + h10 * m0z + h01 * p1z + h11 * m1z;
    const pt = { x, z };
    if (i === steps) {
      pt.tx = endTx;
      pt.tz = endTz;
    }
    samples.push(pt);
  }
  return samples;
}

function getModuleBlueprint(moduleType, envType, rng) {
  switch (moduleType) {
    case 'gentle_turn_left':
      return {
        type: moduleType,
        exit: { x: -5.4, z: -23.2, headingDelta: 0.44 },
        waypoints: [
          [0, 1.72, -2],
          [-0.7, 1.72, -9],
          [-2.4, 1.72, -16],
          [-5.4, 1.72, -23.2]
        ],
        encounterStopT: 0.52,
        encounterLookLocal: [-3.5, 1.45, -20],
        roadPatches: [
          { w: 12, d: 16, x: 0, z: -7, ry: 0.14 },
          { w: 12, d: 18, x: -3.1, z: -17, ry: 0.42 }
        ],
        spawns: [
          { lx: -6.5, lz: -18, tag: 'corner' },
          { lx: 2.2, lz: -21, tag: 'behind_car' },
          { lx: -1.8, lz: -23, tag: 'front' },
          { lx: 4.5, lz: -15, tag: 'sidewalk' },
          { lx: -5.2, lz: -24, tag: 'alley' }
        ],
        props: { turnDir: 1 }
      };

    case 'gentle_turn_right':
      return {
        type: moduleType,
        exit: { x: 5.4, z: -23.2, headingDelta: -0.44 },
        waypoints: [
          [0, 1.72, -2],
          [0.7, 1.72, -9],
          [2.4, 1.72, -16],
          [5.4, 1.72, -23.2]
        ],
        encounterStopT: 0.52,
        encounterLookLocal: [3.5, 1.45, -20],
        roadPatches: [
          { w: 12, d: 16, x: 0, z: -7, ry: -0.14 },
          { w: 12, d: 18, x: 3.1, z: -17, ry: -0.42 }
        ],
        spawns: [
          { lx: 6.5, lz: -18, tag: 'corner' },
          { lx: -2.2, lz: -21, tag: 'behind_car' },
          { lx: 1.8, lz: -23, tag: 'front' },
          { lx: -4.5, lz: -15, tag: 'sidewalk' },
          { lx: 5.2, lz: -24, tag: 'alley' }
        ],
        props: { turnDir: -1 }
      };

    case 'sharp_corner_left':
      return {
        type: moduleType,
        exit: { x: -9.4, z: -20.5, headingDelta: 0.78 },
        waypoints: [
          [0, 1.72, -2],
          [-0.6, 1.72, -9],
          [-3.8, 1.72, -15.5],
          [-9.4, 1.72, -20.5]
        ],
        encounterStopT: 0.45,
        encounterLookLocal: [-7.5, 1.45, -18.5],
        roadPatches: [
          { w: 12, d: 17, x: 0, z: -8, ry: 0.1 },
          { w: 12, d: 18, x: -5.8, z: -17, ry: 0.76 }
        ],
        spawns: [
          { lx: -7.5, lz: -16, tag: 'corner' },
          { lx: -10.5, lz: -20, tag: 'corner' },
          { lx: -4.8, lz: -22, tag: 'alley' },
          { lx: 2.5, lz: -19, tag: 'behind_car' },
          { lx: -2.2, lz: -20, tag: 'front' }
        ],
        props: { turnDir: 1, sharp: true }
      };

    case 'sharp_corner_right':
      return {
        type: moduleType,
        exit: { x: 9.4, z: -20.5, headingDelta: -0.78 },
        waypoints: [
          [0, 1.72, -2],
          [0.6, 1.72, -9],
          [3.8, 1.72, -15.5],
          [9.4, 1.72, -20.5]
        ],
        encounterStopT: 0.45,
        encounterLookLocal: [7.5, 1.45, -18.5],
        roadPatches: [
          { w: 12, d: 17, x: 0, z: -8, ry: -0.1 },
          { w: 12, d: 18, x: 5.8, z: -17, ry: -0.76 }
        ],
        spawns: [
          { lx: 7.5, lz: -16, tag: 'corner' },
          { lx: 10.5, lz: -20, tag: 'corner' },
          { lx: 4.8, lz: -22, tag: 'alley' },
          { lx: -2.5, lz: -19, tag: 'behind_car' },
          { lx: 2.2, lz: -20, tag: 'front' }
        ],
        props: { turnDir: -1, sharp: true }
      };

    case 't_junction':
      return {
        type: moduleType,
        exit: { x: 0, z: -26, headingDelta: 0 },
        waypoints: [
          [0, 1.72, -2],
          [0, 1.72, -13],
          [0, 1.72, -26]
        ],
        encounterStopT: 0.36,
        encounterLookLocal: [0, 1.45, -18],
        roadPatches: [
          { w: 13, d: 28, x: 0, z: -13, ry: 0 },
          { w: 42, d: 11, x: 0, z: -14, ry: 0 }
        ],
        spawns: [
          { lx: -12, lz: -14, tag: 'alley' },
          { lx: 12, lz: -14, tag: 'alley' },
          { lx: -8.5, lz: -17, tag: 'sidewalk' },
          { lx: 8.5, lz: -17, tag: 'sidewalk' },
          { lx: -2.2, lz: -23, tag: 'front' },
          { lx: 2.5, lz: -22, tag: 'behind_car' }
        ],
        props: { junction: true }
      };

    case 'narrow_alley':
      return {
        type: moduleType,
        exit: { x: 0, z: -24, headingDelta: 0 },
        waypoints: [
          [0, 1.72, -2],
          [rng.chance(0.5) ? -0.6 : 0.6, 1.72, -12],
          [0, 1.72, -24]
        ],
        encounterStopT: 0.32,
        encounterLookLocal: [0, 1.45, -17],
        roadPatches: [{ w: 8.4, d: 26, x: 0, z: -12, ry: 0 }],
        spawns: [
          { lx: -3.2, lz: -15, tag: 'doorway' },
          { lx: 3.2, lz: -17, tag: 'doorway' },
          { lx: -1.8, lz: -21, tag: 'alley' },
          { lx: 1.8, lz: -22, tag: 'alley' },
          { lx: 0, lz: -23, tag: 'front' }
        ],
        props: { alley: true }
      };

    case 'parking_lot': {
      const shift = rng.pick([-2.5, 2.5]);
      return {
        type: moduleType,
        exit: { x: shift, z: -28, headingDelta: 0 },
        waypoints: [
          [0, 1.72, -2],
          [-shift * 0.6, 1.72, -11],
          [shift * 0.4, 1.72, -20],
          [shift, 1.72, -28]
        ],
        encounterStopT: 0.34,
        encounterLookLocal: [0, 1.45, -19],
        roadPatches: [{ w: 28, d: 30, x: 0, z: -14, ry: 0 }],
        spawns: [
          { lx: -7.5, lz: -16, tag: 'behind_car' },
          { lx: 7.5, lz: -16, tag: 'behind_car' },
          { lx: -4.2, lz: -23, tag: 'behind_car' },
          { lx: 4.2, lz: -23, tag: 'behind_car' },
          { lx: 0, lz: -25, tag: 'front' },
          { lx: -9, lz: -21, tag: 'sidewalk' }
        ],
        props: { shift }
      };
    }

    case 'blocked_bypass': {
      const bypassSide = rng.chance(0.5) ? 1 : -1;
      return {
        type: moduleType,
        exit: { x: 0, z: -26, headingDelta: 0 },
        waypoints: [
          [0, 1.72, -2],
          [bypassSide * 3.8, 1.72, -9],
          [bypassSide * 4.2, 1.72, -16],
          [0, 1.72, -26]
        ],
        encounterStopT: 0.32,
        encounterLookLocal: [0, 1.45, -17],
        roadPatches: [{ w: 14, d: 28, x: 0, z: -13, ry: 0 }],
        spawns: [
          { lx: -bypassSide * 2.5, lz: -17, tag: 'barricade' },
          { lx: 0, lz: -19, tag: 'behind_car' },
          { lx: bypassSide * 4.2, lz: -23, tag: 'sidewalk' },
          { lx: -bypassSide * 4.8, lz: -21, tag: 'alley' },
          { lx: 1.5, lz: -24, tag: 'front' }
        ],
        props: { bypassSide }
      };
    }

    case 'tunnel_underpass':
      return {
        type: moduleType,
        exit: { x: 0, z: -26, headingDelta: 0 },
        waypoints: [
          [0, 1.72, -2],
          [0, 1.72, -13],
          [0, 1.72, -26]
        ],
        encounterStopT: 0.34,
        encounterLookLocal: [0, 1.45, -19],
        roadPatches: [{ w: 12, d: 28, x: 0, z: -13, ry: 0 }],
        spawns: [
          { lx: -3.2, lz: -19, tag: 'corner' },
          { lx: 3.2, lz: -19, tag: 'corner' },
          { lx: -1.8, lz: -23, tag: 'front' },
          { lx: 1.8, lz: -23, tag: 'front' },
          { lx: 0, lz: -25, tag: 'barricade' }
        ],
        props: { tunnel: true }
      };

    case 'wide_plaza':
      return {
        type: moduleType,
        exit: { x: 0, z: -32, headingDelta: 0 },
        waypoints: [
          [0, 1.72, -2],
          [0, 1.72, -12],
          [0, 1.72, -32]
        ],
        encounterStopT: 0.32,
        encounterLookLocal: [0, 1.55, -24],
        roadPatches: [{ w: 32, d: 34, x: 0, z: -16, ry: 0 }],
        spawns: [
          { lx: 0, lz: -24, tag: 'front' },
          { lx: -7.5, lz: -20, tag: 'sidewalk' },
          { lx: 7.5, lz: -20, tag: 'sidewalk' },
          { lx: -5.5, lz: -26, tag: 'behind_car' },
          { lx: 5.5, lz: -26, tag: 'behind_car' },
          { lx: 0, lz: -29, tag: 'barricade' }
        ],
        props: { plaza: true }
      };

    case 'straight_wreck':
    default:
      return {
        type: 'straight_wreck',
        exit: { x: 0, z: -24, headingDelta: 0 },
        waypoints: [
          [0, 1.72, -2],
          [rng.range(-0.8, 0.8), 1.72, -12],
          [0, 1.72, -24]
        ],
        encounterStopT: 0.36,
        encounterLookLocal: [0, 1.45, -18],
        roadPatches: [{ w: 13, d: 26, x: 0, z: -12, ry: 0 }],
        spawns: [
          { lx: -4.2, lz: -16, tag: 'behind_car' },
          { lx: 4.2, lz: -18, tag: 'behind_car' },
          { lx: -5.5, lz: -21, tag: 'sidewalk' },
          { lx: 5.5, lz: -21, tag: 'doorway' },
          { lx: 0, lz: -22, tag: 'front' }
        ],
        props: {}
      };
  }
}

function buildModuleMeshAndColliders(blueprint, cursor, assets, rng, nextHazardIdRef, intelId = null) {
  const { envType, quality, mats, vehiclePaints, geos } = assets;
  const group = new THREE.Group();
  group.position.set(cursor.x, 0, cursor.z);
  group.rotation.y = cursor.heading;

  const localColliders = [];
  const localLights = [];
  const hazards = [];
  const gateLocks = [];
  let intelBeacon = null;

  const registerBox = (w, h, d, mat, lx, ly, lz, rotY = 0, shadow = false, solid = false) => {
    const m = new THREE.Mesh(geos.box1, mat);
    m.scale.set(w, h, d);
    m.position.set(lx, ly, lz);
    m.rotation.y = rotY;
    m.castShadow = shadow && quality !== 'low';
    m.receiveShadow = true;
    group.add(m);
    if (solid) {
      localColliders.push({ lx, lz, w, d, rotY });
    }
    return m;
  };

  const registerVehicle = (lx, lz, rotY, variant = 'sedan') => {
    const car = new THREE.Group();
    const paintMat = rng.pick(vehiclePaints);
    const isBus = variant === 'bus';
    const isHumvee = variant === 'humvee';
    const len = isBus ? 7.2 : isHumvee ? 4.3 : 4.0;
    const width = isBus ? 2.25 : isHumvee ? 2.0 : 1.72;
    const bodyH = isBus ? 1.82 : isHumvee ? 0.92 : 0.7;

    const lower = new THREE.Mesh(geos.box1, paintMat);
    lower.scale.set(width, bodyH, len);
    lower.position.y = 0.56 + bodyH * 0.5;
    lower.castShadow = quality !== 'low';
    lower.receiveShadow = true;
    car.add(lower);

    if (!isBus) {
      const cabin = new THREE.Mesh(geos.box1, paintMat);
      cabin.scale.set(width * 0.86, isHumvee ? 0.62 : 0.54, len * 0.48);
      cabin.position.set(0, 0.56 + bodyH + 0.24, 0.18);
      car.add(cabin);

      const glass = new THREE.Mesh(geos.box1, mats.glass);
      glass.scale.set(width * 0.8, 0.4, 0.08);
      glass.position.set(0, 0.56 + bodyH + 0.23, -len * 0.19);
      glass.rotation.x = -0.35;
      car.add(glass);

      const rearGlass = new THREE.Mesh(geos.box1, mats.glass);
      rearGlass.scale.set(width * 0.78, 0.34, 0.07);
      rearGlass.position.set(0, 0.56 + bodyH + 0.22, len * 0.41);
      rearGlass.rotation.x = 0.28;
      car.add(rearGlass);
    } else {
      const stripe = new THREE.Mesh(geos.box1, mats.darkMetal);
      stripe.scale.set(width + 0.04, 0.18, len * 0.92);
      stripe.position.set(0, 1.35, 0);
      car.add(stripe);
    }

    // Front & rear bumpers, radiator grille, headlights & taillights
    const frontBumper = new THREE.Mesh(geos.box1, mats.darkMetal);
    frontBumper.scale.set(width * 1.03, 0.22, 0.18);
    frontBumper.position.set(0, 0.54, -len * 0.51);
    const rearBumper = new THREE.Mesh(geos.box1, mats.darkMetal);
    rearBumper.scale.set(width * 1.03, 0.22, 0.18);
    rearBumper.position.set(0, 0.54, len * 0.51);
    car.add(frontBumper, rearBumper);

    [-width * 0.34, width * 0.34].forEach((hx) => {
      const hl = new THREE.Mesh(geos.box1, mats.headlightGlow);
      hl.scale.set(0.24, 0.13, 0.05);
      hl.position.set(hx, 0.88, -len * 0.505);
      const tl = new THREE.Mesh(geos.box1, mats.taillightGlow);
      tl.scale.set(0.22, 0.11, 0.05);
      tl.position.set(hx, 0.88, len * 0.505);
      car.add(hl, tl);
    });

    [-width * 0.48, width * 0.48].forEach((wx) => {
      [-len * 0.3, len * 0.3].forEach((wz) => {
        const wheel = new THREE.Mesh(geos.wheel, mats.tire);
        wheel.position.set(wx, 0.36, wz);
        const rim = new THREE.Mesh(geos.wheel, mats.darkMetal);
        rim.scale.set(0.55, 1.05, 0.55);
        rim.position.set(wx, 0.36, wz);
        car.add(wheel, rim);
      });
    });

    car.position.set(lx, 0, lz);
    car.rotation.y = rotY;
    group.add(car);
    localColliders.push({ lx, lz, w: width + 0.2, d: len + 0.2, rotY });
  };

  const registerBarrier = (lx, lz, rotY = 0) => {
    // Stepped Jersey-barrier profile (wider concrete foot + narrower upper spine + hazard cap)
    registerBox(2.4, 0.36, 0.72, mats.concrete, lx, 0.18, lz, rotY, true, true);
    registerBox(2.38, 0.54, 0.44, mats.concrete, lx, 0.62, lz, rotY, true, false);
    registerBox(2.34, 0.09, 0.46, mats.hazardStripe, lx, 0.92, lz, rotY, false, false);
  };

  const registerHazardBarrel = (lx, lz) => {
    const id = nextHazardIdRef.current++;
    const barrelGroup = new THREE.Group();
    const drum = new THREE.Mesh(geos.cyl, mats.hazardBarrel);
    drum.scale.set(0.74, 1.12, 0.74);
    drum.position.y = 0.56;
    drum.userData = { isHazardBarrel: true, hazardId: id };
    drum.castShadow = quality !== 'low';
    barrelGroup.add(drum);

    const band = new THREE.Mesh(geos.cyl, mats.hazardStripe);
    band.scale.set(0.77, 0.18, 0.77);
    band.position.y = 0.75;
    band.userData = { isHazardBarrel: true, hazardId: id };
    barrelGroup.add(band);

    barrelGroup.position.set(lx, 0, lz);
    group.add(barrelGroup);

    const worldPos = localToWorldXZ(lx, lz, cursor.x, cursor.z, cursor.heading);
    localColliders.push({ lx, lz, w: 0.85, d: 0.85, rotY: 0 });
    hazards.push({
      id,
      meshGroup: barrelGroup,
      worldPos: new THREE.Vector3(worldPos.x, 0.6, worldPos.z),
      detonated: false
    });
  };

  const registerGateLock = (lx, ly, lz) => {
    const lockId = nextHazardIdRef.current++;
    const panelGroup = new THREE.Group();
    const housing = new THREE.Mesh(geos.box1, mats.darkMetal);
    housing.scale.set(0.65, 0.85, 0.24);
    const core = new THREE.Mesh(geos.box1, mats.gateLockAmber);
    core.scale.set(0.42, 0.52, 0.28);
    core.userData = { isGateLock: true, lockId };
    housing.userData = { isGateLock: true, lockId };
    panelGroup.add(housing, core);
    panelGroup.position.set(lx, ly, lz);
    group.add(panelGroup);

    const wp = localToWorldXZ(lx, lz, cursor.x, cursor.z, cursor.heading);
    gateLocks.push({
      lockId,
      meshGroup: panelGroup,
      coreMesh: core,
      worldPos: new THREE.Vector3(wp.x, ly, wp.z),
      unlocked: false
    });
  };

  const registerTree = (lx, lz, scale = 1, pine = false) => {
    const trunk = new THREE.Mesh(geos.cyl, mats.trunk);
    trunk.scale.set(0.36 * scale, 3.1 * scale, 0.36 * scale);
    trunk.position.set(lx, 1.55 * scale, lz);
    group.add(trunk);

    if (pine) {
      for (let t = 0; t < 3; t += 1) {
        const cone = new THREE.Mesh(geos.cone, mats.foliage);
        const r = (2.4 - t * 0.5) * scale;
        cone.scale.set(r, (2.6 - t * 0.25) * scale, r);
        cone.position.set(lx, (3.0 + t * 1.3) * scale, lz);
        group.add(cone);
      }
    } else {
      const crown = new THREE.Mesh(geos.cone, mats.foliage);
      crown.scale.set(2.6 * scale, 3.2 * scale, 2.6 * scale);
      crown.position.set(lx, 3.9 * scale, lz);
      group.add(crown);
    }
    localColliders.push({ lx, lz, w: 0.7 * scale, d: 0.7 * scale, rotY: 0 });
  };

  const registerLamp = (lx, lz, sideSign = 1, color = 0xffcb78) => {
    registerBox(0.16, 6.0, 0.16, mats.darkMetal, lx, 3.0, lz);
    registerBox(1.7, 0.12, 0.12, mats.darkMetal, lx - sideSign * 0.75, 5.95, lz);
    registerBox(0.38, 0.14, 0.24, mats.lampGlow, lx - sideSign * 1.45, 5.84, lz);
    if (quality !== 'low') {
      const pt = new THREE.PointLight(color, 18, 24, 1.5);
      pt.position.set(lx - sideSign * 1.45, 5.4, lz);
      group.add(pt);
      localLights.push(pt);
    }
  };

  // Seamless, non-overlapping ground apron & curved road ribbon meshes
  const samples = buildModuleCenterlineSamples(blueprint, 8);
  const baseGroundMat =
    envType === 'hospital' ? mats.hospitalTile : envType === 'city' ? mats.concrete : mats.grass;
  const groundGeo = assets.trackGeo(createRibbonGeometry(samples, 22, -0.02, 2));
  const groundMesh = new THREE.Mesh(groundGeo, baseGroundMat);
  groundMesh.receiveShadow = true;
  group.add(groundMesh);

  const roadMat = envType === 'hospital' ? mats.hospitalTile : mats.asphalt;
  const halfWidths = samples.map((_, i) => {
    const t = i / (samples.length - 1);
    const edgeFactor = Math.sin(t * Math.PI); // 0 at seams (6m), 1 in middle
    if (blueprint.type === 'narrow_alley') return 6.0 - 1.8 * edgeFactor;
    if (blueprint.type === 'parking_lot') return 6.0 + 7.5 * edgeFactor;
    if (blueprint.type === 'wide_plaza') return 6.0 + 9.5 * edgeFactor;
    return 6.0;
  });

  const roadGeo = assets.trackGeo(createRibbonGeometry(samples, halfWidths, 0.02, 1));
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  group.add(roadMesh);

  // T-junction side street wings placed strictly outside |x| > 6.0 so zero Z-fighting occurs
  if (blueprint.type === 't_junction') {
    registerBox(15, 0.04, 11, roadMat, -13.5, 0.0, -14, 0, false, false);
    registerBox(15, 0.04, 11, roadMat, 13.5, 0.0, -14, 0, false, false);
  }

  // Side environment architecture tailored to envType & moduleType
  const buildSideStructures = (sideSign, zCenter) => {
    const isTurnModule =
      blueprint.type === 'gentle_turn_left' ||
      blueprint.type === 'gentle_turn_right' ||
      blueprint.type === 'sharp_corner_left' ||
      blueprint.type === 'sharp_corner_right';
    const turnDir = blueprint.props?.turnDir || 0;
    // On turn modules, step structures outward along the exit side so the road never clips into buildings
    let xPos = blueprint.type === 'narrow_alley' ? sideSign * 6.4 : sideSign * 14.5;
    if (isTurnModule && zCenter <= -16 && sideSign * turnDir < 0) {
      // Leave the exit turn corridor open so turning into the next module never clips corner buildings
      return;
    }

    if (blueprint.type === 't_junction' && Math.abs(zCenter + 14) < 5) {
      // Leave cross-street open at T-junction!
      return;
    }

    if (envType === 'city') {
      const h = rng.range(10, 20);
      const wallMat = rng.chance(0.5) ? mats.facade : mats.brick;
      registerBox(9.5, h, 11.5, wallMat, xPos, h / 2, zCenter, 0, true, true);
      if (blueprint.type === 'narrow_alley') {
        registerBox(2.2, 1.6, 1.4, mats.rust, sideSign * 3.6, 0.8, zCenter + 2, 0, true, true);
      }
    } else if (envType === 'suburbs') {
      const mat = rng.chance(0.5) ? mats.siding : mats.brick;
      registerBox(8.5, 5.4, 9.5, mat, xPos, 2.7, zCenter, 0, true, true);
      const roof = new THREE.Mesh(geos.cone, mats.darkMetal);
      roof.scale.set(7.4, 2.8, 7.4);
      roof.position.set(xPos, 6.8, zCenter);
      roof.rotation.y = Math.PI / 4;
      group.add(roof);
      registerTree(sideSign * 9.5, zCenter + 4.5, 1.05, false);
    } else if (envType === 'military') {
      if (rng.chance(0.45) && blueprint.type !== 'narrow_alley') {
        registerTree(sideSign * 9.5, zCenter, rng.range(1.0, 1.35), true);
        registerTree(sideSign * 13.5, zCenter - 4, rng.range(1.1, 1.45), true);
      } else {
        const wallMat = rng.chance(0.5) ? mats.camo : mats.concrete;
        registerBox(3.4, 3.6, 8.8, wallMat, xPos * 0.78, 1.8, zCenter, 0, true, true);
      }
    } else {
      // Hospital / Bio-Lab walls & illuminated green bio-vats
      registerBox(1.4, 6.5, 11.8, mats.concrete, sideSign * 9.6, 3.25, zCenter, 0, true, true);
      if (rng.chance(0.5)) {
        const base = new THREE.Mesh(geos.cyl, mats.darkMetal);
        base.scale.set(1.3, 0.5, 1.3);
        base.position.set(sideSign * 6.8, 0.25, zCenter);
        group.add(base);
        const vat = new THREE.Mesh(geos.cyl, mats.bioGreen);
        vat.scale.set(1.05, 3.6, 1.05);
        vat.position.set(sideSign * 6.8, 2.3, zCenter);
        group.add(vat);
        localColliders.push({ lx: sideSign * 6.8, lz: zCenter, w: 1.4, d: 1.4, rotY: 0 });
      }
    }
  };

  if (blueprint.type !== 'wide_plaza' && blueprint.type !== 'parking_lot') {
    [-6, -18].forEach((zc) => {
      buildSideStructures(-1, zc);
      buildSideStructures(1, zc);
    });
  } else {
    // Perimeter walls/trees around wide plazas & parking lots
    buildSideStructures(-1, -8);
    buildSideStructures(1, -8);
    buildSideStructures(-1, -22);
    buildSideStructures(1, -22);
  }

  // Overhead structures for Tunnel / Underpass or Hospital Roof
  if (blueprint.type === 'tunnel_underpass') {
    registerBox(14, 0.6, 26, mats.concrete, 0, 5.6, -13, 0, false, false);
    registerBox(1.4, 5.6, 26, mats.concrete, -6.4, 2.8, -13, 0, true, true);
    registerBox(1.4, 5.6, 26, mats.concrete, 6.4, 2.8, -13, 0, true, true);
    [-6, -13, -20].forEach((rz) => {
      registerBox(11.6, 0.45, 0.5, mats.darkMetal, 0, 5.15, rz);
      registerBox(2.8, 0.14, 0.3, rz === -13 ? mats.hazardRed : mats.lampGlow, 0, 5.25, rz);
    });
    registerGateLock(-4.8, 1.8, -18.5);
    if (quality !== 'low') {
      const tunLight = new THREE.PointLight(0xffb866, 20, 26, 1.4);
      tunLight.position.set(0, 4.7, -13);
      group.add(tunLight);
      localLights.push(tunLight);
    }
  } else if (envType === 'hospital') {
    registerBox(21, 0.45, 34, mats.concrete, 0, 6.5, -16);
    [-6, -18, -28].forEach((rz) => {
      registerBox(3.4, 0.14, 0.35, rz === -18 ? mats.hazardRed : mats.lampGlow, 0, 6.22, rz);
    });
  }

  // Module-specific interactive obstacles & vehicles (kept clear of rail waypoints)
  if (blueprint.type === 'blocked_bypass') {
    const s = blueprint.props.bypassSide || 1;
    // Pileup in the center lane forcing bypass around -s/+s
    registerVehicle(-s * 1.2, -13, s * 0.35, envType === 'suburbs' ? 'bus' : envType === 'military' ? 'humvee' : 'sedan');
    registerBarrier(-s * 3.8, -11, 0.15);
    registerBarrier(-s * 3.4, -16, -0.2);
    registerHazardBarrel(-s * 1.5, -17.5);
    registerGateLock(s * 2.8, 1.45, -18.0);
  } else if (blueprint.type === 'parking_lot') {
    const shift = blueprint.props.shift || 2.5;
    const carStyle = envType === 'military' ? 'humvee' : 'sedan';
    registerVehicle(-7.2, -9, 0.15, carStyle);
    registerVehicle(7.2, -10, -0.15, carStyle);
    registerVehicle(-7.8, -19, -0.1, carStyle);
    registerVehicle(7.6, -20, 0.12, carStyle);
    registerBarrier(-shift * 1.65, -15, 0.25);
    registerHazardBarrel(shift > 0 ? -5.0 : 5.0, -16);
  } else if (blueprint.type === 't_junction') {
    registerVehicle(-8.5, -12, 1.35, envType === 'military' ? 'humvee' : 'sedan');
    registerVehicle(8.8, -15, -1.3, 'sedan');
    registerBarrier(-4.2, -18, 0.25);
    registerBarrier(4.2, -18, -0.25);
    if (rng.chance(0.75)) registerHazardBarrel(rng.pick([-3.2, 3.2]), -15.5);
  } else if (blueprint.type === 'narrow_alley') {
    registerBarrier(rng.pick([-2.7, 2.7]), -14, 0.2);
    registerHazardBarrel(rng.pick([-2.3, 2.3]), -18);
  } else if (blueprint.type === 'wide_plaza') {
    registerVehicle(-7.2, -15, 0.4, envType === 'military' ? 'humvee' : 'sedan');
    registerVehicle(7.4, -18, -0.45, 'sedan');
    registerBarrier(-4.6, -22, 0.25);
    registerBarrier(4.6, -22, -0.25);
    registerHazardBarrel(-5.2, -19);
    registerHazardBarrel(5.2, -19);
  } else if (blueprint.type === 'gentle_turn_left' || blueprint.type === 'gentle_turn_right') {
    const tDir = blueprint.props.turnDir;
    registerVehicle(tDir * 3.8, -11, -tDir * 0.25, envType === 'military' ? 'humvee' : 'sedan');
    registerBarrier(tDir * 1.8, -18, -tDir * 0.4);
    if (rng.chance(0.7)) registerHazardBarrel(-tDir * 6.8, -14);
  } else if (blueprint.type === 'sharp_corner_left' || blueprint.type === 'sharp_corner_right') {
    const tDir = blueprint.props.turnDir;
    registerVehicle(tDir * 4.0, -9, -tDir * 0.35, 'sedan');
    registerBarrier(tDir * 1.6, -16, -tDir * 0.55);
    if (rng.chance(0.7)) registerHazardBarrel(-tDir * 7.2, -11);
  } else {
    // straight_wreck with randomized side placement
    const side = rng.chance(0.5) ? 1 : -1;
    registerVehicle(side * 4.2, -11, -side * 0.35, envType === 'military' ? 'humvee' : 'sedan');
    registerBarrier(-side * 3.4, -17, side * 0.2);
    if (rng.chance(0.65)) registerHazardBarrel(side * 3.2, -18.5);
  }

  // Street/emergency lighting (at most 1-2 per module for UHD 730 performance)
  if (blueprint.type !== 'tunnel_underpass') {
    const lampColor =
      envType === 'hospital' ? 0xbce4ff : envType === 'military' ? 0x9bffb4 : 0xffcb78;
    registerLamp(rng.chance(0.5) ? -6.5 : 6.5, -12, rng.chance(0.5) ? -1 : 1, lampColor);
  }

  // Shootable Story Intel Terminal Beacon (placed cleanly on roadside shoulder)
  if (intelId) {
    const side = blueprint.type === 'narrow_alley' ? 2.6 : 4.2;
    const beaconGroup = new THREE.Group();
    const crate = new THREE.Mesh(geos.box1, mats.darkMetal);
    crate.scale.set(0.75, 0.75, 0.75);
    crate.position.y = 0.375;
    crate.userData = { isIntelBeacon: true, intelId };

    const core = new THREE.Mesh(geos.box1, mats.intelCyan);
    core.scale.set(0.45, 0.45, 0.45);
    core.position.y = 1.05;
    core.rotation.y = 0.6;
    core.userData = { isIntelBeacon: true, intelId };

    beaconGroup.add(crate, core);
    beaconGroup.position.set(side, 0, -15.5);
    group.add(beaconGroup);

    const worldPos = localToWorldXZ(side, -15.5, cursor.x, cursor.z, cursor.heading);
    intelBeacon = {
      intelId,
      meshGroup: beaconGroup,
      coreMesh: core,
      worldPos: new THREE.Vector3(worldPos.x, 1.05, worldPos.z),
      collected: false
    };
  }

  // Transform local colliders to world OBB colliders
  const worldColliders = localColliders.map((c) => {
    const wp = localToWorldXZ(c.lx, c.lz, cursor.x, cursor.z, cursor.heading);
    const halfW = c.w * 0.5;
    const halfD = c.d * 0.5;
    return {
      x: wp.x,
      z: wp.z,
      halfW,
      halfD,
      rotY: cursor.heading + (c.rotY || 0),
      boundRadius: Math.hypot(halfW, halfD),
      label: blueprint.type
    };
  });

  // Transform waypoints to world space
  const worldWaypoints = blueprint.waypoints.map(([lx, ly, lz]) => {
    const wp = localToWorldXZ(lx, lz, cursor.x, cursor.z, cursor.heading);
    return new THREE.Vector3(wp.x, ly, wp.z);
  });

  // Transform tagged spawn anchors to world space
  const worldSpawns = blueprint.spawns.map((sp) => {
    const wp = localToWorldXZ(sp.lx, sp.lz, cursor.x, cursor.z, cursor.heading);
    return { x: wp.x, z: wp.z, tag: sp.tag };
  });

  const worldLook = localToWorldXZ(
    blueprint.encounterLookLocal[0],
    blueprint.encounterLookLocal[2],
    cursor.x,
    cursor.z,
    cursor.heading
  );

  // Advance cursor to exit port
  const exitWorld = localToWorldXZ(
    blueprint.exit.x,
    blueprint.exit.z,
    cursor.x,
    cursor.z,
    cursor.heading
  );
  const nextCursor = {
    x: exitWorld.x,
    z: exitWorld.z,
    heading: cursor.heading + blueprint.exit.headingDelta
  };

  return {
    type: blueprint.type,
    group,
    center: localToWorldXZ(0, -13, cursor.x, cursor.z, cursor.heading),
    worldColliders,
    worldLights: localLights,
    hazards,
    gateLocks,
    intelBeacon,
    worldWaypoints,
    worldSpawns,
    encounterStopT: blueprint.encounterStopT,
    worldLookTarget: new THREE.Vector3(worldLook.x, blueprint.encounterLookLocal[1], worldLook.z),
    nextCursor
  };
}

/**
 * Selects a balanced, non-overlapping sequence of road modules for a campaign level
 * using its PRNG seed, keeping entry & boss/finale anchors grounded while randomizing
 * the middle journey (turns, intersections, alleys, tunnels, parking lots, bypasses).
 */
function buildEndingHorizonCap(cursor, envType, assets) {
  const { geos, mats } = assets;
  const capGroup = new THREE.Group();
  capGroup.position.set(cursor.x, 0, cursor.z);
  capGroup.rotation.y = cursor.heading;

  const addBox = (w, h, d, mat, lx, ly, lz, ry = 0) => {
    const m = new THREE.Mesh(geos.box1, mat);
    m.scale.set(w, h, d);
    m.position.set(lx, ly, lz);
    m.rotation.y = ry;
    capGroup.add(m);
    return m;
  };

  // Continuous ground & road extension beyond the final module exit so no void is ever visible
  const baseGroundMat =
    envType === 'hospital' ? mats.hospitalTile : envType === 'city' ? mats.concrete : mats.grass;
  const roadMat = envType === 'hospital' ? mats.hospitalTile : mats.asphalt;
  addBox(88, 0.04, 76, baseGroundMat, 0, -0.04, -38);
  addBox(13.0, 0.04, 64, roadMat, 0, 0.0, -32);

  if (envType === 'hospital') {
    // Sealed Bio-Containment Airlock Bulkhead + corridor extension
    addBox(21, 0.45, 52, mats.concrete, 0, 6.5, -26);
    addBox(1.5, 6.6, 52, mats.concrete, -9.8, 3.3, -26);
    addBox(1.5, 6.6, 52, mats.concrete, 9.8, 3.3, -26);
    addBox(18.5, 6.4, 1.4, mats.darkMetal, 0, 3.2, -16);
    addBox(7.2, 4.6, 1.8, mats.rust, 0, 2.3, -15.6);
    addBox(8.0, 0.25, 0.4, mats.hazardRed, 0, 5.1, -14.6);
    addBox(1.2, 2.6, 0.3, mats.intelCyan, -5.2, 2.5, -14.6);
    addBox(1.2, 2.6, 0.3, mats.intelCyan, 5.2, 2.5, -14.6);
  } else {
    // Quarantine Gatehouse / Blast Wall sealing the end of the sector
    addBox(24, 5.8, 2.2, mats.concrete, 0, 2.9, -14);
    addBox(8.5, 4.2, 2.6, mats.darkMetal, 0, 2.1, -13.8);
    addBox(9.2, 0.32, 0.4, mats.hazardStripe, 0, 4.45, -12.4);
    addBox(3.4, 0.22, 0.35, mats.hazardRed, 0, 5.3, -12.4);
    // Flanking guard towers / bunkers
    addBox(4.2, 8.2, 4.6, envType === 'military' ? mats.camo : mats.concrete, -10.5, 4.1, -13.5);
    addBox(4.2, 8.2, 4.6, envType === 'military' ? mats.camo : mats.concrete, 10.5, 4.1, -13.5);
    // Concrete roadblocks in front of the sealed gate
    addBox(3.2, 1.15, 0.9, mats.concrete, -2.6, 0.575, -9.0, 0.14);
    addBox(3.2, 1.15, 0.9, mats.concrete, 2.4, 0.575, -9.2, -0.18);
  }

  // Distant horizon skyline / treeline silhouettes fading into atmospheric fog
  if (envType === 'city') {
    const skylineSpecs = [
      [-24, 24, -30, 11, 12],
      [24, 22, -32, 11, 12],
      [-14, 28, -44, 13, 14],
      [15, 32, -46, 14, 14],
      [0, 36, -58, 18, 14],
      [-28, 20, -54, 14, 14],
      [29, 25, -56, 14, 14]
    ];
    skylineSpecs.forEach(([x, h, z, w, d], i) => {
      addBox(w, h, d, i % 2 === 0 ? mats.facade : mats.brick, x, h / 2, z);
    });
  } else if (envType === 'suburbs' || envType === 'military') {
    const wallMat = envType === 'military' ? mats.camo : mats.siding;
    addBox(12, 6.5, 10, wallMat, -22, 3.25, -28);
    addBox(12, 6.5, 10, wallMat, 22, 3.25, -30);
    for (let t = 0; t < 12; t += 1) {
      const tx = -34 + t * 6.2;
      const tz = -26 - (t % 3) * 11;
      const trunk = new THREE.Mesh(geos.cyl, mats.trunk);
      trunk.scale.set(0.45, 4.0, 0.45);
      trunk.position.set(tx, 2.0, tz);
      capGroup.add(trunk);

      const crown = new THREE.Mesh(geos.cone, mats.foliage);
      crown.scale.set(3.8, 5.2, 3.8);
      crown.position.set(tx, 5.6, tz);
      capGroup.add(crown);
    }
  }

  return capGroup;
}

export function buildModularLevelWorld(levelConfig, textureLib, quality = 'medium', seed = 123456) {
  const rng = createRng(seed);
  const assets = createSharedAssetPack(levelConfig.environment, textureLib, quality);

  // Construct module sequence: Entry straight -> randomized middle modules -> Finale plaza
  const middleCount = Math.max(4, (levelConfig.routeLength || 6) - 2);
  const pool = [...(levelConfig.pool || ['gentle_turn_left', 't_junction', 'narrow_alley', 'parking_lot'])];

  const sequence = ['straight_wreck'];
  let simHeading = 0;

  for (let i = 0; i < middleCount; i += 1) {
    const candidates = rng.shuffle(pool).filter((mType) => {
      // Prevent back-to-back identical modules for variety
      if (mType === sequence[sequence.length - 1] && pool.length > 1) return false;
      // Constrain cumulative heading within [-0.85, +0.85] rad so route weaves naturally forward
      if (simHeading > 0.55 && (mType.includes('left') || mType === 'sharp_corner_left')) return false;
      if (simHeading < -0.55 && (mType.includes('right') || mType === 'sharp_corner_right')) return false;
      return true;
    });

    const chosen = candidates[0] || rng.pick(pool);
    sequence.push(chosen);
    if (chosen === 'gentle_turn_left') simHeading += 0.44;
    else if (chosen === 'gentle_turn_right') simHeading -= 0.44;
    else if (chosen === 'sharp_corner_left') simHeading += 0.78;
    else if (chosen === 'sharp_corner_right') simHeading -= 0.78;
  }

  sequence.push('wide_plaza');

  const rootGroup = new THREE.Group();
  const modules = [];
  const allColliders = [];
  const allHazards = [];
  const allGateLocks = [];
  const allIntel = [];
  const allWaypoints = [new THREE.Vector3(0, 1.72, 4)];
  const nextHazardIdRef = { current: 1 };

  let cursor = { x: 0, z: 0, heading: 0 };

  for (let idx = 0; idx < sequence.length; idx += 1) {
    let modType = sequence[idx];
    let blueprint = getModuleBlueprint(modType, levelConfig.environment, rng);

    // Overlap guard against non-adjacent placed modules
    const candidateCenter = localToWorldXZ(0, -13, cursor.x, cursor.z, cursor.heading);
    const overlapsExisting = modules.some((prev, pIdx) => {
      if (idx - pIdx <= 1) return false;
      const d = Math.hypot(candidateCenter.x - prev.center.x, candidateCenter.z - prev.center.z);
      return d < 18;
    });
    if (overlapsExisting) {
      modType = 'straight_wreck';
      blueprint = getModuleBlueprint(modType, levelConfig.environment, rng);
    }

    const stageIntelId = idx === 1 ? levelConfig.intelId || `intel_${levelConfig.id}` : null;
    const built = buildModuleMeshAndColliders(blueprint, cursor, assets, rng, nextHazardIdRef, stageIntelId);
    built.index = idx;
    modules.push(built);
    rootGroup.add(built.group);
    allColliders.push(...built.worldColliders);
    allHazards.push(...built.hazards);
    allGateLocks.push(...built.gateLocks);
    if (built.intelBeacon) allIntel.push(built.intelBeacon);
    allWaypoints.push(...built.worldWaypoints);
    cursor = built.nextCursor;
  }

  const horizonCap = buildEndingHorizonCap(cursor, levelConfig.environment, assets);
  rootGroup.add(horizonCap);

  const curve = new THREE.CatmullRomCurve3(allWaypoints);

  // Map each module's encounter stop parameter `t` along the unified CatmullRomCurve3
  // Approximate t range per module cleanly using cumulative waypoint index ratio
  let wpCursor = 1;
  for (let i = 0; i < modules.length; i += 1) {
    const mod = modules[i];
    const wpCount = mod.worldWaypoints.length;
    const startT = wpCursor / Math.max(1, allWaypoints.length - 1);
    const endT = (wpCursor + wpCount - 1) / Math.max(1, allWaypoints.length - 1);
    mod.startT = startT;
    mod.endT = endT;
    mod.stopT = Math.min(0.96, startT + (endT - startT) * mod.encounterStopT);
    wpCursor += wpCount;
  }

  /**
   * Distance/window culling: keeps only modules around `currentModuleIdx` visible
   * (4 modules ahead + ending horizon cap) while disabling off-range PointLights
   * so Intel UHD 730 maintains high FPS without blank horizon gaps.
   */
  const updateVisibility = (currentT) => {
    let activeIdx = modules.length - 1;
    for (let i = 0; i < modules.length; i += 1) {
      if (currentT <= modules[i].endT) {
        activeIdx = i;
        break;
      }
    }
    for (let i = 0; i < modules.length; i += 1) {
      const visible = i >= activeIdx - 1 && i <= activeIdx + 4;
      modules[i].group.visible = visible;
      for (const light of modules[i].worldLights) {
        light.visible = visible;
      }
    }
    horizonCap.visible = activeIdx >= modules.length - 5;
    return activeIdx;
  };

  return {
    seed,
    group: rootGroup,
    curve,
    modules,
    colliders: allColliders,
    hazards: allHazards,
    gateLocks: allGateLocks,
    intelBeacons: allIntel,
    updateVisibility,
    dispose() {
      assets.dispose();
    }
  };
}
