import * as THREE from 'three';

/**
 * First-person 3D weapon viewmodels with PBR metallic/polymer finishes,
 * holographic optic glass, rail notches, shell racks, and recoil/pump/reload animations.
 */
export class WeaponViewModel {
  constructor(textureLib) {
    this.root = new THREE.Group();
    this.weaponHolder = new THREE.Group();
    this.root.add(this.weaponHolder);

    this.weaponFillLight = new THREE.PointLight(0xeef5ff, 1.35, 2.5, 1);
    this.weaponFillLight.position.set(-0.2, 0.25, 0.15);
    this.root.add(this.weaponFillLight);

    const rustPbr = textureLib.getPBRSet('rustMetal');
    this.materials = {
      gunMetal: new THREE.MeshStandardMaterial({
        color: 0x454e59,
        normalMap: rustPbr.normalMap,
        normalScale: new THREE.Vector2(0.25, 0.25),
        metalness: 0.78,
        roughness: 0.28
      }),
      darkPolymer: new THREE.MeshStandardMaterial({
        color: 0x222730,
        metalness: 0.22,
        roughness: 0.64
      }),
      steel: new THREE.MeshStandardMaterial({
        color: 0xa4aebc,
        metalness: 0.88,
        roughness: 0.2
      }),
      woodGrip: new THREE.MeshStandardMaterial({
        color: 0x85502e,
        roughness: 0.54
      }),
      brassShell: new THREE.MeshStandardMaterial({
        color: 0xd9a838,
        metalness: 0.85,
        roughness: 0.28
      }),
      redShell: new THREE.MeshStandardMaterial({
        color: 0xb82b24,
        roughness: 0.45
      }),
      opticGlass: new THREE.MeshStandardMaterial({
        color: 0x5cb8ff,
        metalness: 0.1,
        roughness: 0.08,
        transparent: true,
        opacity: 0.35
      }),
      redDot: new THREE.MeshBasicMaterial({ color: 0xff4238 }),
      tritiumGreen: new THREE.MeshBasicMaterial({ color: 0x48ff8a })
    };

    const glowTex = textureLib.get('glow');
    this.muzzleSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: 0xffc66d,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    this.muzzleSprite.scale.set(0.32, 0.32, 0.32);
    this.weaponHolder.add(this.muzzleSprite);

    this.muzzleLight = new THREE.PointLight(0xffaa44, 0, 8, 2);
    this.weaponHolder.add(this.muzzleLight);

    this.models = {};
    this.activeWeaponId = 'pistol';
    this.recoil = 0;
    this.muzzleTimer = 0;
    this.reloadProgress = 0;
    this.isReloading = false;
    this.pumpTimer = 0;

    this.buildAllModels();
    this.setWeapon('pistol');
  }

  buildAllModels() {
    this.models.pistol = this.buildPistol();
    this.models.shotgun = this.buildShotgun();
    this.models.rifle = this.buildRifle();
    this.models.smg = this.buildSmg();
    this.models.magnum = this.buildMagnum();

    Object.values(this.models).forEach((m) => {
      m.group.visible = false;
      this.weaponHolder.add(m.group);
    });
  }

  buildPistol() {
    const g = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.042, 0.25), this.materials.darkPolymer);
    const dustCover = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.022, 0.11), this.materials.gunMetal);
    dustCover.position.set(0, -0.022, -0.065);
    const triggerGuard = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.036, 0.065), this.materials.darkPolymer);
    triggerGuard.position.set(0, -0.036, 0.025);

    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.048, 0.26), this.materials.steel);
    slide.position.set(0, 0.036, -0.005);
    const slideTop = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.01, 0.25), this.materials.gunMetal);
    slideTop.position.set(0, 0.062, -0.005);

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.24, 10), this.materials.gunMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.034, -0.042);

    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.145, 0.075), this.materials.darkPolymer);
    grip.position.set(0, -0.075, 0.075);
    grip.rotation.x = 0.22;
    const gripPanel = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.105, 0.05), this.materials.gunMetal);
    gripPanel.position.set(0, -0.075, 0.075);
    gripPanel.rotation.x = 0.22;

    const frontSight = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.015, 0.014), this.materials.tritiumGreen);
    frontSight.position.set(0, 0.072, -0.115);
    const rearLeft = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.014, 0.014), this.materials.tritiumGreen);
    rearLeft.position.set(-0.015, 0.07, 0.105);
    const rearRight = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.014, 0.014), this.materials.tritiumGreen);
    rearRight.position.set(0.015, 0.07, 0.105);

    g.add(frame, dustCover, triggerGuard, slide, slideTop, barrel, grip, gripPanel, frontSight, rearLeft, rearRight);
    return { group: g, slide, muzzleOffset: new THREE.Vector3(0, 0.04, -0.23) };
  }

  buildShotgun() {
    const g = new THREE.Group();
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.088, 0.28), this.materials.gunMetal);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.021, 0.56, 10), this.materials.steel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.024, -0.34);
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.48, 10), this.materials.gunMetal);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0, -0.015, -0.3);
    const pump = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.06, 0.2), this.materials.woodGrip);
    pump.position.set(0, -0.018, -0.27);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.095, 0.24), this.materials.woodGrip);
    stock.position.set(0, -0.03, 0.22);
    stock.rotation.x = 0.12;
    const sight = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.016, 0.016), this.materials.redDot);
    sight.position.set(0, 0.052, -0.6);

    // Side-saddle spare shells on receiver
    for (let s = 0; s < 4; s += 1) {
      const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.05, 8), this.materials.redShell);
      hull.position.set(-0.042, 0.005, -0.06 + s * 0.035);
      const brass = new THREE.Mesh(new THREE.CylinderGeometry(0.0095, 0.0095, 0.015, 8), this.materials.brassShell);
      brass.position.set(-0.042, -0.022, -0.06 + s * 0.035);
      g.add(hull, brass);
    }

    g.add(receiver, barrel, tube, pump, stock, sight);
    return { group: g, pump, muzzleOffset: new THREE.Vector3(0, 0.025, -0.64) };
  }

  buildRifle() {
    const g = new THREE.Group();
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.086, 0.3), this.materials.gunMetal);
    const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.074, 0.26), this.materials.darkPolymer);
    handguard.position.set(0, 0.01, -0.27);
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.012, 0.44), this.materials.steel);
    topRail.position.set(0, 0.048, -0.15);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.017, 0.24, 10), this.materials.steel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.015, -0.49);
    const flashHider = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.018, 0.06, 8), this.materials.darkPolymer);
    flashHider.rotation.x = Math.PI / 2;
    flashHider.position.set(0, 0.015, -0.61);

    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.16, 0.07), this.materials.steel);
    mag.position.set(0, -0.1, -0.06);
    mag.rotation.x = -0.15;
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.12, 0.065), this.materials.darkPolymer);
    grip.position.set(0, -0.085, 0.09);
    grip.rotation.x = 0.25;

    // Holographic sight housing + glass window + glowing reticle
    const opticBase = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.022, 0.08), this.materials.darkPolymer);
    opticBase.position.set(0, 0.058, -0.02);
    const opticHood = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.042, 0.055), this.materials.gunMetal);
    opticHood.position.set(0, 0.086, -0.02);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.008), this.materials.opticGlass);
    glass.position.set(0, 0.085, -0.02);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.0045, 6, 6), this.materials.redDot);
    dot.position.set(0, 0.085, -0.02);

    g.add(receiver, handguard, topRail, barrel, flashHider, mag, grip, opticBase, opticHood, glass, dot);
    return { group: g, muzzleOffset: new THREE.Vector3(0, 0.018, -0.64) };
  }

  buildSmg() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.082, 0.26), this.materials.gunMetal);
    const suppressor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 0.22, 12),
      this.materials.steel
    );
    suppressor.rotation.x = Math.PI / 2;
    suppressor.position.set(0, 0.012, -0.23);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.19, 0.048), this.materials.steel);
    mag.position.set(0, -0.11, -0.05);
    mag.rotation.x = -0.18;
    const foregrip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, 0.09, 8),
      this.materials.darkPolymer
    );
    foregrip.position.set(0, -0.07, -0.11);
    const sight = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.036, 0.052), this.materials.darkPolymer);
    sight.position.set(0, 0.058, 0);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.024, 0.008), this.materials.opticGlass);
    glass.position.set(0, 0.064, 0);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.0045, 6, 6), this.materials.tritiumGreen);
    dot.position.set(0, 0.065, 0);

    g.add(body, suppressor, mag, foregrip, sight, glass, dot);
    return { group: g, muzzleOffset: new THREE.Vector3(0, 0.014, -0.36) };
  }

  buildMagnum() {
    const g = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 0.22), this.materials.steel);
    const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.3), this.materials.steel);
    barrel.position.set(0, 0.024, -0.22);
    const ventRib = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.014, 0.29), this.materials.gunMetal);
    ventRib.position.set(0, 0.058, -0.22);
    const cylinder = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.04, 0.085, 12),
      this.materials.gunMetal
    );
    cylinder.rotation.x = Math.PI / 2;
    cylinder.position.set(0, 0.02, -0.04);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.145, 0.074), this.materials.woodGrip);
    grip.position.set(0, -0.08, 0.08);
    grip.rotation.x = 0.28;
    const frontSight = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.018, 0.02), this.materials.redDot);
    frontSight.position.set(0, 0.068, -0.35);

    g.add(frame, barrel, ventRib, cylinder, grip, frontSight);
    return { group: g, muzzleOffset: new THREE.Vector3(0, 0.028, -0.4) };
  }

  setWeapon(weaponId) {
    if (!this.models[weaponId]) return;
    Object.values(this.models).forEach((m) => {
      m.group.visible = false;
    });
    this.activeWeaponId = weaponId;
    const active = this.models[weaponId];
    active.group.visible = true;
    this.muzzleSprite.position.copy(active.muzzleOffset);
    this.muzzleLight.position.copy(active.muzzleOffset);
  }

  triggerFire(weaponId) {
    this.recoil = weaponId === 'shotgun' || weaponId === 'magnum' ? 1.0 : 0.55;
    this.muzzleTimer = 0.055;
    this.muzzleSprite.material.opacity = 1;
    this.muzzleSprite.material.rotation = Math.random() * Math.PI * 2;
    const scale = weaponId === 'shotgun' || weaponId === 'magnum' ? 0.52 : 0.34;
    this.muzzleSprite.scale.set(scale, scale, 1);
    this.muzzleLight.intensity = weaponId === 'shotgun' || weaponId === 'magnum' ? 6.0 : 3.8;
    if (weaponId === 'shotgun') {
      this.pumpTimer = 0.42;
    }
  }

  setReloading(active, progress = 0) {
    this.isReloading = active;
    this.reloadProgress = progress;
  }

  getMuzzleWorldPosition(targetVec) {
    const active = this.models[this.activeWeaponId];
    this.root.updateMatrixWorld(true);
    targetVec.copy(active.muzzleOffset);
    this.weaponHolder.localToWorld(targetVec);
    return targetVec;
  }

  update(dt, aimNdcX, aimNdcY, bobTime) {
    const targetYaw = -aimNdcX * 0.42;
    const targetPitch = aimNdcY * 0.34;

    this.recoil = Math.max(0, this.recoil - dt * 6.5);
    if (this.muzzleTimer > 0) {
      this.muzzleTimer -= dt;
      if (this.muzzleTimer <= 0) {
        this.muzzleSprite.material.opacity = 0;
        this.muzzleLight.intensity = 0;
      }
    }

    const active = this.models[this.activeWeaponId];
    if (active.slide) {
      active.slide.position.z = -0.005 + this.recoil * 0.045;
    }
    if (active.pump && this.pumpTimer > 0) {
      this.pumpTimer = Math.max(0, this.pumpTimer - dt);
      const pPhase = Math.sin((this.pumpTimer / 0.42) * Math.PI);
      active.pump.position.z = -0.27 + pPhase * 0.085;
    }

    const reloadDip = this.isReloading ? Math.sin(this.reloadProgress * Math.PI) : 0;

    this.weaponHolder.position.set(
      0.24 + aimNdcX * 0.05 + Math.cos(bobTime * 1.4) * 0.004,
      -0.22 + aimNdcY * 0.04 + Math.sin(bobTime * 2.8) * 0.004 - reloadDip * 0.16,
      -0.44 + this.recoil * 0.09
    );

    this.weaponHolder.rotation.set(
      targetPitch + this.recoil * 0.18 - reloadDip * 0.65,
      targetYaw,
      reloadDip * 0.38
    );
  }

  dispose() {
    Object.values(this.models).forEach((m) => {
      m.group.traverse((child) => {
        if (child.isMesh && child.geometry) {
          child.geometry.dispose();
        }
      });
    });
    Object.values(this.materials).forEach((mat) => mat.dispose());
    this.muzzleSprite.material.dispose();
  }
}
