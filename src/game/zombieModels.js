import * as THREE from 'three';
import { ZOMBIE_TYPES } from '../shared/constants.js';

/**
 * High-contrast, anatomically detailed low-poly zombie rigs with PBR normal-mapped
 * skin & tattered clothing, facial structure (brow, sockets, jaw, teeth),
 * clawed hands, boots, and reactive hit/stagger/attack/death animations.
 */
export class ZombieFactory {
  constructor(textureLib) {
    const skinPbr = textureLib.getPBRSet('zombieSkin');
    const clothPbr = textureLib.getPBRSet('zombieClothes');
    const rustPbr = textureLib.getPBRSet('rustMetal');

    this.geos = {
      cranium: new THREE.SphereGeometry(0.17, 12, 10),
      brow: new THREE.BoxGeometry(0.22, 0.055, 0.13),
      socket: new THREE.SphereGeometry(0.042, 7, 7),
      eye: new THREE.SphereGeometry(0.025, 6, 6),
      jaw: new THREE.BoxGeometry(0.15, 0.075, 0.14),
      teeth: new THREE.BoxGeometry(0.11, 0.025, 0.03),
      neck: new THREE.CylinderGeometry(0.068, 0.095, 0.14, 8),
      chest: new THREE.CylinderGeometry(0.245, 0.195, 0.36, 10),
      abdomen: new THREE.CylinderGeometry(0.195, 0.175, 0.24, 9),
      pelvis: new THREE.CylinderGeometry(0.19, 0.17, 0.2, 9),
      collarFlap: new THREE.BoxGeometry(0.38, 0.1, 0.28),
      ribBar: new THREE.BoxGeometry(0.17, 0.024, 0.04),
      upperArm: new THREE.CapsuleGeometry(0.066, 0.23, 5, 8),
      forearm: new THREE.CapsuleGeometry(0.052, 0.23, 5, 8),
      palm: new THREE.BoxGeometry(0.07, 0.095, 0.045),
      thigh: new THREE.CapsuleGeometry(0.086, 0.26, 5, 8),
      shin: new THREE.CapsuleGeometry(0.066, 0.26, 5, 8),
      boot: new THREE.BoxGeometry(0.115, 0.095, 0.23),
      armorPlate: new THREE.BoxGeometry(0.49, 0.4, 0.36),
      hazardStripe: new THREE.BoxGeometry(0.51, 0.085, 0.38),
      shoulderPad: new THREE.SphereGeometry(0.155, 9, 7),
      pustule: new THREE.IcosahedronGeometry(0.11, 1),
      helmet: new THREE.SphereGeometry(0.205, 11, 7, 0, Math.PI * 2, 0, Math.PI * 0.58),
      dorsalSpike: new THREE.ConeGeometry(0.065, 0.24, 6)
    };

    this.mats = {
      skinWalker: new THREE.MeshStandardMaterial({
        map: skinPbr.map,
        normalMap: skinPbr.normalMap,
        normalScale: new THREE.Vector2(0.9, 0.9),
        color: 0xa8c2a2,
        emissive: 0x162016,
        emissiveIntensity: 0.26,
        roughness: 0.64
      }),
      skinRunner: new THREE.MeshStandardMaterial({
        map: skinPbr.map,
        normalMap: skinPbr.normalMap,
        normalScale: new THREE.Vector2(0.9, 0.9),
        color: 0xcc978f,
        emissive: 0x24100e,
        emissiveIntensity: 0.28,
        roughness: 0.62
      }),
      skinTank: new THREE.MeshStandardMaterial({
        map: skinPbr.map,
        normalMap: skinPbr.normalMap,
        normalScale: new THREE.Vector2(1.0, 1.0),
        color: 0x8ea389,
        emissive: 0x161d15,
        emissiveIntensity: 0.26,
        roughness: 0.7
      }),
      skinSpitter: new THREE.MeshStandardMaterial({
        map: skinPbr.map,
        normalMap: skinPbr.normalMap,
        normalScale: new THREE.Vector2(0.9, 0.9),
        color: 0x99cf84,
        emissive: 0x193014,
        emissiveIntensity: 0.32,
        roughness: 0.56
      }),
      clothWalker: new THREE.MeshStandardMaterial({
        map: clothPbr.map,
        normalMap: clothPbr.normalMap,
        color: 0xb2a68a,
        emissive: 0x181510,
        emissiveIntensity: 0.22,
        roughness: 0.84
      }),
      clothRunner: new THREE.MeshStandardMaterial({
        map: clothPbr.map,
        normalMap: clothPbr.normalMap,
        color: 0xc24338,
        emissive: 0x240b09,
        emissiveIntensity: 0.26,
        roughness: 0.8
      }),
      clothSpitter: new THREE.MeshStandardMaterial({
        map: clothPbr.map,
        normalMap: clothPbr.normalMap,
        color: 0xc7a730,
        emissive: 0x221b06,
        emissiveIntensity: 0.26,
        roughness: 0.78
      }),
      pants: new THREE.MeshStandardMaterial({
        map: clothPbr.map,
        normalMap: clothPbr.normalMap,
        color: 0x3b495c,
        emissive: 0x0c1118,
        emissiveIntensity: 0.2,
        roughness: 0.86
      }),
      boots: new THREE.MeshStandardMaterial({
        color: 0x1e2024,
        roughness: 0.75,
        metalness: 0.18
      }),
      armor: new THREE.MeshStandardMaterial({
        map: rustPbr.map,
        normalMap: rustPbr.normalMap,
        roughnessMap: rustPbr.roughnessMap,
        color: 0x626c78,
        metalness: 0.6,
        roughness: 0.88
      }),
      hazardAmber: new THREE.MeshStandardMaterial({
        color: 0xe89b25,
        emissive: 0x3a2404,
        emissiveIntensity: 0.35,
        roughness: 0.44
      }),
      socketDark: new THREE.MeshStandardMaterial({ color: 0x140d0e, roughness: 0.9 }),
      teeth: new THREE.MeshStandardMaterial({ color: 0xd9d2be, roughness: 0.5 }),
      bloodPatch: new THREE.MeshStandardMaterial({
        color: 0x991218,
        roughness: 0.32
      }),
      eyeRed: new THREE.MeshBasicMaterial({ color: 0xff3b28 }),
      eyeAmber: new THREE.MeshBasicMaterial({ color: 0xffc633 }),
      eyeAcid: new THREE.MeshBasicMaterial({ color: 0x8cff3b }),
      weakSpot: new THREE.MeshStandardMaterial({
        color: 0xff6224,
        emissive: 0xff3b00,
        emissiveIntensity: 1.75,
        roughness: 0.28
      }),
      acidPustule: new THREE.MeshStandardMaterial({
        color: 0x7bff4d,
        emissive: 0x44d918,
        emissiveIntensity: 1.5,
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
    hipPivot.position.y = 0.9;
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
    hipPivot.add(tagMesh(new THREE.Mesh(this.geos.pelvis, this.mats.pants), 'body'));

    // Spine / Abdomen + Chest
    const spinePivot = new THREE.Group();
    spinePivot.position.y = 0.08;
    hipPivot.add(spinePivot);

    const abdomen = tagMesh(new THREE.Mesh(this.geos.abdomen, torsoMat), 'body');
    abdomen.position.y = 0.14;
    spinePivot.add(abdomen);

    const chest = tagMesh(new THREE.Mesh(this.geos.chest, torsoMat), 'body');
    chest.position.y = 0.4;
    spinePivot.add(chest);

    const collar = tagMesh(new THREE.Mesh(this.geos.collarFlap, torsoMat), 'body');
    collar.position.set(0, 0.55, 0);
    collar.rotation.z = safeType === 'walker' ? 0.08 : 0;
    spinePivot.add(collar);

    // Bloodied chest tear & exposed ribs on Walkers/Runners
    const wound = tagMesh(new THREE.Mesh(this.geos.pustule, this.mats.bloodPatch), 'body');
    wound.scale.set(1.2, 1.0, 0.32);
    wound.position.set(0.04, 0.36, 0.21);
    spinePivot.add(wound);

    if (safeType === 'walker' || safeType === 'runner') {
      for (let r = 0; r < 3; r += 1) {
        const rib = tagMesh(new THREE.Mesh(this.geos.ribBar, this.mats.teeth), 'body');
        rib.position.set(0.04, 0.31 + r * 0.055, 0.22);
        spinePivot.add(rib);
      }
    }

    // Sculpted Head: Cranium, Brow Ridge, Sunken Eye Sockets, Glowing Eyes, Articulated Jaw & Teeth
    const headPivot = new THREE.Group();
    headPivot.position.y = 0.62;
    spinePivot.add(headPivot);

    const neck = tagMesh(new THREE.Mesh(this.geos.neck, skinMat), 'head');
    neck.position.y = 0.05;
    headPivot.add(neck);

    const cranium = tagMesh(new THREE.Mesh(this.geos.cranium, skinMat), 'head');
    cranium.position.y = 0.2;
    cranium.scale.set(0.94, 1.12, 1.04);
    headPivot.add(cranium);

    const brow = tagMesh(new THREE.Mesh(this.geos.brow, skinMat), 'head');
    brow.position.set(0, 0.24, 0.12);
    headPivot.add(brow);

    [-0.06, 0.06].forEach((ex) => {
      const socket = new THREE.Mesh(this.geos.socket, this.mats.socketDark);
      socket.position.set(ex, 0.2, 0.135);
      const eye = new THREE.Mesh(this.geos.eye, eyeMat);
      eye.position.set(ex, 0.2, 0.16);
      headPivot.add(socket, eye);
    });

    const jawPivot = new THREE.Group();
    jawPivot.position.set(0, 0.12, 0.04);
    headPivot.add(jawPivot);

    const jaw = tagMesh(new THREE.Mesh(this.geos.jaw, skinMat), 'head');
    jaw.position.set(0, -0.025, 0.045);
    const teeth = new THREE.Mesh(this.geos.teeth, this.mats.teeth);
    teeth.position.set(0, 0.015, 0.1);
    jawPivot.add(jaw, teeth);

    // Arms with sleeves, forearms & clawed hands
    const buildArm = (side) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.3, 0.52, 0);
      const upper = tagMesh(new THREE.Mesh(this.geos.upperArm, torsoMat), 'body');
      upper.position.y = -0.15;
      shoulder.add(upper);

      const elbow = new THREE.Group();
      elbow.position.y = -0.31;
      shoulder.add(elbow);

      const lower = tagMesh(new THREE.Mesh(this.geos.forearm, skinMat), 'body');
      lower.position.y = -0.15;
      elbow.add(lower);

      const hand = tagMesh(new THREE.Mesh(this.geos.palm, skinMat), 'body');
      hand.position.y = -0.32;
      elbow.add(hand);

      spinePivot.add(shoulder);
      return { shoulder, elbow };
    };

    const leftArm = buildArm(-1);
    const rightArm = buildArm(1);

    // Legs with thighs, shins & boots
    const buildLeg = (side) => {
      const hip = new THREE.Group();
      hip.position.set(side * 0.125, -0.05, 0);
      const thigh = tagMesh(new THREE.Mesh(this.geos.thigh, this.mats.pants), 'body');
      thigh.position.y = -0.2;
      hip.add(thigh);

      const knee = new THREE.Group();
      knee.position.y = -0.41;
      hip.add(knee);

      const shin = tagMesh(new THREE.Mesh(this.geos.shin, this.mats.pants), 'body');
      shin.position.y = -0.2;
      knee.add(shin);

      const boot = tagMesh(new THREE.Mesh(this.geos.boot, this.mats.boots), 'body');
      boot.position.set(0, -0.42, 0.04);
      knee.add(boot);

      hipPivot.add(hip);
      return { hip, knee };
    };

    const leftLeg = buildLeg(-1);
    const rightLeg = buildLeg(1);

    // Class-specific armor, pustules & boss silhouettes
    let telegraphMeshes = [];
    if (safeType === 'tank' || spec.isBoss) {
      const plate = tagMesh(new THREE.Mesh(this.geos.armorPlate, this.mats.armor), 'body');
      plate.position.set(0, 0.36, 0.02);
      spinePivot.add(plate);

      const stripe = tagMesh(new THREE.Mesh(this.geos.hazardStripe, this.mats.hazardAmber), 'body');
      stripe.position.set(0, 0.47, 0.03);
      spinePivot.add(stripe);

      const lPad = tagMesh(new THREE.Mesh(this.geos.shoulderPad, this.mats.armor), 'body');
      lPad.position.set(-0.34, 0.54, 0);
      const rPad = tagMesh(new THREE.Mesh(this.geos.shoulderPad, this.mats.armor), 'body');
      rPad.position.set(0.34, 0.54, 0);
      spinePivot.add(lPad, rPad);
    }

    if (safeType === 'spitter') {
      for (let i = 0; i < 4; i += 1) {
        const sac = tagMesh(new THREE.Mesh(this.geos.pustule, this.mats.acidPustule), 'weakpoint');
        sac.position.set((i - 1.5) * 0.11, 0.32 + (i % 2) * 0.16, 0.22);
        spinePivot.add(sac);
        telegraphMeshes.push(sac);
      }
    }

    if (spec.isBoss) {
      const helmet = tagMesh(new THREE.Mesh(this.geos.helmet, this.mats.armor), 'head');
      helmet.position.set(0, 0.22, 0);
      headPivot.add(helmet);

      const core = tagMesh(new THREE.Mesh(this.geos.pustule, this.mats.weakSpot), 'weakpoint');
      core.scale.set(1.45, 1.45, 1.2);
      core.position.set(0, 0.35, 0.25);
      spinePivot.add(core);

      const shoulderCore = tagMesh(new THREE.Mesh(this.geos.pustule, this.mats.weakSpot), 'weakpoint');
      shoulderCore.scale.set(1.25, 1.25, 1.25);
      shoulderCore.position.set(0.32, 0.65, 0.08);
      spinePivot.add(shoulderCore);

      [-0.14, 0.14].forEach((sx) => {
        const spike = tagMesh(new THREE.Mesh(this.geos.dorsalSpike, this.mats.armor), 'body');
        spike.position.set(sx, 0.64, -0.14);
        spike.rotation.x = -0.35;
        spinePivot.add(spike);
      });
    }

    root.scale.setScalar(spec.scale);
    const maxHp = Math.round(spec.maxHp * hpMultiplier);

    return {
      id: instanceId,
      typeId: safeType,
      spec,
      radius: this.getCollisionRadius(safeType),
      root,
      rig: {
        hipPivot,
        spinePivot,
        headPivot,
        leftArm,
        rightArm,
        leftLeg,
        rightLeg,
        jaw: jawPivot,
        telegraphMeshes
      },
      hp: maxHp,
      maxHp,
      speed: spec.speed * (0.94 + Math.random() * 0.14),
      phase: Math.random() * Math.PI * 2,
      state: 'approaching',
      staggerTimer: 0,
      hitReactionTimer: 0,
      deathTimer: 0,
      attackCooldown: 0.4,
      groanTimer: 1.5 + Math.random() * 4,
      spitCharge: 0,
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
      r.spinePivot.rotation.x = -0.4;
      r.headPivot.rotation.x = -0.48;
      r.leftArm.shoulder.rotation.x = -0.55;
      r.rightArm.shoulder.rotation.x = -0.55;
      if (z.staggerTimer <= 0) {
        z.state = 'approaching';
      }
      return;
    }

    // Subtle hit-flinch reaction even when not fully staggered
    let hitSnap = 0;
    if (z.hitReactionTimer > 0) {
      z.hitReactionTimer = Math.max(0, z.hitReactionTimer - dt);
      hitSnap = (z.hitReactionTimer / 0.16) * -0.28;
    }

    const p = time * (z.typeId === 'runner' ? 11.5 : 5.4) + z.phase;
    r.jaw.rotation.x = 0.08 + Math.abs(Math.sin(p * 0.7)) * 0.24;

    // Spitter attack telegraph: pustules pulse larger right before firing
    if (r.telegraphMeshes?.length) {
      const pulse = z.state === 'attacking' ? 1.15 + Math.sin(time * 18) * 0.22 : 1.0;
      for (const m of r.telegraphMeshes) {
        m.scale.setScalar(pulse);
      }
    }

    const stride = z.typeId === 'runner' ? 0.88 : z.typeId === 'tank' || z.spec.isBoss ? 0.52 : 0.64;
    r.leftLeg.hip.rotation.x = Math.sin(p) * stride;
    r.rightLeg.hip.rotation.x = -Math.sin(p) * stride;
    r.leftLeg.knee.rotation.x = Math.max(0, -Math.sin(p) * 0.65);
    r.rightLeg.knee.rotation.x = Math.max(0, Math.sin(p) * 0.65);

    r.hipPivot.position.y = 0.9 + Math.abs(Math.cos(p)) * (z.typeId === 'runner' ? 0.075 : 0.04);
    r.spinePivot.rotation.x = (z.typeId === 'runner' ? 0.36 : 0.14) + hitSnap * 0.6;
    r.spinePivot.rotation.z = Math.sin(p) * (z.typeId === 'walker' ? 0.13 : 0.06);
    r.headPivot.rotation.z = Math.cos(p * 0.6) * 0.14;
    r.headPivot.rotation.x = (z.typeId === 'runner' ? -0.25 : 0.06) + hitSnap;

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
