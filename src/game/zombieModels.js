import * as THREE from 'three';
import { ZOMBIE_TYPES } from '../shared/constants.js';

/**
 * Shared low-overhead geometry/material cache for zombies.
 * Uses high-contrast necrotic skin, distinct colored clothing/armor silhouettes,
 * and subtle emissive lift so zombies remain clearly readable against any backdrop.
 */
export class ZombieFactory {
  constructor(textureLib) {
    const skinTex = textureLib.get('zombieSkin');
    const skinBump = textureLib.getBump('zombieSkin');
    const clothTex = textureLib.get('zombieClothes');
    const clothBump = textureLib.getBump('zombieClothes');
    const rustTex = textureLib.get('rustMetal');

    this.geos = {
      head: new THREE.SphereGeometry(0.18, 10, 9),
      jaw: new THREE.BoxGeometry(0.165, 0.085, 0.145),
      eye: new THREE.SphereGeometry(0.032, 6, 6),
      neck: new THREE.CylinderGeometry(0.075, 0.098, 0.14, 7),
      torso: new THREE.CylinderGeometry(0.25, 0.195, 0.56, 9),
      pelvis: new THREE.CylinderGeometry(0.195, 0.175, 0.2, 8),
      upperLimb: new THREE.CapsuleGeometry(0.07, 0.24, 4, 7),
      lowerLimb: new THREE.CapsuleGeometry(0.058, 0.26, 4, 7),
      hand: new THREE.SphereGeometry(0.065, 6, 6),
      armorPlate: new THREE.BoxGeometry(0.48, 0.38, 0.35),
      hazardStripe: new THREE.BoxGeometry(0.5, 0.09, 0.37),
      shoulderPad: new THREE.SphereGeometry(0.15, 8, 6),
      pustule: new THREE.IcosahedronGeometry(0.115, 1),
      helmet: new THREE.SphereGeometry(0.205, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.58)
    };

    this.mats = {
      skinWalker: new THREE.MeshStandardMaterial({
        map: skinTex,
        bumpMap: skinBump,
        bumpScale: 0.03,
        color: 0xaec7a8,
        emissive: 0x202b20,
        emissiveIntensity: 0.45,
        roughness: 0.65
      }),
      skinRunner: new THREE.MeshStandardMaterial({
        map: skinTex,
        color: 0xd19c94,
        emissive: 0x301715,
        emissiveIntensity: 0.48,
        roughness: 0.65
      }),
      skinTank: new THREE.MeshStandardMaterial({
        map: skinTex,
        color: 0x8ea389,
        emissive: 0x1c241b,
        emissiveIntensity: 0.45,
        roughness: 0.72
      }),
      skinSpitter: new THREE.MeshStandardMaterial({
        map: skinTex,
        color: 0x9bd186,
        emissive: 0x1f3818,
        emissiveIntensity: 0.5,
        roughness: 0.58
      }),
      clothWalker: new THREE.MeshStandardMaterial({
        map: clothTex,
        bumpMap: clothBump,
        bumpScale: 0.025,
        color: 0xb0a58b,
        emissive: 0x1f1c16,
        emissiveIntensity: 0.35,
        roughness: 0.85
      }),
      clothRunner: new THREE.MeshStandardMaterial({
        map: clothTex,
        color: 0xc2463c,
        emissive: 0x2d0d0b,
        emissiveIntensity: 0.42,
        roughness: 0.82
      }),
      clothSpitter: new THREE.MeshStandardMaterial({
        map: clothTex,
        color: 0xc4a432,
        emissive: 0x2a2208,
        emissiveIntensity: 0.42,
        roughness: 0.78
      }),
      pants: new THREE.MeshStandardMaterial({
        map: clothTex,
        color: 0x3b495c,
        emissive: 0x0e141c,
        emissiveIntensity: 0.3,
        roughness: 0.88
      }),
      armor: new THREE.MeshStandardMaterial({
        map: rustTex,
        color: 0x5d6773,
        emissive: 0x181c22,
        emissiveIntensity: 0.35,
        metalness: 0.55,
        roughness: 0.45
      }),
      hazardAmber: new THREE.MeshStandardMaterial({
        color: 0xe89b25,
        emissive: 0x452b05,
        emissiveIntensity: 0.5,
        roughness: 0.45
      }),
      bloodPatch: new THREE.MeshStandardMaterial({
        color: 0x991218,
        emissive: 0x2a0406,
        emissiveIntensity: 0.4,
        roughness: 0.4
      }),
      eyeRed: new THREE.MeshBasicMaterial({ color: 0xff3b28 }),
      eyeAmber: new THREE.MeshBasicMaterial({ color: 0xffc633 }),
      eyeAcid: new THREE.MeshBasicMaterial({ color: 0x8cff3b }),
      weakSpot: new THREE.MeshStandardMaterial({
        color: 0xff6224,
        emissive: 0xff3b00,
        emissiveIntensity: 2.0,
        roughness: 0.25
      }),
      acidPustule: new THREE.MeshStandardMaterial({
        color: 0x7bff4d,
        emissive: 0x44d918,
        emissiveIntensity: 1.75,
        roughness: 0.3
      })
    };
  }

  getCollisionRadius(typeId) {
    if (typeId === 'tank') return 0.65;
    if (typeId?.startsWith('boss_')) return 0.85;
    return 0.42;
  }

  createZombie(typeId, instanceId, hpMultiplier = 1.0) {
    const safeType = ZOMBIE_TYPES[typeId] ? typeId : 'walker';
    const spec = ZOMBIE_TYPES[safeType];
    const root = new THREE.Group();
    const hipPivot = new THREE.Group();
    hipPivot.position.y = 0.88;
    root.add(hipPivot);

    const skinMat =
      safeType === 'runner'
        ? this.mats.skinRunner
        : safeType === 'tank' || spec.isBoss
        ? this.mats.skinTank
        : safeType === 'spitter'
        ? this.mats.skinSpitter
        : this.mats.skinWalker;

    const torsoMat =
      safeType === 'tank' || spec.isBoss
        ? this.mats.armor
        : safeType === 'runner'
        ? this.mats.clothRunner
        : safeType === 'spitter'
        ? this.mats.clothSpitter
        : this.mats.clothWalker;

    const eyeMat =
      safeType === 'spitter'
        ? this.mats.eyeAcid
        : spec.isBoss || safeType === 'runner'
        ? this.mats.eyeRed
        : this.mats.eyeAmber;

    const tagMesh = (mesh, hitZone) => {
      mesh.userData = { zombieId: instanceId, hitZone };
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      return mesh;
    };

    // Pelvis
    const pelvis = tagMesh(new THREE.Mesh(this.geos.pelvis, this.mats.pants), 'body');
    hipPivot.add(pelvis);

    // Spine / Torso
    const spinePivot = new THREE.Group();
    spinePivot.position.y = 0.1;
    hipPivot.add(spinePivot);

    const torso = tagMesh(new THREE.Mesh(this.geos.torso, torsoMat), 'body');
    torso.position.y = 0.28;
    spinePivot.add(torso);

    // Contrasting crimson chest wound
    const wound = tagMesh(new THREE.Mesh(this.geos.pustule, this.mats.bloodPatch), 'body');
    wound.scale.set(1.15, 0.95, 0.35);
    wound.position.set(0.05, 0.31, 0.2);
    spinePivot.add(wound);

    // Head + Jaw + Glowing Eyes
    const headPivot = new THREE.Group();
    headPivot.position.y = 0.6;
    spinePivot.add(headPivot);

    const neck = tagMesh(new THREE.Mesh(this.geos.neck, skinMat), 'head');
    neck.position.y = 0.04;
    headPivot.add(neck);

    const head = tagMesh(new THREE.Mesh(this.geos.head, skinMat), 'head');
    head.position.y = 0.18;
    head.scale.set(0.96, 1.14, 1.02);
    headPivot.add(head);

    const jaw = tagMesh(new THREE.Mesh(this.geos.jaw, skinMat), 'head');
    jaw.position.set(0, 0.08, 0.065);
    headPivot.add(jaw);

    const leftEye = new THREE.Mesh(this.geos.eye, eyeMat);
    leftEye.position.set(-0.064, 0.2, 0.155);
    const rightEye = new THREE.Mesh(this.geos.eye, eyeMat);
    rightEye.position.set(0.064, 0.2, 0.155);
    headPivot.add(leftEye, rightEye);

    // Arms
    const buildArm = (side) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.3, 0.5, 0);
      const upper = tagMesh(new THREE.Mesh(this.geos.upperLimb, torsoMat), 'body');
      upper.position.y = -0.16;
      shoulder.add(upper);

      const elbow = new THREE.Group();
      elbow.position.y = -0.32;
      shoulder.add(elbow);

      const lower = tagMesh(new THREE.Mesh(this.geos.lowerLimb, skinMat), 'body');
      lower.position.y = -0.16;
      elbow.add(lower);

      const hand = tagMesh(new THREE.Mesh(this.geos.hand, skinMat), 'body');
      hand.position.y = -0.34;
      elbow.add(hand);

      spinePivot.add(shoulder);
      return { shoulder, elbow };
    };

    const leftArm = buildArm(-1);
    const rightArm = buildArm(1);

    // Legs
    const buildLeg = (side) => {
      const hip = new THREE.Group();
      hip.position.set(side * 0.125, -0.05, 0);
      const thigh = tagMesh(new THREE.Mesh(this.geos.upperLimb, this.mats.pants), 'body');
      thigh.scale.set(1.15, 1.1, 1.15);
      thigh.position.y = -0.2;
      hip.add(thigh);

      const knee = new THREE.Group();
      knee.position.y = -0.4;
      hip.add(knee);

      const shin = tagMesh(new THREE.Mesh(this.geos.lowerLimb, this.mats.pants), 'body');
      shin.scale.set(1.05, 1.12, 1.05);
      shin.position.y = -0.2;
      knee.add(shin);

      hipPivot.add(hip);
      return { hip, knee };
    };

    const leftLeg = buildLeg(-1);
    const rightLeg = buildLeg(1);

    // Distinct high-contrast silhouettes per type
    if (safeType === 'tank' || spec.isBoss) {
      const plate = tagMesh(new THREE.Mesh(this.geos.armorPlate, this.mats.armor), 'body');
      plate.position.set(0, 0.34, 0.02);
      spinePivot.add(plate);

      const stripe = tagMesh(new THREE.Mesh(this.geos.hazardStripe, this.mats.hazardAmber), 'body');
      stripe.position.set(0, 0.44, 0.03);
      spinePivot.add(stripe);

      const lPad = tagMesh(new THREE.Mesh(this.geos.shoulderPad, this.mats.armor), 'body');
      lPad.position.set(-0.34, 0.52, 0);
      const rPad = tagMesh(new THREE.Mesh(this.geos.shoulderPad, this.mats.armor), 'body');
      rPad.position.set(0.34, 0.52, 0);
      spinePivot.add(lPad, rPad);
    }

    if (safeType === 'spitter') {
      for (let i = 0; i < 4; i += 1) {
        const sac = tagMesh(new THREE.Mesh(this.geos.pustule, this.mats.acidPustule), 'weakpoint');
        sac.position.set((i - 1.5) * 0.11, 0.3 + (i % 2) * 0.16, 0.22);
        spinePivot.add(sac);
      }
    }

    if (spec.isBoss) {
      const helmet = tagMesh(new THREE.Mesh(this.geos.helmet, this.mats.armor), 'head');
      helmet.position.set(0, 0.21, 0);
      headPivot.add(helmet);

      const core = tagMesh(new THREE.Mesh(this.geos.pustule, this.mats.weakSpot), 'weakpoint');
      core.scale.set(1.4, 1.4, 1.15);
      core.position.set(0, 0.34, 0.24);
      spinePivot.add(core);

      const shoulderCore = tagMesh(new THREE.Mesh(this.geos.pustule, this.mats.weakSpot), 'weakpoint');
      shoulderCore.scale.set(1.25, 1.25, 1.25);
      shoulderCore.position.set(0.32, 0.64, 0.08);
      spinePivot.add(shoulderCore);
    }

    root.scale.setScalar(spec.scale);
    const maxHp = Math.round(spec.maxHp * hpMultiplier);

    return {
      id: instanceId,
      typeId: safeType,
      spec,
      radius: this.getCollisionRadius(safeType),
      root,
      rig: { hipPivot, spinePivot, headPivot, leftArm, rightArm, leftLeg, rightLeg, jaw },
      hp: maxHp,
      maxHp,
      speed: spec.speed * (0.94 + Math.random() * 0.14),
      phase: Math.random() * Math.PI * 2,
      state: 'approaching',
      staggerTimer: 0,
      deathTimer: 0,
      attackCooldown: 0.4,
      groanTimer: 1.5 + Math.random() * 4,
      encounterId: null
    };
  }

  animateZombie(z, dt, time) {
    const r = z.rig;

    if (z.state === 'dying') {
      z.deathTimer += dt;
      const t = Math.min(1, z.deathTimer / 0.55);
      z.root.rotation.x = THREE.MathUtils.lerp(0, -Math.PI * 0.48, t);
      z.root.position.y = THREE.MathUtils.lerp(0, -0.18, t);
      r.leftArm.shoulder.rotation.x = THREE.MathUtils.lerp(r.leftArm.shoulder.rotation.x, -2.1, t);
      r.rightArm.shoulder.rotation.x = THREE.MathUtils.lerp(r.rightArm.shoulder.rotation.x, -1.9, t);
      if (t >= 1) {
        z.state = 'dead';
      }
      return;
    }

    if (z.state === 'staggered') {
      z.staggerTimer -= dt;
      r.spinePivot.rotation.x = -0.38;
      r.headPivot.rotation.x = -0.45;
      r.leftArm.shoulder.rotation.x = -0.6;
      r.rightArm.shoulder.rotation.x = -0.6;
      if (z.staggerTimer <= 0) {
        z.state = 'approaching';
      }
      return;
    }

    const p = time * (z.typeId === 'runner' ? 11.5 : 5.4) + z.phase;
    r.jaw.rotation.x = 0.08 + Math.abs(Math.sin(p * 0.7)) * 0.2;

    const stride = z.typeId === 'runner' ? 0.88 : z.typeId === 'tank' || z.spec.isBoss ? 0.52 : 0.64;
    r.leftLeg.hip.rotation.x = Math.sin(p) * stride;
    r.rightLeg.hip.rotation.x = -Math.sin(p) * stride;
    r.leftLeg.knee.rotation.x = Math.max(0, -Math.sin(p) * 0.65);
    r.rightLeg.knee.rotation.x = Math.max(0, Math.sin(p) * 0.65);

    r.hipPivot.position.y = 0.88 + Math.abs(Math.cos(p)) * (z.typeId === 'runner' ? 0.075 : 0.04);
    r.spinePivot.rotation.x = z.typeId === 'runner' ? 0.36 : 0.14;
    r.spinePivot.rotation.z = Math.sin(p) * (z.typeId === 'walker' ? 0.12 : 0.06);
    r.headPivot.rotation.z = Math.cos(p * 0.6) * 0.14;
    r.headPivot.rotation.x = z.typeId === 'runner' ? -0.25 : 0.06;

    if (z.state === 'attacking') {
      const swipe = Math.sin(time * 12 + z.phase) * 0.9;
      r.leftArm.shoulder.rotation.x = -1.55 + swipe;
      r.rightArm.shoulder.rotation.x = -1.55 - swipe;
    } else if (z.typeId === 'runner') {
      r.leftArm.shoulder.rotation.x = -0.6 + Math.sin(p) * 0.75;
      r.rightArm.shoulder.rotation.x = -0.6 - Math.sin(p) * 0.75;
      r.leftArm.elbow.rotation.x = -0.85;
      r.rightArm.elbow.rotation.x = -0.85;
    } else {
      r.leftArm.shoulder.rotation.x = -1.32 + Math.sin(p * 0.5) * 0.18;
      r.rightArm.shoulder.rotation.x = -1.28 - Math.sin(p * 0.5) * 0.18;
      r.leftArm.elbow.rotation.x = -0.28;
      r.rightArm.elbow.rotation.x = -0.32;
    }
  }

  dispose() {
    Object.values(this.geos).forEach((g) => g.dispose());
    Object.values(this.mats).forEach((m) => m.dispose());
  }
}
