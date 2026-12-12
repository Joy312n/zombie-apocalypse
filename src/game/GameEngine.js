import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ALL_CAMPAIGN_LEVELS,
  CHAPTERS,
  WEAPON_ORDER,
  WEAPONS,
  ZOMBIE_TYPES
} from '../shared/constants.js';
import { SPEAKERS, STAGE_STORY } from '../shared/storyData.js';
import { soundEngine } from '../shared/audio.js';
import { sharedTextureLib } from './textures.js';
import { ParticlePool } from './particlePool.js';
import { ZombieFactory } from './zombieModels.js';
import { WeaponViewModel } from './weaponModels.js';
import { buildEnvironment } from './environments.js';
import { buildModularLevelWorld } from './worldModules.js';
import {
  generateModularEncounters,
  getCameraBasisXZ,
  isSpawnPositionClear,
  validateSpawnInForwardCone
} from './encounterDirector.js';
import { getSurvivalVantage } from './railPaths.js';
import { resolveCircleAgainstColliders, steerAroundObstacles } from './collisions.js';
import { generateRunSeed } from './prng.js';

export class GameEngine {
  constructor({
    canvas,
    mode, // 'campaign' | 'survival'
    levelId = 'city_1',
    arenaId = 'city_plaza',
    seed = null,
    checkpointEncounterIdx = 0,
    unlockedWeapons = ['pistol'],
    initialWeapon = 'pistol',
    settings,
    callbacks
  }) {
    this.canvas = canvas;
    this.mode = mode;
    this.levelId = levelId;
    this.arenaId = arenaId;
    this.seed = seed || generateRunSeed();
    this.unlockedWeapons = [...unlockedWeapons];
    this.settings = { ...settings };
    this.callbacks = callbacks || {};

    this.disposed = false;
    this.paused = false;
    this.ended = false;

    // Scene, camera, renderer
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(64, window.innerWidth / window.innerHeight, 0.1, 180);
    this.scene.add(this.camera);

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: this.settings.graphicsQuality !== 'low',
      powerPreference: 'high-performance'
    });
    this.renderer.shadowMap.enabled = this.settings.graphicsQuality !== 'low';
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.28;

    // Lightweight procedural IBL via PMREMGenerator + RoomEnvironment for crisp metallic/wet reflections
    try {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      this.envRenderTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
      this.scene.environment = this.envRenderTarget.texture;
      this.scene.environmentIntensity = 0.42;
      pmrem.dispose();
    } catch {
      this.envRenderTarget = null;
    }

    this.textureLib = sharedTextureLib;
    this.textureLib.preloadAllAsync();
    this.zombieFactory = new ZombieFactory(this.textureLib);
    this.particles = new ParticlePool(
      this.scene,
      this.settings.graphicsQuality === 'low' ? 120 : 240,
      36
    );
    this.weaponModel = new WeaponViewModel(this.textureLib);
    this.camera.add(this.weaponModel.root);

    // Camera-mounted tactical headlamp fill (zero extra shadow pass)
    this.tacticalLight = new THREE.PointLight(0xfff2dc, 2.4, 28, 1.1);
    this.tacticalLight.position.set(0, 0.15, -0.4);
    this.camera.add(this.tacticalLight);

    this.hemiLight = new THREE.HemisphereLight(0xb8cef0, 0x4d4740, 1.35);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(0xdde8ff, 1.8);
    this.dirLight.position.set(16, 28, 18);
    this.dirLight.castShadow = this.settings.graphicsQuality !== 'low';
    const shadowSize = this.settings.graphicsQuality === 'high' ? 1536 : 1024;
    this.dirLight.shadow.mapSize.set(shadowSize, shadowSize);
    this.dirLight.shadow.bias = -0.0005;
    this.dirLight.shadow.normalBias = 0.03;
    this.dirLight.shadow.camera.near = 2;
    this.dirLight.shadow.camera.far = 90;
    const d = 24;
    this.dirLight.shadow.camera.left = -d;
    this.dirLight.shadow.camera.right = d;
    this.dirLight.shadow.camera.top = d;
    this.dirLight.shadow.camera.bottom = -d;
    this.scene.add(this.dirLight);
    this.scene.add(this.dirLight.target);

    this.preloadedNextLevel = null;
    this.fogFadeTimer = 0;
    this.targetFogColor = new THREE.Color('#222b38');
    this.targetFogDensity = 0.0115;

    this.railState = 'moving';
    this.clearingTimer = 0;
    this.currentSpeed = 0;

    if (mode === 'campaign') {
      const levelMeta =
        ALL_CAMPAIGN_LEVELS.find((l) => l.id === levelId) || ALL_CAMPAIGN_LEVELS[0];
      this.levelMeta = levelMeta;
      this.chapterId = levelMeta.chapterId;

      this.scene.background = new THREE.Color(levelMeta.fogColor);
      this.scene.fog = new THREE.FogExp2(
        levelMeta.fogColor,
        levelMeta.environment === 'hospital' ? 0.0145 : 0.0115
      );
      this.targetFogColor.set(levelMeta.fogColor);
      this.targetFogDensity = levelMeta.environment === 'hospital' ? 0.0145 : 0.0115;

      this.modularWorld = buildModularLevelWorld(
        levelMeta,
        this.textureLib,
        this.settings.graphicsQuality,
        this.seed
      );
      this.scene.add(this.modularWorld.group);
      this.colliders = this.modularWorld.colliders;
      this.hazards = this.modularWorld.hazards;
      this.gateLocks = this.modularWorld.gateLocks || [];
      this.intelBeacons = this.modularWorld.intelBeacons || [];
      this.storyMeta = STAGE_STORY[levelMeta.id] || null;
      this.skirmishTriggered = new Set();

      const encounters = generateModularEncounters(this.modularWorld, levelMeta);
      this.rail = {
        curve: this.modularWorld.curve,
        moveSpeed: 5.8,
        encounters
      };

      const startEncIdx = Math.max(0, Math.min(encounters.length - 1, checkpointEncounterIdx || 0));
      this.nextEncounterIdx = startEncIdx;
      this.activeEncounter = null;
      this.railT = startEncIdx > 0 ? Math.max(0, encounters[startEncIdx].t - 0.025) : 0;
      this.basePos = this.rail.curve.getPointAt(this.railT);
      this.baseLookAt = this.rail.curve.getPointAt(Math.min(1, this.railT + 0.025));
      this.currentLookAt = this.baseLookAt.clone();
      this.modularWorld.updateVisibility(this.railT);
      this.scheduleNextLevelPreload();
    } else {
      const vantage = getSurvivalVantage(arenaId);
      const envMeta = CHAPTERS.find((c) => c.environment === vantage.environment) || CHAPTERS[0];
      this.chapterId = envMeta.id;
      this.scene.background = new THREE.Color(envMeta.fogColor);
      this.scene.fog = new THREE.FogExp2(
        envMeta.fogColor,
        vantage.environment === 'hospital' ? 0.0145 : 0.0115
      );
      this.environment = buildEnvironment(
        vantage.environment,
        this.textureLib,
        this.settings.graphicsQuality
      );
      this.scene.add(this.environment.group);
      this.colliders = this.environment.colliders || [];
      this.hazards = [];
      this.vantage = vantage;
      this.gateLocks = [];
      this.intelBeacons = [];
      this.storyMeta = null;
      this.skirmishTriggered = new Set();
      this.basePos = vantage.pos.clone();
      this.baseLookAt = vantage.lookAt.clone();
      this.currentLookAt = this.baseLookAt.clone();
      this.survivalWave = 0;
      this.waveTransitionTimer = 1.2;
    }

    // Combat state
    this.health = 300;
    this.maxHealth = 300;
    this.score = 0;
    this.kills = 0;
    this.headshots = 0;
    this.shotsFired = 0;
    this.shotsHit = 0;
    this.elapsedRunTime = 0;
    this.combo = 0;
    this.comboTimer = 0;

    this.currentWeaponId = this.unlockedWeapons.includes(initialWeapon)
      ? initialWeapon
      : this.unlockedWeapons[0] || 'pistol';
    this.ammoByWeapon = {};
    for (const id of WEAPON_ORDER) {
      this.ammoByWeapon[id] = WEAPONS[id].magSize;
    }
    this.weaponModel.setWeapon(this.currentWeaponId);

    this.isFiringHeld = false;
    this.fireCooldown = 0;
    this.reloading = false;
    this.reloadElapsed = 0;

    this.aimNorm = { x: 0.5, y: 0.5 };
    this.smoothLookOffset = { yaw: 0, pitch: 0 };
    this.cameraShake = 0;

    this.zombies = [];
    this.pendingSpawns = [];
    this.nextZombieId = 1;
    this.raycaster = new THREE.Raycaster();
    this.tmpVec = new THREE.Vector3();
    this.tmpDir = new THREE.Vector3();

    this.fpsFrames = 0;
    this.fpsTimer = 0;
    this.currentFps = 60;
    this.lastFrameTime = performance.now();
    this.totalSimTime = 0;
    this.hudSyncAccum = 0;

    this.applyGraphicsSettings(this.settings);
    this.handleResize();
    window.addEventListener('resize', this._onResize);

    this.prewarmShaders();
    this.emitHud(true);
    this.triggerStoryRadio('intro');
    soundEngine.startAmbientDrone();
    this.rafId = requestAnimationFrame(this._tick);
  }

  triggerStoryRadio(beatKey) {
    if (this.mode !== 'campaign' || !this.storyMeta?.radio?.[beatKey]) return;
    const entry = this.storyMeta.radio[beatKey];
    const speaker = SPEAKERS[entry.speaker] || SPEAKERS.reyes;
    soundEngine.playRadioChirp();
    if (this.callbacks.onRadioMessage) {
      this.callbacks.onRadioMessage({
        speaker: speaker.name,
        role: speaker.role,
        color: speaker.color,
        text: entry.text
      });
    }
  }

  prewarmShaders() {
    try {
      const types = ['walker', 'runner', 'tank', 'spitter', 'boss_brute'];
      const dummies = types.map((t) => {
        const z = this.zombieFactory.createZombie(t, -100, 1);
        z.root.position.set(this.basePos.x, 0, this.basePos.z - 8);
        z.root.scale.setScalar(0.001);
        this.scene.add(z.root);
        return z;
      });
      this.camera.position.copy(this.basePos);
      this.camera.lookAt(this.currentLookAt);
      this.renderer.compile(this.scene, this.camera);
      for (const z of dummies) {
        this.scene.remove(z.root);
      }
    } catch {
      // Safe fallback
    }
  }

  scheduleNextLevelPreload() {
    if (this.mode !== 'campaign' || this.disposed) return;
    const idx = ALL_CAMPAIGN_LEVELS.findIndex((l) => l.id === this.levelId);
    const next = idx >= 0 && idx + 1 < ALL_CAMPAIGN_LEVELS.length ? ALL_CAMPAIGN_LEVELS[idx + 1] : null;
    if (!next) return;

    const nextSeed = generateRunSeed();
    const buildNext = () => {
      if (this.disposed || this.preloadedNextLevel?.levelId === next.id) return;
      const world = buildModularLevelWorld(
        next,
        this.textureLib,
        this.settings.graphicsQuality,
        nextSeed
      );
      this.preloadedNextLevel = {
        levelId: next.id,
        seed: nextSeed,
        levelMeta: next,
        world
      };
    };

    if (typeof window.requestIdleCallback === 'function') {
      window.requestIdleCallback(buildNext, { timeout: 1400 });
    } else {
      setTimeout(buildNext, 500);
    }
  }

  transitionToLevel(nextLevelId, nextUnlockedWeapons = null, overrideSeed = null, checkpointEncounterIdx = 0) {
    if (this.disposed || this.mode !== 'campaign') return;
    const levelMeta =
      ALL_CAMPAIGN_LEVELS.find((l) => l.id === nextLevelId) || ALL_CAMPAIGN_LEVELS[0];
    if (Array.isArray(nextUnlockedWeapons)) {
      this.unlockedWeapons = [...nextUnlockedWeapons];
    }

    for (const z of this.zombies) {
      this.scene.remove(z.root);
    }
    this.zombies.length = 0;
    this.pendingSpawns.length = 0;

    const oldWorld = this.modularWorld;
    if (
      !overrideSeed &&
      this.preloadedNextLevel &&
      this.preloadedNextLevel.levelId === levelMeta.id
    ) {
      this.modularWorld = this.preloadedNextLevel.world;
      this.seed = this.preloadedNextLevel.seed;
      this.preloadedNextLevel = null;
    } else {
      if (this.preloadedNextLevel) {
        this.preloadedNextLevel.world.dispose();
        this.preloadedNextLevel = null;
      }
      this.seed = overrideSeed || generateRunSeed();
      this.modularWorld = buildModularLevelWorld(
        levelMeta,
        this.textureLib,
        this.settings.graphicsQuality,
        this.seed
      );
    }

    this.scene.add(this.modularWorld.group);
    this.colliders = this.modularWorld.colliders;
    this.hazards = this.modularWorld.hazards;
    this.gateLocks = this.modularWorld.gateLocks || [];
    this.intelBeacons = this.modularWorld.intelBeacons || [];
    this.storyMeta = STAGE_STORY[levelMeta.id] || null;
    this.skirmishTriggered = new Set();

    if (oldWorld) {
      this.scene.remove(oldWorld.group);
      oldWorld.dispose();
    }

    this.levelId = levelMeta.id;
    this.levelMeta = levelMeta;
    this.chapterId = levelMeta.chapterId;

    this.targetFogColor.set(levelMeta.fogColor);
    this.targetFogDensity = levelMeta.environment === 'hospital' ? 0.0145 : 0.0115;
    this.fogFadeTimer = 1.4;

    const encounters = generateModularEncounters(this.modularWorld, levelMeta);
    this.rail = {
      curve: this.modularWorld.curve,
      moveSpeed: 5.8,
      encounters
    };

    const startEncIdx = Math.max(0, Math.min(encounters.length - 1, checkpointEncounterIdx || 0));
    this.railT = startEncIdx > 0 ? Math.max(0, encounters[startEncIdx].t - 0.025) : 0;
    this.railState = 'moving';
    this.clearingTimer = 0;
    this.currentSpeed = 0;
    this.nextEncounterIdx = startEncIdx;
    this.activeEncounter = null;
    this.basePos.copy(this.rail.curve.getPointAt(this.railT));
    this.baseLookAt.copy(this.rail.curve.getPointAt(Math.min(1, this.railT + 0.025)));
    this.currentLookAt.copy(this.baseLookAt);
    this.modularWorld.updateVisibility(this.railT);

    this.health = this.maxHealth;
    this.score = 0;
    this.kills = 0;
    this.headshots = 0;
    this.shotsFired = 0;
    this.shotsHit = 0;
    this.elapsedRunTime = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.ended = false;
    this.paused = false;
    this.reloading = false;
    this.isFiringHeld = false;
    for (const id of WEAPON_ORDER) {
      this.ammoByWeapon[id] = WEAPONS[id].magSize;
    }
    this.lastFrameTime = performance.now();

    soundEngine.startAmbientDrone();
    this.scheduleNextLevelPreload();
    this.emitHud(true);
    this.triggerStoryRadio('intro');
    if (this.callbacks.onBanner) {
      this.callbacks.onBanner(`${levelMeta.code} // ${levelMeta.title.toUpperCase()}`);
    }
  }

  _onResize = () => {
    this.handleResize();
  };

  handleResize() {
    if (this.disposed) return;
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
    const maxDpr =
      this.settings.graphicsQuality === 'low'
        ? 1.0
        : this.settings.graphicsQuality === 'medium'
        ? 1.25
        : 1.6;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
  }

  applyGraphicsSettings(nextSettings) {
    this.settings = { ...this.settings, ...nextSettings };
    const q = this.settings.graphicsQuality;
    this.renderer.shadowMap.enabled = q !== 'low';
    this.dirLight.castShadow = q !== 'low';
    this.handleResize();
  }

  setUnlockedWeapons(weapons) {
    this.unlockedWeapons = [...weapons];
  }

  setPaused(paused) {
    this.paused = Boolean(paused);
    if (this.paused) {
      this.isFiringHeld = false;
    } else {
      this.lastFrameTime = performance.now();
    }
    this.emitHud(true);
  }

  setAim(normX, normY) {
    this.aimNorm.x = Math.max(0, Math.min(1, normX));
    this.aimNorm.y = Math.max(0, Math.min(1, normY));
  }

  fireStart() {
    if (this.paused || this.ended) return;
    this.isFiringHeld = true;
    this.tryFire();
  }

  fireStop() {
    this.isFiringHeld = false;
  }

  reload() {
    if (this.paused || this.ended || this.reloading) return;
    const weapon = WEAPONS[this.currentWeaponId];
    if (this.ammoByWeapon[this.currentWeaponId] >= weapon.magSize) return;
    this.reloading = true;
    this.reloadElapsed = 0;
    soundEngine.playReload();
    this.emitHud(true);
  }

  switchWeapon(specificId = null) {
    if (this.paused || this.ended) return;
    if (this.unlockedWeapons.length <= 1 && !specificId) return;

    let nextId = specificId;
    if (!nextId) {
      const idx = this.unlockedWeapons.indexOf(this.currentWeaponId);
      nextId = this.unlockedWeapons[(idx + 1) % this.unlockedWeapons.length];
    }
    if (!this.unlockedWeapons.includes(nextId) || nextId === this.currentWeaponId) return;

    this.currentWeaponId = nextId;
    this.reloading = false;
    this.reloadElapsed = 0;
    this.fireCooldown = 0.14;
    this.weaponModel.setWeapon(nextId);
    this.weaponModel.setReloading(false, 0);
    soundEngine.playSwitchWeapon();
    this.emitHud(true);
  }

  detonateHazardBarrel(hazardId) {
    const hazard = this.hazards.find((h) => h.id === hazardId && !h.detonated);
    if (!hazard) return;
    hazard.detonated = true;
    hazard.meshGroup.visible = false;

    soundEngine.playExplosion();
    this.particles.spawnBurst(hazard.worldPos, 'spark', 26);
    this.cameraShake = Math.min(0.14, this.cameraShake + 0.08);

    const blastRadius = 5.4;
    for (let i = 0; i < this.zombies.length; i += 1) {
      const z = this.zombies[i];
      if (z.state === 'dying' || z.state === 'dead') continue;
      const d = z.root.position.distanceTo(hazard.worldPos);
      if (d <= blastRadius) {
        const falloff = Math.max(0.35, 1 - d / blastRadius);
        const dmg = Math.round(185 * falloff);
        this.damageZombie(z, dmg, 2.0, true, z.root.position.clone().add(new THREE.Vector3(0, 1.1, 0)));
      }
    }
  }

  tryFire() {
    if (this.paused || this.ended || this.reloading || this.fireCooldown > 0) return;

    const weapon = WEAPONS[this.currentWeaponId];
    const currentAmmo = this.ammoByWeapon[this.currentWeaponId];
    if (currentAmmo <= 0) {
      soundEngine.playEmptyClick();
      this.fireCooldown = 0.22;
      this.reload();
      return;
    }

    this.ammoByWeapon[this.currentWeaponId] = currentAmmo - 1;
    this.fireCooldown = weapon.fireRateMs / 1000;
    this.shotsFired += 1;

    soundEngine.playShot(weapon.id);
    this.weaponModel.triggerFire(weapon.id);
    this.cameraShake = Math.min(
      0.06,
      this.cameraShake + (weapon.id === 'shotgun' || weapon.id === 'magnum' ? 0.035 : 0.015)
    );

    if (this.callbacks.onHaptic) {
      this.callbacks.onHaptic({ type: 'shot', weaponId: weapon.id });
    }

    const ndcX = this.aimNorm.x * 2 - 1;
    const ndcY = -(this.aimNorm.y * 2 - 1);
    const muzzleWorld = this.weaponModel.getMuzzleWorldPosition(new THREE.Vector3());

    const targetRoots = [];
    for (let i = 0; i < this.zombies.length; i += 1) {
      if (this.zombies[i].state !== 'dying' && this.zombies[i].state !== 'dead') {
        targetRoots.push(this.zombies[i].root);
      }
    }
    const hazardMeshes = [];
    for (let i = 0; i < this.hazards.length; i += 1) {
      if (!this.hazards[i].detonated) {
        hazardMeshes.push(this.hazards[i].meshGroup);
      }
    }
    const intelMeshes = [];
    for (let i = 0; i < this.intelBeacons.length; i += 1) {
      if (!this.intelBeacons[i].collected) {
        intelMeshes.push(this.intelBeacons[i].meshGroup);
      }
    }
    const lockMeshes = [];
    for (let i = 0; i < this.gateLocks.length; i += 1) {
      if (!this.gateLocks[i].unlocked) {
        lockMeshes.push(this.gateLocks[i].meshGroup);
      }
    }
    const acidMeshes = this.particles.getActiveAcidMeshes();
    const allTargets = [...acidMeshes, ...hazardMeshes, ...lockMeshes, ...intelMeshes, ...targetRoots];

    let anyHit = false;
    let anyHeadshot = false;
    let anyKill = false;

    for (let p = 0; p < weapon.pellets; p += 1) {
      const sx = ndcX + (Math.random() - 0.5) * weapon.spread;
      const sy = ndcY + (Math.random() - 0.5) * weapon.spread;
      this.raycaster.setFromCamera(new THREE.Vector2(sx, sy), this.camera);

      const hits = this.raycaster.intersectObjects(allTargets, true);
      let hitPoint = this.raycaster.ray.origin
        .clone()
        .addScaledVector(this.raycaster.ray.direction, 48);

      if (hits.length > 0) {
        const hitZombiesThisPellet = new Set();
        let remainingPierce = weapon.pierce;

        for (let h = 0; h < hits.length && remainingPierce > 0; h += 1) {
          const hit = hits[h];
          if (hit.object.userData?.isAcidProjectile) {
            this.particles.destroyAcidGlob(hit.object.userData.index);
            hitPoint = hit.point;
            anyHit = true;
            this.score += 40;
            remainingPierce -= 1;
            continue;
          }

          if (hit.object.userData?.isHazardBarrel) {
            this.detonateHazardBarrel(hit.object.userData.hazardId);
            hitPoint = hit.point;
            anyHit = true;
            remainingPierce -= 1;
            continue;
          }

          if (hit.object.userData?.isGateLock) {
            const lock = this.gateLocks.find(
              (l) => l.lockId === hit.object.userData.lockId && !l.unlocked
            );
            if (lock) {
              lock.unlocked = true;
              lock.meshGroup.visible = false;
              this.score += 250;
              soundEngine.playExplosion();
              this.particles.spawnBurst(lock.worldPos, 'spark', 18);
              for (const z of this.zombies) {
                if (z.state !== 'dead' && z.state !== 'dying' && z.root.position.distanceTo(lock.worldPos) <= 8.5) {
                  z.state = 'staggered';
                  z.staggerTimer = 1.1;
                }
              }
              if (this.callbacks.onBanner) {
                this.callbacks.onBanner('LOCK OVERRIDDEN // SHOCKWAVE STUN +250');
              }
            }
            hitPoint = hit.point;
            anyHit = true;
            remainingPierce -= 1;
            continue;
          }

          if (hit.object.userData?.isIntelBeacon) {
            const beacon = this.intelBeacons.find(
              (b) => b.intelId === hit.object.userData.intelId && !b.collected
            );
            if (beacon) {
              beacon.collected = true;
              beacon.meshGroup.visible = false;
              this.score += 300;
              soundEngine.playIntelPickup();
              this.particles.spawnBurst(beacon.worldPos, 'spark', 14);
              if (this.callbacks.onIntelCollected) {
                this.callbacks.onIntelCollected(beacon.intelId);
              }
              if (this.callbacks.onBanner) {
                this.callbacks.onBanner(
                  `INTEL RECOVERED // ${this.storyMeta?.intelTitle?.toUpperCase() || '+300 PTS'}`
                );
              }
            }
            hitPoint = hit.point;
            anyHit = true;
            remainingPierce -= 1;
            continue;
          }

          const zombieId = hit.object.userData?.zombieId;
          if (!zombieId || hitZombiesThisPellet.has(zombieId)) continue;
          const zombie = this.zombies.find((z) => z.id === zombieId);
          if (!zombie || zombie.state === 'dying' || zombie.state === 'dead') continue;

          hitZombiesThisPellet.add(zombieId);
          remainingPierce -= 1;
          hitPoint = hit.point;
          anyHit = true;

          const zone = hit.object.userData.hitZone;
          const isHead = zone === 'head';
          const isWeak = zone === 'weakpoint';
          const mult = isWeak ? 2.75 : isHead ? weapon.headshotMult : 1.0;
          const dmg = Math.round(weapon.damage * mult);

          if (isHead || isWeak) anyHeadshot = true;

          const killed = this.damageZombie(
            zombie,
            dmg,
            weapon.staggerPower,
            isHead || isWeak,
            hit.point
          );
          if (killed) anyKill = true;
        }
      } else {
        this.particles.spawnBurst(hitPoint, 'spark', 2);
      }

      this.particles.spawnTracer(muzzleWorld, hitPoint);
    }

    if (anyHit) {
      this.shotsHit += 1;
      soundEngine.playHitMarker(anyHeadshot);
      if (this.callbacks.onHitFeedback) {
        this.callbacks.onHitFeedback({ headshot: anyHeadshot, kill: anyKill });
      }
      if (anyKill && this.callbacks.onHaptic) {
        this.callbacks.onHaptic({ type: 'kill', headshot: anyHeadshot });
      }
    }

    if (this.ammoByWeapon[this.currentWeaponId] === 0) {
      this.reload();
    } else {
      this.emitHud(true);
    }
  }

  damageZombie(zombie, damage, staggerPower, isCrit, hitPoint) {
    zombie.hp = Math.max(0, zombie.hp - damage);
    zombie.hitReactionTimer = 0.16;
    this.particles.spawnBurst(hitPoint, 'blood', isCrit ? 12 : 7);

    if (zombie.hp <= 0) {
      zombie.state = 'dying';
      zombie.deathTimer = 0;
      this.kills += 1;
      if (isCrit) this.headshots += 1;

      this.combo += 1;
      this.comboTimer = 3.5;
      const comboBonus = Math.min(2.5, 1 + (this.combo - 1) * 0.12);
      this.score += Math.round(zombie.spec.score * (isCrit ? 1.35 : 1.0) * comboBonus);

      this.checkSurvivalUnlocks();
      return true;
    }

    // Boss 50% HP Enrage & Forward Reinforcement Surge (only while stopped in encounter)
    if (
      zombie.spec.isBoss &&
      !zombie.phase2Triggered &&
      zombie.hp <= zombie.maxHp * 0.5 &&
      (this.mode !== 'campaign' || (this.railState === 'encounter' && this.currentSpeed <= 0.05))
    ) {
      zombie.phase2Triggered = true;
      soundEngine.playZombieGroan(true);
      if (this.callbacks.onBanner) {
        this.callbacks.onBanner(`${zombie.spec.label.toUpperCase()} ENRAGED // REINFORCEMENTS!`);
      }
      const look = this.encounterLookTarget || this.currentLookAt;
      [-2.8, 2.8].forEach((lat, idx) => {
        const spawnPt = validateSpawnInForwardCone(
          zombie.root.position.x + lat,
          zombie.root.position.z - 1.5,
          this.basePos,
          look,
          this.colliders,
          { clearanceRadius: 0.9 }
        );
        if (!spawnPt) return;
        this.pendingSpawns.push({
          delay: 0.4 + idx * 0.6,
          typeId: idx === 1 && (this.levelMeta?.difficultyMult || 1) >= 1.2 ? 'runner' : 'walker',
          worldPos: spawnPt,
          encounterId: zombie.encounterId,
          hpMult: 1.0
        });
      });
    }

    const resistance = zombie.spec.isBoss ? 0.25 : zombie.typeId === 'tank' ? 0.45 : 1.0;
    if (Math.random() < staggerPower * resistance) {
      zombie.state = 'staggered';
      zombie.staggerTimer = zombie.spec.isBoss ? 0.16 : 0.28;
      this.tmpDir.subVectors(zombie.root.position, this.basePos).setY(0).normalize();
      zombie.root.position.addScaledVector(this.tmpDir, 0.25 * resistance);
    }
    return false;
  }

  checkSurvivalUnlocks() {
    if (this.mode !== 'survival') return;
    const thresholds = [
      { score: 1200, weapon: 'shotgun' },
      { score: 3000, weapon: 'rifle' },
      { score: 5500, weapon: 'smg' },
      { score: 8500, weapon: 'magnum' }
    ];
    for (const item of thresholds) {
      if (this.score >= item.score && !this.unlockedWeapons.includes(item.weapon)) {
        this.unlockedWeapons.push(item.weapon);
        if (this.callbacks.onWeaponUnlocked) {
          this.callbacks.onWeaponUnlocked(item.weapon);
        }
      }
    }
  }

  spawnZombie(typeId, worldPos, encounterId = null, hpMult = 1.0) {
    if (!worldPos) return false;

    // Campaign rule: never spawn zombies while the rail is moving
    if (this.mode === 'campaign' && (this.railState !== 'encounter' || this.currentSpeed > 0.05)) {
      return false;
    }

    const look = this.encounterLookTarget || this.currentLookAt;
    const { fwd } = getCameraBasisXZ(this.basePos, look);
    const fwdDist = (worldPos.x - this.basePos.x) * fwd.x + (worldPos.z - this.basePos.z) * fwd.z;
    if (fwdDist <= 6.5) {
      return false; // Never spawn behind or right on top of the player
    }

    const id = this.nextZombieId++;
    const z = this.zombieFactory.createZombie(typeId, id, hpMult);
    z.encounterId = encounterId;
    z.root.position.copy(worldPos);
    z.root.position.y = 0;

    for (let pass = 0; pass < 3; pass += 1) {
      resolveCircleAgainstColliders(z.root.position, z.radius + 0.12, this.colliders);
    }

    const postFwdDist =
      (z.root.position.x - this.basePos.x) * fwd.x + (z.root.position.z - this.basePos.z) * fwd.z;
    if (
      postFwdDist <= 6.5 ||
      !isSpawnPositionClear(z.root.position.x, z.root.position.z, z.radius * 0.92, this.colliders)
    ) {
      return false; // Skip invalid/blocked spawn rather than forcing clipping
    }

    z.root.lookAt(this.basePos.x, 0, this.basePos.z);
    this.scene.add(z.root);
    this.zombies.push(z);
    soundEngine.playZombieGroan(z.spec.isBoss);
    return true;
  }

  beginEncounter(encounter) {
    this.activeEncounter = encounter;
    this.railState = 'encounter';
    this.encounterLookTarget = encounter.lookTarget.clone();

    for (const sp of encounter.spawns) {
      const worldPos = sp.worldPos
        ? sp.worldPos.clone()
        : new THREE.Vector3(
            this.basePos.x + (sp.offset?.[0] || 0),
            0,
            this.basePos.z + (sp.offset?.[1] || -15)
          );
      this.pendingSpawns.push({
        delay: sp.delay,
        typeId: sp.type,
        worldPos,
        encounterId: encounter.id,
        hpMult: sp.hpMult || 1.0
      });
    }

    if (this.callbacks.onBanner) {
      this.callbacks.onBanner(
        encounter.isBossEncounter ? `WARNING // ${encounter.title}` : encounter.title
      );
    }
    if (encounter.isBossEncounter || this.nextEncounterIdx === (this.rail?.encounters?.length || 1) - 1) {
      this.triggerStoryRadio('boss');
    } else if (encounter.isCheckpoint) {
      this.triggerStoryRadio('checkpoint');
    }
  }

  spawnSurvivalWave() {
    this.survivalWave += 1;
    const w = this.survivalWave;
    const count = Math.min(18, 4 + Math.floor(w * 1.7));
    const hpMult = 1 + (w - 1) * 0.1;

    if (this.callbacks.onBanner) {
      this.callbacks.onBanner(w % 5 === 0 ? `WAVE ${w} // BOSS INCOMING` : `SURVIVAL WAVE ${w}`);
    }

    if (w % 5 === 0) {
      const bossType = w >= 10 ? 'boss_titan' : w >= 5 ? 'boss_brute' : 'boss_juggernaut';
      this.pendingSpawns.push({
        delay: 0.4,
        typeId: bossType,
        worldPos: new THREE.Vector3(this.basePos.x, 0, this.basePos.z - 21),
        encounterId: `wave_${w}`,
        hpMult: 0.85 + w * 0.08
      });
    }

    for (let i = 0; i < count; i += 1) {
      const roll = Math.random();
      let typeId = 'walker';
      if (w >= 2 && roll < 0.15) typeId = 'runner';
      else if (w >= 3 && roll < 0.32) typeId = 'spitter';
      else if (w >= 3 && roll < 0.48) typeId = 'tank';

      let chosenPos = null;
      for (let attempt = 0; attempt < 6; attempt += 1) {
        const xOffset = (Math.random() - 0.5) * 9.5;
        const zOffset = -14 - Math.random() * 10;
        const candX = this.basePos.x + xOffset;
        const candZ = this.basePos.z + zOffset;
        if (isSpawnPositionClear(candX, candZ, 0.95, this.colliders)) {
          chosenPos = new THREE.Vector3(candX, 0, candZ);
          break;
        }
      }
      if (!chosenPos) continue;

      this.pendingSpawns.push({
        delay: 0.25 + i * Math.max(0.35, 0.9 - w * 0.04),
        typeId,
        worldPos: chosenPos,
        encounterId: `wave_${w}`,
        hpMult
      });
    }
  }

  _tick = (now) => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this._tick);

    const rawDt = (now - this.lastFrameTime) / 1000;
    this.lastFrameTime = now;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));

    this.fpsFrames += 1;
    this.fpsTimer += rawDt;
    if (this.fpsTimer >= 0.5) {
      this.currentFps = Math.round(this.fpsFrames / this.fpsTimer);
      this.fpsFrames = 0;
      this.fpsTimer = 0;
    }

    if (!this.paused && !this.ended) {
      this.updateSimulation(dt);
    }

    this.renderer.render(this.scene, this.camera);
  };

  updateSimulation(dt) {
    this.totalSimTime += dt;
    this.elapsedRunTime += dt;

    if (this.fireCooldown > 0) {
      this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    }
    if (
      this.isFiringHeld &&
      WEAPONS[this.currentWeaponId].auto &&
      !this.reloading &&
      this.fireCooldown <= 0
    ) {
      this.tryFire();
    }

    if (this.reloading) {
      const reloadDur = WEAPONS[this.currentWeaponId].reloadTimeMs / 1000;
      this.reloadElapsed += dt;
      const progress = Math.min(1, this.reloadElapsed / reloadDur);
      this.weaponModel.setReloading(true, progress);
      if (progress >= 1) {
        this.reloading = false;
        this.reloadElapsed = 0;
        this.ammoByWeapon[this.currentWeaponId] = WEAPONS[this.currentWeaponId].magSize;
        this.weaponModel.setReloading(false, 0);
        this.emitHud(true);
      }
    }

    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.combo = 0;
      }
    }

    if (this.fogFadeTimer > 0) {
      this.fogFadeTimer = Math.max(0, this.fogFadeTimer - dt);
      const blend = 1 - Math.exp(-3.2 * dt);
      this.scene.background.lerp(this.targetFogColor, blend);
      this.scene.fog.color.lerp(this.targetFogColor, blend);
      this.scene.fog.density = THREE.MathUtils.lerp(
        this.scene.fog.density,
        this.targetFogDensity,
        blend
      );
    }

    let speedRatio = 0;
    if (this.mode === 'campaign') {
      const nextEnc = this.rail.encounters[this.nextEncounterIdx];
      this.modularWorld.updateVisibility(this.railT);

      if (this.railState === 'moving') {
        const distToEnc = nextEnc ? Math.max(0, nextEnc.t - this.railT) : 1;
        const approachWindow = 0.032;
        let targetSpeed = this.rail.moveSpeed;
        if (nextEnc && distToEnc < approachWindow) {
          const factor = Math.max(0.2, distToEnc / approachWindow);
          targetSpeed = this.rail.moveSpeed * factor;
        }
        this.currentSpeed = THREE.MathUtils.lerp(
          this.currentSpeed,
          targetSpeed,
          1 - Math.exp(-3.6 * dt)
        );

        const curveLen = this.rail.curve.getLength();
        this.railT = Math.min(1, this.railT + (this.currentSpeed * dt) / Math.max(1, curveLen));
        this.basePos.copy(this.rail.curve.getPointAt(this.railT));
        resolveCircleAgainstColliders(this.basePos, 0.58, this.colliders);

        const aheadT = Math.min(1, this.railT + 0.025);
        this.baseLookAt.copy(this.rail.curve.getPointAt(aheadT));
        this.baseLookAt.y = 1.45;

        if (nextEnc && distToEnc < 0.018) {
          this.baseLookAt.lerp(nextEnc.lookTarget, 1 - distToEnc / 0.018);
        }

        if (nextEnc && this.railT >= nextEnc.t) {
          this.railT = nextEnc.t;
          this.beginEncounter(nextEnc);
        } else if (this.railT >= 1 && !nextEnc) {
          this.finishRun(true);
          return;
        }
      } else if (this.railState === 'encounter') {
        this.currentSpeed = THREE.MathUtils.lerp(this.currentSpeed, 0, 1 - Math.exp(-8.5 * dt));
        if (this.currentSpeed <= 0.05) {
          this.currentSpeed = 0;
        }
        this.baseLookAt.copy(this.encounterLookTarget);

        const anyPending = this.pendingSpawns.length > 0;
        const anyAlive = this.zombies.some((z) => z.state !== 'dead');
        if (!anyPending && !anyAlive) {
          const clearedEncounter = this.activeEncounter;
          this.activeEncounter = null;
          this.nextEncounterIdx += 1;

          if (clearedEncounter?.isCheckpoint) {
            this.health = Math.min(this.maxHealth, this.health + 28);
            if (this.callbacks.onCheckpointReached) {
              this.callbacks.onCheckpointReached({
                levelId: this.levelId,
                encounterIdx: this.nextEncounterIdx,
                seed: this.seed
              });
            }
            if (this.callbacks.onBanner) {
              this.callbacks.onBanner('CHECKPOINT SAVED // +28 HP');
            }
          } else {
            this.health = Math.min(this.maxHealth, this.health + 16);
            if (this.nextEncounterIdx < this.rail.encounters.length && this.callbacks.onBanner) {
              this.callbacks.onBanner('AREA CLEAR // ADVANCING');
            }
          }

          if (this.nextEncounterIdx >= this.rail.encounters.length) {
            this.finishRun(true);
            return;
          }
          this.pendingSpawns.length = 0;
          this.railState = 'clearing';
          this.clearingTimer = 0.72;
        }
      } else if (this.railState === 'clearing') {
        this.currentSpeed = THREE.MathUtils.lerp(
          this.currentSpeed,
          this.rail.moveSpeed * 0.22,
          1 - Math.exp(-2.4 * dt)
        );
        const aheadT = Math.min(1, this.railT + 0.03);
        this.baseLookAt.copy(this.rail.curve.getPointAt(aheadT));
        this.baseLookAt.y = 1.45;

        this.clearingTimer -= dt;
        if (this.clearingTimer <= 0) {
          this.railState = 'moving';
        }
      }

      speedRatio = Math.min(1, this.currentSpeed / Math.max(0.1, this.rail.moveSpeed));
    } else {
      const anyPending = this.pendingSpawns.length > 0;
      const anyAlive = this.zombies.some((z) => z.state !== 'dead');
      if (!anyPending && !anyAlive) {
        this.waveTransitionTimer -= dt;
        if (this.waveTransitionTimer <= 0) {
          if (this.survivalWave > 0) {
            this.health = Math.min(this.maxHealth, this.health + 15);
          }
          this.spawnSurvivalWave();
          this.waveTransitionTimer = 2.4;
        }
      }
      this.environment.update(dt, this.totalSimTime);
    }

    this.currentLookAt.lerp(this.baseLookAt, 1 - Math.exp(-4.5 * dt));

    const canDrainSpawns =
      this.mode !== 'campaign' || (this.railState === 'encounter' && this.currentSpeed <= 0.05);

    if (canDrainSpawns) {
      for (let i = this.pendingSpawns.length - 1; i >= 0; i -= 1) {
        const sp = this.pendingSpawns[i];
        sp.delay -= dt;
        if (sp.delay <= 0) {
          this.spawnZombie(sp.typeId, sp.worldPos, sp.encounterId, sp.hpMult);
          this.pendingSpawns.splice(i, 1);
        }
      }
    } else if (this.mode === 'campaign' && this.railState !== 'encounter' && this.pendingSpawns.length > 0) {
      this.pendingSpawns.length = 0;
    }

    const walkBob = Math.sin(this.totalSimTime * 7.2) * 0.042 * speedRatio;
    const idleBreath = Math.sin(this.totalSimTime * 1.4) * 0.01 * (1 - speedRatio);
    const bobOffset = walkBob + idleBreath;
    this.cameraShake = Math.max(0, this.cameraShake - dt * 0.25);
    const sx = (Math.random() - 0.5) * this.cameraShake;
    const sy = (Math.random() - 0.5) * this.cameraShake;

    this.camera.position.set(this.basePos.x + sx, this.basePos.y + bobOffset + sy, this.basePos.z);

    this.dirLight.position.set(this.basePos.x + 14, 28, this.basePos.z + 12);
    this.dirLight.target.position.set(this.basePos.x, 0, this.basePos.z - 14);
    this.dirLight.target.updateMatrixWorld();

    const ndcX = this.aimNorm.x * 2 - 1;
    const ndcY = -(this.aimNorm.y * 2 - 1);
    const targetYaw = -ndcX * 0.42;
    const targetPitch = ndcY * 0.26;
    this.smoothLookOffset.yaw = THREE.MathUtils.lerp(
      this.smoothLookOffset.yaw,
      targetYaw,
      Math.min(1, dt * 12)
    );
    this.smoothLookOffset.pitch = THREE.MathUtils.lerp(
      this.smoothLookOffset.pitch,
      targetPitch,
      Math.min(1, dt * 12)
    );

    this.camera.lookAt(this.currentLookAt);
    this.camera.rotateY(this.smoothLookOffset.yaw);
    this.camera.rotateX(this.smoothLookOffset.pitch);

    this.weaponModel.update(dt, ndcX, ndcY, this.totalSimTime);
    this.particles.update(dt, this.camera.position, (dmg) => this.applyPlayerDamage(dmg));

    for (let i = 0; i < this.intelBeacons.length; i += 1) {
      const b = this.intelBeacons[i];
      if (!b.collected && b.coreMesh) {
        b.coreMesh.rotation.y += dt * 2.2;
      }
    }

    for (let i = this.zombies.length - 1; i >= 0; i -= 1) {
      const z = this.zombies[i];
      if (z.state === 'dead') {
        this.scene.remove(z.root);
        this.zombies.splice(i, 1);
        continue;
      }

      if (z.state !== 'dying' && z.state !== 'staggered') {
        const toPlayer = this.tmpDir.subVectors(this.basePos, z.root.position);
        toPlayer.y = 0;
        const dist = toPlayer.length();

        z.groanTimer -= dt;
        if (z.groanTimer <= 0) {
          z.groanTimer = 3.5 + Math.random() * 5;
          if (Math.random() < 0.45) soundEngine.playZombieGroan(z.spec.isBoss);
        }

        if (z.typeId === 'spitter' && dist <= z.spec.attackRange && dist > 4.2) {
          z.state = 'attacking';
          z.root.lookAt(this.basePos.x, 0, this.basePos.z);
          z.attackCooldown -= dt;
          if (z.attackCooldown <= 0) {
            z.attackCooldown = z.spec.attackCooldownMs / 1000;
            const mouthPos = z.root.position.clone().add(new THREE.Vector3(0, 1.45, 0));
            this.particles.spawnAcidGlob(mouthPos, this.camera.position, z.spec.damage);
          }
        } else if (dist <= z.spec.attackRange) {
          z.state = 'attacking';
          z.root.lookAt(this.basePos.x, 0, this.basePos.z);
          z.attackCooldown -= dt;
          if (z.attackCooldown <= 0) {
            z.attackCooldown = z.spec.attackCooldownMs / 1000;
            this.applyPlayerDamage(z.spec.damage);
          }
        } else {
          z.state = 'approaching';
          toPlayer.normalize();
          if (z.typeId === 'runner') {
            const perpX = -toPlayer.z;
            const perpZ = toPlayer.x;
            const weave = Math.sin(this.totalSimTime * 4.5 + z.phase) * 0.42;
            toPlayer.x += perpX * weave;
            toPlayer.z += perpZ * weave;
            toPlayer.normalize();
          }
          const steered = steerAroundObstacles(
            z.root.position,
            toPlayer.x,
            toPlayer.z,
            z.radius,
            this.colliders,
            1.8
          );
          z.root.position.x += steered.x * z.speed * dt;
          z.root.position.z += steered.z * z.speed * dt;

          resolveCircleAgainstColliders(z.root.position, z.radius, this.colliders);

          for (let j = 0; j < this.zombies.length; j += 1) {
            if (i === j) continue;
            const other = this.zombies[j];
            if (other.state === 'dead' || other.state === 'dying') continue;
            const sdx = z.root.position.x - other.root.position.x;
            const sdz = z.root.position.z - other.root.position.z;
            const minSep = z.radius + other.radius;
            const dSq = sdx * sdx + sdz * sdz;
            if (dSq > 1e-5 && dSq < minSep * minSep) {
              const d = Math.sqrt(dSq);
              const push = (minSep - d) * 0.5;
              z.root.position.x += (sdx / d) * push;
              z.root.position.z += (sdz / d) * push;
            }
          }
          resolveCircleAgainstColliders(z.root.position, z.radius, this.colliders);

          z.root.lookAt(this.basePos.x, 0, this.basePos.z);
        }
      }

      this.zombieFactory.animateZombie(z, dt, this.totalSimTime);
    }

    this.hudSyncAccum += dt;
    if (this.hudSyncAccum >= 0.12) {
      this.hudSyncAccum = 0;
      this.emitHud(false);
    }
  }

  applyPlayerDamage(amount) {
    if (this.ended || this.paused) return;
    this.health = Math.max(0, this.health - amount);
    this.cameraShake = Math.min(0.11, this.cameraShake + 0.065);
    soundEngine.playPlayerHurt();

    if (this.callbacks.onPlayerHurt) {
      this.callbacks.onPlayerHurt(amount);
    }
    if (this.callbacks.onHaptic) {
      this.callbacks.onHaptic({ type: 'damage', amount });
    }

    this.emitHud(true);
    if (this.health <= 0) {
      this.finishRun(false);
    }
  }

  finishRun(victory) {
    if (this.ended) return;
    this.ended = true;
    this.isFiringHeld = false;
    soundEngine.stopAmbientDrone();

    const accuracy =
      this.shotsFired > 0 ? Math.round((this.shotsHit / this.shotsFired) * 100) : 0;

    if (this.callbacks.onGameOver) {
      this.callbacks.onGameOver({
        victory,
        mode: this.mode,
        levelId: this.levelId,
        chapterId: this.chapterId,
        arenaId: this.arenaId,
        seed: this.seed,
        score: this.score,
        kills: this.kills,
        headshots: this.headshots,
        accuracy,
        survivalWave: this.survivalWave || 0,
        elapsedSeconds: Math.round(this.elapsedRunTime)
      });
    }
  }

  emitHud(force = false) {
    if (!this.callbacks.onHudUpdate) return;
    const boss = this.zombies.find((z) => z.spec.isBoss && z.state !== 'dead');
    const weapon = WEAPONS[this.currentWeaponId];
    const reloadProgress = this.reloading
      ? Math.min(1, this.reloadElapsed / (weapon.reloadTimeMs / 1000))
      : 0;

    this.callbacks.onHudUpdate(
      {
        health: this.health,
        maxHealth: this.maxHealth,
        score: this.score,
        kills: this.kills,
        combo: this.combo,
        weaponId: this.currentWeaponId,
        weaponName: weapon.shortName,
        ammo: this.ammoByWeapon[this.currentWeaponId],
        maxAmmo: weapon.magSize,
        reloading: this.reloading,
        reloadProgress,
        unlockedWeapons: this.unlockedWeapons,
        wave: this.survivalWave || 0,
        levelCode: this.levelMeta?.code || '',
        objective: this.storyMeta?.objective || '',
        encounterIdx: this.nextEncounterIdx + 1,
        encounterTotal: this.rail?.encounters?.length || 0,
        seed: this.seed,
        progressPct: this.mode === 'campaign' ? Math.round(this.railT * 100) : 0,
        elapsedSeconds: Math.floor(this.elapsedRunTime),
        fps: this.currentFps,
        boss: boss
          ? {
              name: boss.spec.label,
              hp: boss.hp,
              maxHp: boss.maxHp
            }
          : null
      },
      force
    );
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this._onResize);
    soundEngine.stopAmbientDrone();

    for (const z of this.zombies) {
      this.scene.remove(z.root);
    }
    this.zombies.length = 0;

    if (this.preloadedNextLevel) {
      this.preloadedNextLevel.world.dispose();
      this.preloadedNextLevel = null;
    }

    if (this.modularWorld) {
      this.modularWorld.dispose();
    }
    if (this.environment) {
      this.environment.dispose();
    }
    this.zombieFactory.dispose();
    this.weaponModel.dispose();
    this.particles.dispose();
    if (this.envRenderTarget) {
      this.envRenderTarget.dispose();
      this.envRenderTarget = null;
    }
    this.renderer.dispose();
  }
}
