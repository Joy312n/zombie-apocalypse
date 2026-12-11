import * as THREE from 'three';

/**
 * Modular, performance-conscious 3D environment builders with solid OBB colliders
 * for vehicles, barriers, barrels, containers, hospital gear, and walls.
 */
export function buildEnvironment(envType, textureLib, quality = 'medium') {
  const group = new THREE.Group();
  const disposables = { geometries: [], materials: [] };
  const flickeringLights = [];
  const colliders = [];

  const trackGeo = (g) => {
    disposables.geometries.push(g);
    return g;
  };
  const trackMat = (m) => {
    disposables.materials.push(m);
    return m;
  };

  const addCollider = (x, z, width, depth, rotY = 0, label = 'obstacle') => {
    const halfW = width * 0.5;
    const halfD = depth * 0.5;
    colliders.push({
      x,
      z,
      halfW,
      halfD,
      rotY,
      boundRadius: Math.hypot(halfW, halfD),
      label
    });
  };

  const mats = {
    asphalt: trackMat(
      new THREE.MeshStandardMaterial({
        map: textureLib.get('asphalt', { repeatX: 2, repeatY: 26 }),
        roughness: 0.88
      })
    ),
    concrete: trackMat(
      new THREE.MeshStandardMaterial({
        map: textureLib.get('concrete', { repeatX: 2, repeatY: 2 }),
        roughness: 0.82
      })
    ),
    facade: trackMat(
      new THREE.MeshStandardMaterial({
        map: textureLib.get('facade', { repeatX: 2, repeatY: 3 }),
        roughness: 0.8
      })
    ),
    brick: trackMat(
      new THREE.MeshStandardMaterial({
        map: textureLib.get('brick', { repeatX: 2, repeatY: 2 }),
        roughness: 0.86
      })
    ),
    siding: trackMat(
      new THREE.MeshStandardMaterial({
        map: textureLib.get('suburbSiding', { repeatX: 2, repeatY: 2 }),
        roughness: 0.82
      })
    ),
    rust: trackMat(
      new THREE.MeshStandardMaterial({
        map: textureLib.get('rustMetal', { repeatX: 1, repeatY: 1 }),
        metalness: 0.42,
        roughness: 0.58
      })
    ),
    grass: trackMat(
      new THREE.MeshStandardMaterial({
        map: textureLib.get('grass', { repeatX: 18, repeatY: 34 }),
        roughness: 0.94
      })
    ),
    camo: trackMat(
      new THREE.MeshStandardMaterial({
        map: textureLib.get('camo', { repeatX: 2, repeatY: 2 }),
        roughness: 0.76
      })
    ),
    hospitalTile: trackMat(
      new THREE.MeshStandardMaterial({
        map: textureLib.get('hospitalTile', { repeatX: 6, repeatY: 28 }),
        roughness: 0.5
      })
    ),
    darkMetal: trackMat(
      new THREE.MeshStandardMaterial({ color: 0x333a44, metalness: 0.62, roughness: 0.42 })
    ),
    tire: trackMat(new THREE.MeshStandardMaterial({ color: 0x1a1c20, roughness: 0.9 })),
    glass: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x5c85a6,
        metalness: 0.35,
        roughness: 0.14,
        transparent: true,
        opacity: 0.72
      })
    ),
    wood: trackMat(new THREE.MeshStandardMaterial({ color: 0x785538, roughness: 0.86 })),
    trunk: trackMat(new THREE.MeshStandardMaterial({ color: 0x453429, roughness: 0.92 })),
    foliage: trackMat(new THREE.MeshStandardMaterial({ color: 0x36522e, roughness: 0.88 })),
    hazardStripe: trackMat(new THREE.MeshStandardMaterial({ color: 0xe3a82b, roughness: 0.55 })),
    bioGreen: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x30ff88,
        emissive: 0x16b854,
        emissiveIntensity: 1.35,
        transparent: true,
        opacity: 0.76
      })
    ),
    hazardRed: trackMat(new THREE.MeshBasicMaterial({ color: 0xff3b3b })),
    lampGlow: trackMat(new THREE.MeshBasicMaterial({ color: 0xffd584 })),
    headlightGlow: trackMat(new THREE.MeshBasicMaterial({ color: 0xfff0c2 })),
    fireEmissive: trackMat(new THREE.MeshBasicMaterial({ color: 0xff7b29 }))
  };

  const geos = {
    box1: trackGeo(new THREE.BoxGeometry(1, 1, 1)),
    cyl: trackGeo(new THREE.CylinderGeometry(0.5, 0.5, 1, 10)),
    cone: trackGeo(new THREE.ConeGeometry(0.5, 1, 7)),
    wheel: trackGeo(new THREE.CylinderGeometry(0.36, 0.36, 0.24, 12))
  };
  geos.wheel.rotateZ(Math.PI / 2);

  const addBox = (w, h, d, mat, x, y, z, ry = 0, shadow = false, solid = false) => {
    const m = new THREE.Mesh(geos.box1, mat);
    m.scale.set(w, h, d);
    m.position.set(x, y, z);
    m.rotation.y = ry;
    m.castShadow = shadow;
    m.receiveShadow = true;
    group.add(m);
    if (solid) {
      addCollider(x, z, w, d, ry, 'box');
    }
    return m;
  };

  const addVehicle = (x, z, ry, bodyColorHex, variant = 'sedan') => {
    const car = new THREE.Group();
    const carMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: textureLib.get('rustMetal'),
        color: bodyColorHex,
        metalness: 0.35,
        roughness: 0.52
      })
    );
    const isBus = variant === 'bus';
    const isHumvee = variant === 'humvee';
    const len = isBus ? 7.6 : isHumvee ? 4.4 : 4.1;
    const width = isBus ? 2.3 : isHumvee ? 2.05 : 1.75;
    const bodyH = isBus ? 1.85 : isHumvee ? 0.95 : 0.72;

    const lower = new THREE.Mesh(geos.box1, carMat);
    lower.scale.set(width, bodyH, len);
    lower.position.y = 0.56 + bodyH * 0.5;
    lower.castShadow = true;
    lower.receiveShadow = true;
    car.add(lower);

    if (!isBus) {
      const cabin = new THREE.Mesh(geos.box1, carMat);
      cabin.scale.set(width * 0.88, isHumvee ? 0.65 : 0.56, len * 0.52);
      cabin.position.set(0, 0.56 + bodyH + 0.25, 0.15);
      cabin.castShadow = true;
      car.add(cabin);

      const windshield = new THREE.Mesh(geos.box1, mats.glass);
      windshield.scale.set(width * 0.82, 0.42, 0.08);
      windshield.position.set(0, 0.56 + bodyH + 0.24, -len * 0.24);
      windshield.rotation.x = -0.35;
      car.add(windshield);
    } else {
      // School bus side stripe & windows
      const stripe = new THREE.Mesh(geos.box1, mats.darkMetal);
      stripe.scale.set(width + 0.04, 0.18, len * 0.92);
      stripe.position.set(0, 1.35, 0);
      car.add(stripe);
    }

    // Subtle headlight lenses for silhouette readability
    [-width * 0.34, width * 0.34].forEach((hx) => {
      const hl = new THREE.Mesh(geos.box1, mats.headlightGlow);
      hl.scale.set(0.24, 0.14, 0.06);
      hl.position.set(hx, 0.85, -len * 0.5);
      car.add(hl);
    });

    const wheelOffsets = [
      [-width * 0.48, 0.36, len * 0.3],
      [width * 0.48, 0.36, len * 0.3],
      [-width * 0.48, 0.36, -len * 0.3],
      [width * 0.48, 0.36, -len * 0.3]
    ];
    wheelOffsets.forEach(([wx, wy, wz]) => {
      const wheel = new THREE.Mesh(geos.wheel, mats.tire);
      wheel.position.set(wx, wy, wz);
      car.add(wheel);
    });

    car.position.set(x, 0, z);
    car.rotation.y = ry;
    group.add(car);

    addCollider(x, z, width + 0.15, len + 0.15, ry, variant);
    return car;
  };

  const addStreetLight = (x, z, ry, lit = true, color = 0xffcb78) => {
    const pole = new THREE.Mesh(geos.cyl, mats.darkMetal);
    pole.scale.set(0.14, 6.2, 0.14);
    pole.position.set(x, 3.1, z);
    group.add(pole);

    const arm = new THREE.Mesh(geos.box1, mats.darkMetal);
    arm.scale.set(1.9, 0.1, 0.1);
    arm.position.set(x + Math.cos(ry) * 0.85, 6.1, z - Math.sin(ry) * 0.85);
    arm.rotation.y = ry;
    group.add(arm);

    const bulb = new THREE.Mesh(geos.box1, lit ? mats.lampGlow : mats.darkMetal);
    bulb.scale.set(0.36, 0.12, 0.22);
    const bx = x + Math.cos(ry) * 1.65;
    const bz = z - Math.sin(ry) * 1.65;
    bulb.position.set(bx, 5.98, bz);
    group.add(bulb);

    if (lit && quality !== 'low') {
      const light = new THREE.PointLight(color, 22, 26, 1.55);
      light.position.set(bx, 5.6, bz);
      group.add(light);
      if (Math.random() < 0.4) {
        flickeringLights.push({ light, base: 22, phase: Math.random() * 10 });
      }
    }
  };

  const addBurningBarrel = (x, z, withLight = true) => {
    const barrel = new THREE.Mesh(geos.cyl, mats.rust);
    barrel.scale.set(0.72, 1.08, 0.72);
    barrel.position.set(x, 0.54, z);
    barrel.castShadow = true;
    group.add(barrel);

    const flame = new THREE.Mesh(geos.cone, mats.fireEmissive);
    flame.scale.set(0.45, 0.65, 0.45);
    flame.position.set(x, 1.25, z);
    group.add(flame);

    addCollider(x, z, 0.82, 0.82, 0, 'barrel');

    if (withLight) {
      const light = new THREE.PointLight(0xff7d2c, 18, 18, 1.65);
      light.position.set(x, 1.65, z);
      group.add(light);
      flickeringLights.push({ light, flame, base: 18, phase: Math.random() * 10 });
    }
  };

  const addTree = (x, z, scale = 1, pine = false) => {
    const trunk = new THREE.Mesh(geos.cyl, mats.trunk);
    trunk.scale.set(0.38 * scale, 3.2 * scale, 0.38 * scale);
    trunk.position.set(x, 1.6 * scale, z);
    trunk.castShadow = quality === 'high';
    group.add(trunk);

    if (pine) {
      for (let tier = 0; tier < 3; tier += 1) {
        const cone = new THREE.Mesh(geos.cone, mats.foliage);
        const r = (2.6 - tier * 0.55) * scale;
        const h = (2.8 - tier * 0.3) * scale;
        cone.scale.set(r, h, r);
        cone.position.set(x, (3.2 + tier * 1.4) * scale, z);
        group.add(cone);
      }
    } else {
      const crown = new THREE.Mesh(geos.cone, mats.foliage);
      crown.scale.set(2.8 * scale, 3.4 * scale, 2.8 * scale);
      crown.position.set(x, 4.1 * scale, z);
      group.add(crown);
    }

    addCollider(x, z, 0.7 * scale, 0.7 * scale, 0, 'tree');
  };

  const addWeedPatch = (x, z, count = 4) => {
    // Purely decorative non-colliding grass tufts
    for (let i = 0; i < count; i += 1) {
      const tuft = new THREE.Mesh(geos.cone, mats.foliage);
      tuft.scale.set(0.32 + Math.random() * 0.22, 0.4 + Math.random() * 0.3, 0.32);
      tuft.position.set(x + (Math.random() - 0.5) * 1.1, 0.2, z + (Math.random() - 0.5) * 1.1);
      tuft.rotation.y = Math.random() * Math.PI;
      group.add(tuft);
    }
  };

  const addJerseyBarrier = (x, z, ry = 0) => {
    addBox(2.4, 0.88, 0.62, mats.concrete, x, 0.44, z, ry, true, true);
    // Hazard reflector strip on top for high visibility
    addBox(2.35, 0.09, 0.5, mats.hazardStripe, x, 0.91, z, ry, false, false);
  };

  // ============================================================================
  // BUILD ENVIRONMENT BY TYPE
  // ============================================================================

  if (envType === 'city') {
    const ground = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(110, 220)), mats.concrete);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, -0.02, -70);
    ground.receiveShadow = true;
    group.add(ground);

    const road = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(14, 210)), mats.asphalt);
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0.01, -70);
    road.receiveShadow = true;
    group.add(road);

    addBox(5, 0.22, 200, mats.concrete, -9.5, 0.1, -68);
    addBox(5, 0.22, 200, mats.concrete, 9.5, 0.1, -68);

    for (let z = 14; z >= -160; z -= 18) {
      const hL = 12 + ((Math.abs(z) * 7) % 14);
      const hR = 13 + ((Math.abs(z) * 11) % 15);
      addBox(12, hL, 15, z % 36 === 0 ? mats.brick : mats.facade, -17.5, hL / 2, z, 0, true, true);
      addBox(12, hR, 15, z % 36 === 0 ? mats.facade : mats.brick, 17.5, hR / 2, z, 0, true, true);
      addBox(2.4, 1.4, 2.2, mats.rust, -16, hL + 0.7, z - 2);
      addBox(2.8, 1.6, 2.4, mats.darkMetal, 16, hR + 0.8, z + 2);
    }

    // Plaza end wall & crashed helicopter hull
    addBox(40, 18, 8, mats.facade, 0, 9, -172, 0, false, true);
    addBox(6.2, 2.1, 2.5, mats.camo, 5.2, 1.05, -142, -0.45, true, true);
    addBox(5.2, 0.5, 0.6, mats.darkMetal, 8.6, 1.95, -144, -0.45);

    // Wrecked cars, taxis, police cruisers (positioned off center rail spline with clear collisions)
    addVehicle(-4.6, -10, 0.35, 0xd4a42c, 'sedan');
    addVehicle(4.8, -28, -0.45, 0x456080, 'sedan');
    addVehicle(-4.6, -50, 0.25, 0x993a35, 'sedan');
    addVehicle(4.8, -76, -0.3, 0x3b4d63, 'sedan');
    addVehicle(-5.0, -104, 0.65, 0xc99c2a, 'sedan');
    addVehicle(5.2, -130, -0.38, 0x4f5b66, 'sedan');

    addJerseyBarrier(-3.2, -18, 0.18);
    addJerseyBarrier(3.4, -44, -0.18);
    addJerseyBarrier(-3.2, -86, 0.12);
    addJerseyBarrier(3.6, -120, -0.22);

    addBurningBarrel(-5.8, -20, true);
    addBurningBarrel(5.6, -62, true);
    addBurningBarrel(-5.4, -118, true);
    addBurningBarrel(5.4, -138, quality !== 'low');

    for (let z = 6; z >= -145; z -= 24) {
      addStreetLight(-7.4, z, 0, true);
      addStreetLight(7.4, z - 12, Math.PI, true);
      addWeedPatch(-6.2, z - 4, 4);
      addWeedPatch(5.8, z - 9, 4);
    }
  } else if (envType === 'suburbs') {
    const grass = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(130, 220)), mats.grass);
    grass.rotation.x = -Math.PI / 2;
    grass.position.set(0, -0.02, -70);
    grass.receiveShadow = true;
    group.add(grass);

    const road = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(11.5, 210)), mats.asphalt);
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0.01, -70);
    road.receiveShadow = true;
    group.add(road);

    for (let z = 10; z >= -150; z -= 24) {
      [-1, 1].forEach((side) => {
        const hx = side * 14.5;
        const mat = (Math.abs(z) + side) % 2 === 0 ? mats.siding : mats.brick;
        addBox(9.5, 5.8, 10.5, mat, hx, 2.9, z, 0, true, true);
        const roof = new THREE.Mesh(geos.cone, mats.darkMetal);
        roof.scale.set(8.2, 3.2, 8.2);
        roof.position.set(hx, 7.3, z);
        roof.rotation.y = Math.PI / 4;
        group.add(roof);
        addBox(2.2, 0.3, 6.2, mats.wood, hx - side * 5.2, 0.25, z);
        addBox(0.2, 1.4, 2.0, mats.wood, hx - side * 4.8, 2.5, z - 2.2);
        addBox(0.2, 1.4, 2.0, mats.wood, hx - side * 4.8, 2.5, z + 2.2);
        addBox(0.3, 1.1, 14, mats.wood, side * 8.2, 0.55, z, 0, false, true);
        addTree(side * 10.5, z + 8, 1.15, false);
        addWeedPatch(side * 5.2, z - 5, 5);
      });
    }

    addVehicle(-3.8, -48, 0.28, 0xd49b24, 'bus');
    addVehicle(3.9, -18, -0.25, 0x4e6c85, 'sedan');
    addVehicle(-4.2, -92, 0.45, 0x993e3a, 'sedan');
    addVehicle(4.1, -124, -0.35, 0x62705e, 'sedan');

    addBurningBarrel(5.0, -56, true);
    addBurningBarrel(-5.0, -110, true);
    addJerseyBarrier(-2.8, -146, 0);
    addJerseyBarrier(2.8, -146, 0);

    for (let z = 4; z >= -140; z -= 28) {
      addStreetLight(-6.2, z, 0, true, 0xffbe75);
      addStreetLight(6.2, z - 14, Math.PI, true, 0xffaa66);
    }
  } else if (envType === 'military') {
    const forestFloor = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(140, 220)), mats.grass);
    forestFloor.rotation.x = -Math.PI / 2;
    forestFloor.position.set(0, -0.02, -70);
    forestFloor.receiveShadow = true;
    group.add(forestFloor);

    const road = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(12, 210)), mats.asphalt);
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0.01, -70);
    road.receiveShadow = true;
    group.add(road);

    for (let z = 16; z >= -155; z -= 10) {
      const inCompound = z < -52;
      if (!inCompound) {
        addTree(-9 - (Math.abs(z) % 5), z, 1.2 + (Math.abs(z) % 3) * 0.25, true);
        addTree(9 + (Math.abs(z * 2) % 5), z - 3, 1.15 + (Math.abs(z) % 3) * 0.25, true);
        addTree(-16, z - 5, 1.5, true);
        addTree(16, z - 2, 1.45, true);
      } else {
        addBox(1.2, 4.8, 9.5, mats.concrete, -10.5, 2.4, z, 0, true, true);
        addBox(1.2, 4.8, 9.5, mats.concrete, 10.5, 2.4, z, 0, true, true);
      }
      addWeedPatch(-5.8, z, 3);
      addWeedPatch(5.8, z - 4, 3);
    }

    [-1, 1].forEach((side) => {
      addBox(3.4, 8.5, 3.4, mats.darkMetal, side * 12, 4.25, -72, 0, true, true);
      addBox(4.2, 2.6, 4.2, mats.camo, side * 12, 9.6, -72);
      addBox(3.4, 8.5, 3.4, mats.darkMetal, side * 12, 4.25, -134, 0, true, true);
      addBox(4.2, 2.6, 4.2, mats.camo, side * 12, 9.6, -134);
    });

    addBox(3.2, 3.0, 7.2, mats.camo, -6.8, 1.5, -88, 0.1, true, true);
    addBox(3.2, 3.0, 7.2, mats.rust, 6.8, 1.5, -106, -0.08, true, true);

    addVehicle(4.2, -60, -0.35, 0x5d6b4b, 'humvee');
    addVehicle(-4.4, -102, 0.28, 0x5d6b4b, 'humvee');
    addJerseyBarrier(-3.2, -54, 0.15);
    addJerseyBarrier(3.2, -124, -0.15);

    addStreetLight(-7.2, -56, 0, true, 0x8cffaa);
    addStreetLight(7.2, -88, Math.PI, true, 0xffbe66);
    addStreetLight(-7.2, -126, 0, true, 0xff7055);
    addBurningBarrel(4.8, -76, true);
    addBurningBarrel(-5.2, -136, quality !== 'low');
  } else {
    const floor = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(24, 215)), mats.hospitalTile);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, -70);
    floor.receiveShadow = true;
    group.add(floor);

    addBox(24, 0.5, 215, mats.concrete, 0, 6.8, -70);
    for (let z = 14; z >= -160; z -= 14) {
      addBox(1.2, 6.8, 14, mats.concrete, -10.5, 3.4, z, 0, true, true);
      addBox(1.2, 6.8, 14, mats.concrete, 10.5, 3.4, z, 0, true, true);
      addBox(21, 0.65, 0.7, mats.darkMetal, 0, 6.3, z);

      const strip = new THREE.Mesh(geos.box1, z % 28 === 0 ? mats.hazardRed : mats.lampGlow);
      strip.scale.set(3.4, 0.12, 0.35);
      strip.position.set(0, 6.45, z);
      group.add(strip);

      if (z % 14 === 0 && quality !== 'low') {
        const light = new THREE.PointLight(z < -70 && z % 28 === 0 ? 0xff5a66 : 0xbce4ff, 19, 25, 1.5);
        light.position.set(0, 5.7, z);
        group.add(light);
        if (z % 28 === 0) {
          flickeringLights.push({ light, base: 19, phase: Math.random() * 10 });
        }
      }
    }

    // Solid triage reception desk & hospital gurneys
    addBox(4.4, 1.2, 1.8, mats.concrete, -4.8, 0.6, -12, 0.15, true, true);
    for (let z = -22; z >= -80; z -= 18) {
      addBox(1.2, 0.85, 2.4, mats.darkMetal, z % 36 === 0 ? -4.8 : 4.8, 0.42, z, 0.35, true, true);
    }

    [-1, 1].forEach((side) => {
      [-94, -112, -132, -144].forEach((z) => {
        const base = new THREE.Mesh(geos.cyl, mats.darkMetal);
        base.scale.set(1.6, 0.6, 1.6);
        base.position.set(side * 6.8, 0.3, z);
        group.add(base);

        const tube = new THREE.Mesh(geos.cyl, mats.bioGreen);
        tube.scale.set(1.3, 4.2, 1.3);
        tube.position.set(side * 6.8, 2.7, z);
        group.add(tube);

        const cap = new THREE.Mesh(geos.cyl, mats.darkMetal);
        cap.scale.set(1.6, 0.6, 1.6);
        cap.position.set(side * 6.8, 5.1, z);
        group.add(cap);

        addCollider(side * 6.8, z, 1.7, 1.7, 0, 'bio_vat');
      });
    });

    if (quality !== 'low') {
      const labLight = new THREE.PointLight(0x4aff9d, 22, 32, 1.45);
      labLight.position.set(0, 4.4, -136);
      group.add(labLight);
    }
    addBox(22, 7.2, 2, mats.concrete, 0, 3.6, -162, 0, false, true);
  }

  const particleCount = quality === 'low' ? 100 : quality === 'medium' ? 200 : 320;
  const positions = new Float32Array(particleCount * 3);
  for (let i = 0; i < particleCount; i += 1) {
    positions[i * 3] = (Math.random() - 0.5) * 26;
    positions[i * 3 + 1] = 0.3 + Math.random() * 6.5;
    positions[i * 3 + 2] = 20 - Math.random() * 175;
  }
  const dustGeo = trackGeo(new THREE.BufferGeometry());
  dustGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const dustMat = trackMat(
    new THREE.PointsMaterial({
      color: envType === 'hospital' ? 0x9effc4 : 0xd0d8e4,
      size: 0.075,
      transparent: true,
      opacity: 0.38
    })
  );
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  group.add(dustPoints);

  const update = (dt, time) => {
    for (let i = 0; i < flickeringLights.length; i += 1) {
      const f = flickeringLights[i];
      const n =
        Math.sin(time * 13 + f.phase) * 0.12 +
        Math.sin(time * 29 + f.phase * 2.1) * 0.1 +
        (Math.random() < 0.03 ? -0.35 : 0);
      f.light.intensity = Math.max(6, f.base * (0.9 + n));
      if (f.flame) {
        f.flame.scale.y = 0.55 + Math.sin(time * 16 + f.phase) * 0.14;
      }
    }
    dustPoints.position.y = Math.sin(time * 0.4) * 0.25;
  };

  const dispose = () => {
    disposables.geometries.forEach((g) => g.dispose());
    disposables.materials.forEach((m) => m.dispose());
  };

  return { group, colliders, update, dispose };
}
