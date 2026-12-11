/**
 * 2D XZ Oriented Bounding Box (OBB) collision resolution and obstacle-steering helpers.
 * Keeps zombies and the player from passing through cars, jersey barriers,
 * barrels, containers, and walls while allowing natural sliding around corners.
 */

/**
 * Resolves a circle at (pos.x, pos.z) with given radius against an array of OBB colliders.
 * Mutates `pos.x` and `pos.z` in place and returns true if any collision occurred.
 */
export function resolveCircleAgainstColliders(pos, radius, colliders) {
  let collided = false;

  for (let i = 0; i < colliders.length; i += 1) {
    const c = colliders[i];
    const dx = pos.x - c.x;
    const dz = pos.z - c.z;

    // Quick bounding-radius reject
    const maxR = c.boundRadius + radius;
    if (dx * dx + dz * dz > maxR * maxR) continue;

    // Transform circle center into collider's local XZ frame (rotate by -rotY)
    const cosR = Math.cos(c.rotY || 0);
    const sinR = Math.sin(c.rotY || 0);
    // World -> Local: localX = dx * cosR - dz * sinR, localZ = dx * sinR + dz * cosR
    const localX = dx * cosR - dz * sinR;
    const localZ = dx * sinR + dz * cosR;

    const clampedX = Math.max(-c.halfW, Math.min(c.halfW, localX));
    const clampedZ = Math.max(-c.halfD, Math.min(c.halfD, localZ));

    const diffX = localX - clampedX;
    const diffZ = localZ - clampedZ;
    const distSq = diffX * diffX + diffZ * diffZ;

    if (distSq >= radius * radius) continue;

    let pushLocalX = 0;
    let pushLocalZ = 0;

    if (distSq > 1e-6) {
      const dist = Math.sqrt(distSq);
      const overlap = radius - dist;
      pushLocalX = (diffX / dist) * overlap;
      pushLocalZ = (diffZ / dist) * overlap;
    } else {
      // Center is inside the box; push out along shortest axis
      const penX = c.halfW - Math.abs(localX);
      const penZ = c.halfD - Math.abs(localZ);
      if (penX < penZ) {
        pushLocalX = (localX >= 0 ? 1 : -1) * (penX + radius);
      } else {
        pushLocalZ = (localZ >= 0 ? 1 : -1) * (penZ + radius);
      }
    }

    // Rotate push vector back to World XZ (rotate by +rotY)
    const pushWorldX = pushLocalX * cosR + pushLocalZ * sinR;
    const pushWorldZ = -pushLocalX * sinR + pushLocalZ * cosR;

    pos.x += pushWorldX;
    pos.z += pushWorldZ;
    collided = true;
  }

  return collided;
}

/**
 * Checks if moving from `pos` in direction `(dirX, dirZ)` over `lookAhead` distance
 * hits a collider, and if so returns a tangent steering vector around the obstacle.
 */
export function steerAroundObstacles(pos, dirX, dirZ, radius, colliders, lookAhead = 1.6) {
  const probe = {
    x: pos.x + dirX * lookAhead,
    z: pos.z + dirZ * lookAhead
  };

  let hitCollider = null;
  let minDistSq = Infinity;

  for (let i = 0; i < colliders.length; i += 1) {
    const c = colliders[i];
    const dx = probe.x - c.x;
    const dz = probe.z - c.z;
    const maxR = c.boundRadius + radius;
    const dSq = dx * dx + dz * dz;
    if (dSq > maxR * maxR) continue;

    const cosR = Math.cos(c.rotY || 0);
    const sinR = Math.sin(c.rotY || 0);
    const localX = dx * cosR - dz * sinR;
    const localZ = dx * sinR + dz * cosR;
    const cx = Math.max(-c.halfW, Math.min(c.halfW, localX));
    const cz = Math.max(-c.halfD, Math.min(c.halfD, localZ));
    const ox = localX - cx;
    const oz = localZ - cz;

    if (ox * ox + oz * oz < radius * radius) {
      const centerDistSq = (pos.x - c.x) ** 2 + (pos.z - c.z) ** 2;
      if (centerDistSq < minDistSq) {
        minDistSq = centerDistSq;
        hitCollider = c;
      }
    }
  }

  if (!hitCollider) {
    return { x: dirX, z: dirZ };
  }

  // Pick left or right perpendicular tangent depending on which side of the obstacle we are on
  const perpX = -dirZ;
  const perpZ = dirX;
  const toObsX = hitCollider.x - pos.x;
  const toObsZ = hitCollider.z - pos.z;
  const side = perpX * toObsX + perpZ * toObsZ >= 0 ? -1 : 1;

  const steerX = dirX * 0.45 + perpX * side * 0.89;
  const steerZ = dirZ * 0.45 + perpZ * side * 0.89;
  const len = Math.hypot(steerX, steerZ) || 1;
  return { x: steerX / len, z: steerZ / len };
}
