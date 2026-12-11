/**
 * Gimbal-lock-free 3D DeviceOrientation aiming & calibration solver.
 * Handles portrait & landscape-primary/secondary screen orientations cleanly,
 * avoids 0/360 alpha jumps, and applies dead-zone, sensitivity, and smoothing.
 */

const DEG2RAD = Math.PI / 180;

function getScreenAngleRad() {
  if (typeof window === 'undefined') return 0;
  const angle = window.screen?.orientation?.angle ?? window.orientation ?? 0;
  return Number(angle) * DEG2RAD;
}

/**
 * Computes pointing vector in Earth coordinates (x=East, y=North, z=Up)
 * using intrinsic Z-X'-Y'' rotation matrix from DeviceOrientation angles.
 */
export function computePointingVector(alphaDeg, betaDeg, gammaDeg) {
  const a = (alphaDeg || 0) * DEG2RAD;
  const b = (betaDeg || 0) * DEG2RAD;
  const g = (gammaDeg || 0) * DEG2RAD;

  const cA = Math.cos(a);
  const sA = Math.sin(a);
  const cB = Math.cos(b);
  const sB = Math.sin(b);
  const cG = Math.cos(g);
  const sG = Math.sin(g);

  // Columns of R = Rz(alpha) * Rx(beta) * Ry(gamma)
  const r11 = cA * cG - sA * sB * sG;
  const r21 = sA * cG + cA * sB * sG;
  const r31 = -cB * sG;

  const r12 = -sA * cB;
  const r22 = cA * cB;
  const r32 = sB;

  const r13 = cA * sG + sA * sB * cG;
  const r23 = sA * sG - cA * sB * cG;
  const r33 = cB * cG;

  // Compensate for current screen orientation (portrait vs landscape-left/right)
  const theta = getScreenAngleRad();
  const cT = Math.cos(theta);
  const sT = Math.sin(theta);

  // Screen Up in device local coords: (sin(theta), cos(theta), 0)
  // Screen Back (-Z) in device local coords: (0, 0, -1)
  // Ergonomic gun grip vector blends back-normal and screen-up
  const lx = 0.55 * sT;
  const ly = 0.55 * cT;
  const lz = -0.835;

  const wx = r11 * lx + r12 * ly + r13 * lz;
  const wy = r21 * lx + r22 * ly + r23 * lz;
  const wz = r31 * lx + r32 * ly + r33 * lz;

  const len = Math.hypot(wx, wy, wz) || 1;
  return { x: wx / len, y: wy / len, z: wz / len };
}

function cross(a, b) {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x
  };
}

function dot(a, b) {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

function normalize(v) {
  const len = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}

export class GyroAimSolver {
  constructor() {
    this.calibrated = false;
    this.basis = null;
    this.lastSample = null;
    this.smoothed = { x: 0.5, y: 0.5 };
    this.filteredDelta = { yaw: 0, pitch: 0 };
  }

  calibrate(alphaDeg, betaDeg, gammaDeg) {
    const f0 = computePointingVector(alphaDeg, betaDeg, gammaDeg);
    const worldUp = Math.abs(f0.z) > 0.94 ? { x: 0, y: 1, z: 0 } : { x: 0, y: 0, z: 1 };
    // Right = forward x worldUp
    const r0 = normalize(cross(f0, worldUp));
    const u0 = normalize(cross(r0, f0));

    this.basis = { f0, r0, u0 };
    this.calibrated = true;
    this.smoothed = { x: 0.5, y: 0.5 };
    this.filteredDelta = { yaw: 0, pitch: 0 };
  }

  calibrateFromLatest() {
    if (!this.lastSample) return false;
    this.calibrate(this.lastSample.alpha, this.lastSample.beta, this.lastSample.gamma);
    return true;
  }

  processOrientation(alphaDeg, betaDeg, gammaDeg, prefs) {
    this.lastSample = { alpha: alphaDeg, beta: betaDeg, gamma: gammaDeg };

    if (!this.calibrated || !this.basis) {
      this.calibrate(alphaDeg, betaDeg, gammaDeg);
    }

    const p = computePointingVector(alphaDeg, betaDeg, gammaDeg);
    const { f0, r0, u0 } = this.basis;

    const fwd = dot(p, f0);
    const right = dot(p, r0);
    const up = dot(p, u0);

    let yawDeg = Math.atan2(right, Math.max(0.05, fwd)) * (180 / Math.PI);
    let pitchDeg = Math.asin(Math.max(-1, Math.min(1, up))) * (180 / Math.PI);

    // Dead-zone around center micro-jitter
    const dz = Number(prefs.deadZone ?? 0.14);
    if (Math.abs(yawDeg - this.filteredDelta.yaw) < dz) {
      yawDeg = this.filteredDelta.yaw;
    } else {
      this.filteredDelta.yaw = yawDeg;
    }

    if (Math.abs(pitchDeg - this.filteredDelta.pitch) < dz) {
      pitchDeg = this.filteredDelta.pitch;
    } else {
      this.filteredDelta.pitch = pitchDeg;
    }

    const sensX = Number(prefs.sensitivityX ?? 1.25);
    const sensY = Number(prefs.sensitivityY ?? 1.1);
    const invertSign = prefs.invertY ? -1 : 1;

    // ~36 degrees half-cone maps to edge of screen at 1.0x sensitivity
    const halfFovH = 36 / Math.max(0.25, sensX);
    const halfFovV = 24 / Math.max(0.25, sensY);

    const targetX = Math.max(0, Math.min(1, 0.5 + yawDeg / (2 * halfFovH)));
    const targetY = Math.max(0, Math.min(1, 0.5 - (invertSign * pitchDeg) / (2 * halfFovV)));

    const alphaSmooth = Math.max(0.05, 1 - Number(prefs.smoothing ?? 0.24));
    this.smoothed.x += (targetX - this.smoothed.x) * alphaSmooth;
    this.smoothed.y += (targetY - this.smoothed.y) * alphaSmooth;

    return {
      x: this.smoothed.x,
      y: this.smoothed.y,
      calibrated: this.calibrated
    };
  }
}
