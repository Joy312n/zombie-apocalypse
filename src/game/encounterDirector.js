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
 * Non-mutating check verifying a circle at (x, z) has full clearance against all solid colliders.
 */
export function isSpawnPositionClear(x, z, clearanceRadius, colliders) {
  if (!colliders || !colliders.length) return true;
  const probe = { x, z };
  return !resolveCircleAgainstColliders(probe, clearanceRadius, colliders);
}

/**
 * Checks whether (x, z) lies strictly within the forward-facing camera FOV cone.
 */
export function isInsideForwardCone(
  x,
  z,
  stopPos,
  lookTarget,
  { maxHalfAngleDeg = 30, minFwd = 10.2, maxFwd = 22.0, maxSide = 6.2 } = {}
) {
  const { fwd, right } = getCameraBasisXZ(stopPos, lookTarget);
  const tanMax = Math.tan((maxHalfAngleDeg * Math.PI) / 180);
  const dx = x - stopPos.x;
  const dz = z - stopPos.z;
  const fwdDist = dx * fwd.x + dz * fwd.z;
  const side = Math.abs(dx * right.x + dz * right.z);
  if (fwdDist < minFwd - 0.05 || fwdDist > maxFwd + 0.05) return false;
  const allowedSide = Math.min(maxSide, fwdDist * tanMax) + 0.05;
  return side <= allowedSide;
}

/**
 * Validates and resolves a candidate spawn coordinate strictly inside the player's
 * forward-facing camera FOV cone and completely clear of solid colliders.
 * Returns null if no valid unobstructed position can be found (never forces a clipped spawn).
 */
export function validateSpawnInForwardCone(
  rawX,
  rawZ,
  stopPos,
  lookTarget,
  colliders,
  {
    maxHalfAngleDeg = 30,
    minFwd = 10.2,
    maxFwd = 22.0,
    maxSide = 6.2,
    clearanceRadius = 0.85,
    fallbackAnchors = []
  } = {}
) {
  const coneOpts = { maxHalfAngleDeg, minFwd, maxFwd, maxSide };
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

  const tryCandidate = (cx, cz) => {
    const pos = new THREE.Vector3(cx, 0, cz);
    clampIntoCone(pos);

    for (let pass = 0; pass < 4; pass += 1) {
      resolveCircleAgainstColliders(pos, clearanceRadius, colliders);
      clampIntoCone(pos);
    }

    if (
      isInsideForwardCone(pos.x, pos.z, stopPos, lookTarget, coneOpts) &&
      isSpawnPositionClear(pos.x, pos.z, clearanceRadius * 0.92, colliders)
    ) {
      return pos;
    }
    return null;
  };

  // 1. Try primary candidate
  const primary = tryCandidate(rawX, rawZ);
  if (primary) return primary;

  // 2. Try other predefined open anchors from the module
  for (const anchor of fallbackAnchors) {
    const res = tryCandidate(anchor.x, anchor.z);
    if (res) return res;
  }

  // 3. Try clean open-road lanes along the forward view cone
  const laneFwds = [13.5, 16.0, 18.5, 11.5];
  const laneSides = [0, -1.6, 1.6, -2.8, 2.8];
  for (const lf of laneFwds) {
    if (lf < minFwd || lf > maxFwd) continue;
    for (const ls of laneSides) {
      if (Math.abs(ls) > maxSide) continue;
      const cx = stopPos.x + fwd.x * lf + right.x * ls;
      const cz = stopPos.z + fwd.z * lf + right.z * ls;
      const res = tryCandidate(cx, cz);
      if (res) return res;
    }
  }

  return null;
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

function chooseZombieTypeForPattern(
  pattern,
  slotIdx,
  totalCount,
  difficultyMult,
  rng,
  { runnerCount = 0, maxRunners = 1, prevWasRunner = false } = {}
) {
  const allowTank = difficultyMult >= 1.05;
  const allowSpitter = difficultyMult >= 1.12;
  const canSpawnRunner = runnerCount < maxRunners && !prevWasRunner;

  if (pattern === 'surprise_heavy' && slotIdx === totalCount - 1) {
    if (allowTank) return 'tank';
    return canSpawnRunner && rng.chance(0.5) ? 'runner' : 'walker';
  }
  if (pattern === 'doorway_surge' || pattern === 'alley_rush') {
    if (canSpawnRunner && slotIdx >= 2 && rng.chance(0.18)) return 'runner';
    if (allowSpitter && slotIdx >= 2 && rng.chance(0.18)) return 'spitter';
    return 'walker';
  }
  if (pattern === 'cross_convergence' || pattern === 'pincer_flank') {
    if (allowTank && slotIdx === 0 && rng.chance(0.4)) return 'tank';
    if (allowSpitter && slotIdx === totalCount - 2 && rng.chance(0.45)) return 'spitter';
    if (canSpawnRunner && slotIdx === Math.floor(totalCount / 2) && rng.chance(0.35)) return 'runner';
    return 'walker';
  }

  const r = rng.next();
  if (allowTank && r < 0.14) return 'tank';
  if (allowSpitter && r < 0.28) return 'spitter';
  if (canSpawnRunner && r < 0.39) return 'runner';
  return 'walker';
}

function getClearanceRadius(typeId) {
  if (typeId?.startsWith('boss_')) return 1.25;
  if (typeId === 'tank') return 1.05;
  return 0.85;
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
    const baseCount = isFinale ? 6 : isCheckpoint ? 6 : rng.int(5, 7);
    const scaledCount = Math.min(9, Math.max(4, Math.round(baseCount * (0.9 + (diff - 1) * 0.32))));
    const maxRunners = isFinale || (isCheckpoint && diff >= 1.15) ? 2 : 1;
    let runnerCount = 0;
    let prevWasRunner = false;
    const spawns = [];

    const pushValidatedSpawn = (type, rawX, rawZ, delay, hpMult, extraOpts = {}) => {
      const pos = validateSpawnInForwardCone(
        rawX,
        rawZ,
        stopPos,
        mod.worldLookTarget,
        colliders,
        {
          clearanceRadius: getClearanceRadius(type),
          fallbackAnchors: anchors,
          ...extraOpts
        }
      );
      if (!pos) return false; // Never force a clipped/invalid spawn
      if (type === 'runner') {
        runnerCount += 1;
        prevWasRunner = true;
      } else {
        prevWasRunner = false;
      }
      spawns.push({ type, worldPos: pos, delay, hpMult });
      return true;
    };

    if (isFinale && levelConfig.boss) {
      const bossAnchor = mod.worldSpawns[0] || anchors[0];
      pushValidatedSpawn(
        levelConfig.boss,
        bossAnchor.x,
        bossAnchor.z,
        0.35,
        0.92 + (diff - 1) * 0.25,
        { maxHalfAngleDeg: 14, minFwd: 13.5, maxFwd: 19.0, maxSide: 2.5 }
      );

      for (let s = 1; s < scaledCount; s += 1) {
        const anchor = anchors[s % anchors.length];
        const type = chooseZombieTypeForPattern('cross_convergence', s, scaledCount, diff, rng, {
          runnerCount,
          maxRunners,
          prevWasRunner
        });
        pushValidatedSpawn(
          type,
          anchor.x + rng.range(-0.9, 0.9),
          anchor.z + rng.range(-0.9, 0.9),
          1.2 + s * rng.range(0.75, 1.2),
          diff
        );
      }
    } else if (isFinale) {
      const primary = anchors[0];
      const secondary = anchors[1 % anchors.length];
      pushValidatedSpawn(
        'tank',
        primary.x,
        primary.z,
        0.3,
        diff * 1.15,
        { maxHalfAngleDeg: 22, minFwd: 12.5, maxFwd: 19.5, maxSide: 4.0 }
      );
      pushValidatedSpawn(
        levelConfig.miniBoss || 'tank',
        secondary.x,
        secondary.z,
        1.4,
        diff * 1.15,
        { maxHalfAngleDeg: 24, minFwd: 12.5, maxFwd: 19.5, maxSide: 4.5 }
      );
      for (let s = 2; s < scaledCount + 1; s += 1) {
        const anchor = anchors[s % anchors.length];
        const type = chooseZombieTypeForPattern('pincer_flank', s, scaledCount, diff, rng, {
          runnerCount,
          maxRunners,
          prevWasRunner
        });
        pushValidatedSpawn(
          type,
          anchor.x + rng.range(-0.9, 0.9),
          anchor.z + rng.range(-0.9, 0.9),
          0.8 + s * rng.range(0.6, 1.05),
          diff
        );
      }
    } else {
      for (let s = 0; s < scaledCount; s += 1) {
        const anchor = anchors[s % anchors.length];
        const type =
          isCheckpoint && s === scaledCount - 1 && levelConfig.miniBoss
            ? levelConfig.miniBoss
            : chooseZombieTypeForPattern(pattern, s, scaledCount, diff, rng, {
                runnerCount,
                maxRunners,
                prevWasRunner
              });

        const baseDelay = s === 0 ? 0.15 : s * rng.range(0.48, 0.85);
        const delay = pattern === 'surprise_heavy' && s === scaledCount - 1 ? baseDelay + 1.1 : baseDelay;

        pushValidatedSpawn(
          type,
          anchor.x + rng.range(-0.9, 0.9),
          anchor.z + rng.range(-0.9, 0.9),
          delay,
          diff
        );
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
