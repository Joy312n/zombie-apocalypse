import * as THREE from 'three';
import { createRng } from './prng.js';
import { resolveCircleAgainstColliders } from './collisions.js';

const MODULE_TITLES = {
  straight_wreck: ['Street Barricade', 'Wrecked Avenue', 'Abandoned Block'],
  gentle_turn_left: ['Sweeping Bend Ambush', 'Roadside Curve'],
  gentle_turn_right: ['Sweeping Bend Ambush', 'Roadside Curve'],
  sharp_corner_left: ['Blind Corner Ambush', 'Sharp Turn Breach'],
  sharp_corner_right: ['Blind Corner Ambush', 'Sharp Turn Breach'],
  t_junction: ['Crossroad Convergence', 'T-Junction Crossfire'],
  narrow_alley: ['Service Alley Ambush', 'Doorway Chokepoint'],
  parking_lot: ['Parking Yard Horde', 'Parked Vehicle Ambush'],
  blocked_bypass: ['Roadblock Detour', 'Barricade Breach'],
  tunnel_underpass: ['Tunnel Chokepoint', 'Underpass Ambush'],
  wide_plaza: ['Containment Plaza', 'Final Stand']
};

/**
 * Computes camera forward & right unit vectors in XZ plane at an encounter stop.
 */
export function getCameraBasisXZ(stopPos, lookTarget) {
  const fx = lookTarget.x - stopPos.x;
  const fz = lookTarget.z - stopPos.z;
  const len = Math.hypot(fx, fz) || 1;
  const fwd = { x: fx / len, z: fz / len };
  const right = { x: -fwd.z, z: fwd.x };
  return { fwd, right };
}

/**
 * Validates and clamps a candidate spawn coordinate strictly inside the player's
 * forward-facing camera FOV cone (never behind, never too close, never outside
 * reasonable horizontal aiming arc, and never inside solid obstacles).
 */
export function validateSpawnInForwardCone(
  rawX,
  rawZ,
  stopPos,
  lookTarget,
  colliders,
  { maxHalfAngleDeg = 30, minFwd = 10.2, maxFwd = 22.0, maxSide = 6.2 } = {}
) {
  const { fwd, right } = getCameraBasisXZ(stopPos, lookTarget);
  const tanMax = Math.tan((maxHalfAngleDeg * Math.PI) / 180);

  const clampIntoCone = (pos) => {
    const dx = pos.x - stopPos.x;
    const dz = pos.z - stopPos.z;
    let fwdDist = dx * fwd.x + dz * fwd.z;
    let side = dx * right.x + dz * right.z;

    fwdDist = Math.max(minFwd, Math.min(maxFwd, fwdDist));
    const allowedSide = Math.min(maxSide, fwdDist * tanMax);
    side = Math.max(-allowedSide, Math.min(allowedSide, side));

    pos.x = stopPos.x + fwd.x * fwdDist + right.x * side;
    pos.z = stopPos.z + fwd.z * fwdDist + right.z * side;
  };

  const pos = new THREE.Vector3(rawX, 0, rawZ);
  clampIntoCone(pos);

  for (let pass = 0; pass < 3; pass += 1) {
    resolveCircleAgainstColliders(pos, 0.72, colliders);
    clampIntoCone(pos);
  }

  // Final check if wedged against an obstacle along the cone edge -> shift to clear road center
  const wedged = resolveCircleAgainstColliders({ x: pos.x, z: pos.z }, 0.48, colliders);
  if (wedged) {
    pos.x = stopPos.x + fwd.x * 13.5;
    pos.z = stopPos.z + fwd.z * 13.5;
    resolveCircleAgainstColliders(pos, 0.72, colliders);
    clampIntoCone(pos);
  }

  return pos;
}

function pickEncounterPattern(modType, rng) {
  switch (modType) {
    case 't_junction':
      return rng.pick(['cross_convergence', 'pincer_flank']);
    case 'narrow_alley':
      return rng.pick(['doorway_surge', 'alley_rush']);
    case 'blocked_bypass':
      return rng.pick(['barricade_hold', 'surprise_heavy']);
    case 'parking_lot':
      return rng.pick(['vehicle_ambush', 'pincer_flank']);
    case 'tunnel_underpass':
      return rng.pick(['front_wave', 'surprise_heavy']);
    default:
      return rng.pick(['front_wave', 'pincer_flank', 'mixed_rush', 'surprise_heavy']);
  }
}

function chooseZombieTypeForPattern(pattern, slotIdx, totalCount, difficultyMult, rng) {
  const allowTank = difficultyMult >= 1.05;
  const allowSpitter = difficultyMult >= 1.12;

  if (pattern === 'surprise_heavy' && slotIdx === totalCount - 1) {
    return allowTank ? 'tank' : 'runner';
  }
  if (pattern === 'doorway_surge' || pattern === 'alley_rush') {
    if (rng.chance(0.42)) return 'runner';
    if (allowSpitter && rng.chance(0.22)) return 'spitter';
    return 'walker';
  }
  if (pattern === 'cross_convergence' || pattern === 'pincer_flank') {
    if (slotIdx % 3 === 1) return 'runner';
    if (allowSpitter && slotIdx === totalCount - 2 && rng.chance(0.55)) return 'spitter';
    if (allowTank && slotIdx === 0 && rng.chance(0.45)) return 'tank';
    return 'walker';
  }

  const r = rng.next();
  if (allowTank && r < 0.16) return 'tank';
  if (allowSpitter && r < 0.34) return 'spitter';
  if (r < 0.64) return 'runner';
  return 'walker';
}

/**
 * Generates varied, environment-reactive encounters strictly inside the fixed
 * forward-facing camera cone for every stitched module.
 */
export function generateModularEncounters(modularWorld, levelConfig) {
  const rng = createRng((modularWorld.seed ^ 0x9e3779b9) >>> 0);
  const { modules, curve, colliders } = modularWorld;
  const diff = levelConfig.difficultyMult || 1.0;
  const checkpointModuleIdx = Math.floor(modules.length / 2);

  const encounters = [];

  for (let i = 0; i < modules.length; i += 1) {
    const mod = modules[i];
    const stopPos = curve.getPointAt(mod.stopT);
    const isCheckpoint = i === checkpointModuleIdx;
    const isFinale = i === modules.length - 1;
    const pattern = pickEncounterPattern(mod.type, rng);

    const anchors = rng.shuffle(mod.worldSpawns);
    const baseCount = isFinale ? 5 : isCheckpoint ? 5 : rng.int(4, 6);
    const scaledCount = Math.min(8, Math.max(4, Math.round(baseCount * (0.9 + (diff - 1) * 0.35))));
    const spawns = [];

    if (isFinale && levelConfig.boss) {
      const bossAnchor = mod.worldSpawns[0] || anchors[0];
      const bossPos = validateSpawnInForwardCone(
        bossAnchor.x,
        bossAnchor.z,
        stopPos,
        mod.worldLookTarget,
        colliders,
        { maxHalfAngleDeg: 14, minFwd: 13.5, maxFwd: 19.0, maxSide: 2.5 }
      );
      spawns.push({
        type: levelConfig.boss,
        worldPos: bossPos,
        delay: 0.35,
        hpMult: 0.92 + (diff - 1) * 0.25
      });

      for (let s = 1; s < scaledCount; s += 1) {
        const anchor = anchors[s % anchors.length];
        const pos = validateSpawnInForwardCone(
          anchor.x + rng.range(-1.1, 1.1),
          anchor.z + rng.range(-1.1, 1.1),
          stopPos,
          mod.worldLookTarget,
          colliders
        );
        const type = chooseZombieTypeForPattern('cross_convergence', s, scaledCount, diff, rng);
        spawns.push({
          type,
          worldPos: pos,
          delay: 1.2 + s * rng.range(0.75, 1.25),
          hpMult: diff
        });
      }
    } else if (isFinale) {
      const primary = anchors[0];
      const secondary = anchors[1 % anchors.length];
      spawns.push({
        type: 'tank',
        worldPos: validateSpawnInForwardCone(
          primary.x,
          primary.z,
          stopPos,
          mod.worldLookTarget,
          colliders,
          { maxHalfAngleDeg: 22, minFwd: 12.5, maxFwd: 19.5, maxSide: 4.0 }
        ),
        delay: 0.3,
        hpMult: diff * 1.15
      });
      spawns.push({
        type: levelConfig.miniBoss || 'tank',
        worldPos: validateSpawnInForwardCone(
          secondary.x,
          secondary.z,
          stopPos,
          mod.worldLookTarget,
          colliders,
          { maxHalfAngleDeg: 24, minFwd: 12.5, maxFwd: 19.5, maxSide: 4.5 }
        ),
        delay: 1.4,
        hpMult: diff * 1.15
      });
      for (let s = 2; s < scaledCount + 1; s += 1) {
        const anchor = anchors[s % anchors.length];
        spawns.push({
          type: chooseZombieTypeForPattern('pincer_flank', s, scaledCount, diff, rng),
          worldPos: validateSpawnInForwardCone(
            anchor.x + rng.range(-1.0, 1.0),
            anchor.z + rng.range(-1.0, 1.0),
            stopPos,
            mod.worldLookTarget,
            colliders
          ),
          delay: 0.8 + s * rng.range(0.6, 1.05),
          hpMult: diff
        });
      }
    } else {
      for (let s = 0; s < scaledCount; s += 1) {
        const anchor = anchors[s % anchors.length];
        const pos = validateSpawnInForwardCone(
          anchor.x + rng.range(-1.0, 1.0),
          anchor.z + rng.range(-1.0, 1.0),
          stopPos,
          mod.worldLookTarget,
          colliders
        );
        const type =
          isCheckpoint && s === scaledCount - 1 && levelConfig.miniBoss
            ? levelConfig.miniBoss
            : chooseZombieTypeForPattern(pattern, s, scaledCount, diff, rng);

        const baseDelay = s === 0 ? 0.15 : s * rng.range(0.48, 0.85);
        const delay = pattern === 'surprise_heavy' && s === scaledCount - 1 ? baseDelay + 1.1 : baseDelay;

        spawns.push({
          type,
          worldPos: pos,
          delay,
          hpMult: diff
        });
      }
    }

    const titleChoices = MODULE_TITLES[mod.type] || ['Sector Ambush'];
    const title =
      isFinale && levelConfig.boss
        ? `BOSS // ${levelConfig.title}`
        : isFinale
        ? `FINAL STAND // ${levelConfig.title}`
        : isCheckpoint
        ? `CHECKPOINT // ${rng.pick(titleChoices)}`
        : rng.pick(titleChoices);

    encounters.push({
      id: `${levelConfig.id}_enc_${i}`,
      moduleIndex: i,
      moduleType: mod.type,
      t: mod.stopT,
      title,
      isCheckpoint,
      isBossEncounter: Boolean(isFinale && levelConfig.boss),
      lookTarget: mod.worldLookTarget,
      spawns
    });
  }

  return encounters;
}
