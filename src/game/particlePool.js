import * as THREE from 'three';

/**
 * Zero-allocation object pool for bullet tracers, blood splatters, sparks,
 * and enemy acid projectiles so gameplay stays smooth without GC spikes.
 */
export class ParticlePool {
  constructor(scene, maxParticles = 240, maxTracers = 36) {
    this.scene = scene;
    this.particles = [];
    this.tracers = [];
    this.acidProjectiles = [];

    const particleGeo = new THREE.BoxGeometry(0.08, 0.08, 0.08);
    const bloodMat = new THREE.MeshBasicMaterial({ color: 0x9e1118 });
    const sparkMat = new THREE.MeshBasicMaterial({ color: 0xffc157 });
    const acidMat = new THREE.MeshBasicMaterial({ color: 0x6dff47 });

    for (let i = 0; i < maxParticles; i += 1) {
      const mesh = new THREE.Mesh(particleGeo, i % 3 === 0 ? sparkMat : bloodMat);
      mesh.visible = false;
      scene.add(mesh);
      this.particles.push({
        mesh,
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0,
        gravity: 9.8
      });
    }

    const tracerGeo = new THREE.CylinderGeometry(0.015, 0.015, 1.0, 4);
    tracerGeo.rotateX(Math.PI / 2);
    const tracerMat = new THREE.MeshBasicMaterial({
      color: 0xffdf85,
      transparent: true,
      opacity: 0.9
    });

    for (let i = 0; i < maxTracers; i += 1) {
      const mesh = new THREE.Mesh(tracerGeo, tracerMat);
      mesh.visible = false;
      scene.add(mesh);
      this.tracers.push({ mesh, life: 0, maxLife: 0 });
    }

    // Acid projectiles (shootable!)
    const globGeo = new THREE.SphereGeometry(0.2, 8, 8);
    const globMat = new THREE.MeshStandardMaterial({
      color: 0x66ff33,
      emissive: 0x33cc11,
      emissiveIntensity: 1.5,
      roughness: 0.3
    });
    for (let i = 0; i < 12; i += 1) {
      const mesh = new THREE.Mesh(globGeo, globMat);
      mesh.visible = false;
      mesh.userData = { isAcidProjectile: true, index: i };
      scene.add(mesh);
      this.acidProjectiles.push({
        mesh,
        active: false,
        vel: new THREE.Vector3(),
        damage: 14,
        life: 0
      });
    }

    this._sharedGeos = [particleGeo, tracerGeo, globGeo];
    this._sharedMats = [bloodMat, sparkMat, acidMat, tracerMat, globMat];
    this._bloodMat = bloodMat;
    this._sparkMat = sparkMat;
    this._acidMat = acidMat;
  }

  spawnBurst(origin, type = 'blood', count = 10) {
    let spawned = 0;
    for (let i = 0; i < this.particles.length && spawned < count; i += 1) {
      const p = this.particles[i];
      if (p.life > 0) continue;
      p.mesh.material = type === 'spark' ? this._sparkMat : type === 'acid' ? this._acidMat : this._bloodMat;
      p.mesh.position.copy(origin);
      const scale = type === 'spark' ? 0.55 : 0.8 + Math.random() * 0.9;
      p.mesh.scale.setScalar(scale);
      p.vel.set(
        (Math.random() - 0.5) * (type === 'spark' ? 7.5 : 4.2),
        1.5 + Math.random() * (type === 'spark' ? 4.5 : 3.5),
        (Math.random() - 0.5) * (type === 'spark' ? 7.5 : 4.2)
      );
      p.gravity = type === 'spark' ? 12 : 14;
      p.maxLife = type === 'spark' ? 0.25 + Math.random() * 0.15 : 0.4 + Math.random() * 0.25;
      p.life = p.maxLife;
      p.mesh.visible = true;
      spawned += 1;
    }
  }

  spawnTracer(start, end) {
    for (let i = 0; i < this.tracers.length; i += 1) {
      const t = this.tracers[i];
      if (t.life > 0) continue;
      const dist = start.distanceTo(end);
      const segLen = Math.min(dist, 24);
      const mid = new THREE.Vector3().lerpVectors(start, end, 0.5);
      t.mesh.position.copy(mid);
      t.mesh.scale.set(1, 1, Math.max(0.2, segLen));
      t.mesh.lookAt(end);
      t.maxLife = 0.065;
      t.life = t.maxLife;
      t.mesh.visible = true;
      return;
    }
  }

  spawnAcidGlob(origin, targetPos, damage = 14) {
    for (let i = 0; i < this.acidProjectiles.length; i += 1) {
      const g = this.acidProjectiles[i];
      if (g.active) continue;
      g.active = true;
      g.damage = damage;
      g.life = 3.2;
      g.mesh.position.copy(origin);
      const dir = new THREE.Vector3().subVectors(targetPos, origin);
      const dist = dir.length();
      const flightTime = Math.max(0.55, Math.min(1.5, dist / 13));
      g.vel.set(
        dir.x / flightTime,
        dir.y / flightTime + 0.5 * 6.5 * flightTime,
        dir.z / flightTime
      );
      g.mesh.visible = true;
      return g;
    }
    return null;
  }

  destroyAcidGlob(index) {
    const g = this.acidProjectiles[index];
    if (!g || !g.active) return;
    g.active = false;
    g.mesh.visible = false;
    this.spawnBurst(g.mesh.position, 'acid', 10);
  }

  getActiveAcidMeshes() {
    const list = [];
    for (let i = 0; i < this.acidProjectiles.length; i += 1) {
      if (this.acidProjectiles[i].active) {
        list.push(this.acidProjectiles[i].mesh);
      }
    }
    return list;
  }

  update(dt, playerPos, onPlayerHit) {
    for (let i = 0; i < this.particles.length; i += 1) {
      const p = this.particles[i];
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.mesh.visible = false;
        continue;
      }
      p.vel.y -= p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      if (p.mesh.position.y < 0.04) {
        p.mesh.position.y = 0.04;
        p.vel.y *= -0.25;
        p.vel.x *= 0.6;
        p.vel.z *= 0.6;
      }
      const ratio = p.life / p.maxLife;
      p.mesh.scale.setScalar(ratio);
    }

    for (let i = 0; i < this.tracers.length; i += 1) {
      const t = this.tracers[i];
      if (t.life <= 0) continue;
      t.life -= dt;
      if (t.life <= 0) {
        t.mesh.visible = false;
      }
    }

    for (let i = 0; i < this.acidProjectiles.length; i += 1) {
      const g = this.acidProjectiles[i];
      if (!g.active) continue;
      g.life -= dt;
      g.vel.y -= 6.5 * dt;
      g.mesh.position.addScaledVector(g.vel, dt);
      g.mesh.rotation.x += dt * 7;
      g.mesh.rotation.y += dt * 5;

      if (g.mesh.position.distanceTo(playerPos) < 1.15) {
        g.active = false;
        g.mesh.visible = false;
        this.spawnBurst(g.mesh.position, 'acid', 12);
        if (onPlayerHit) onPlayerHit(g.damage);
      } else if (g.life <= 0 || g.mesh.position.y < 0.1) {
        g.active = false;
        g.mesh.visible = false;
        this.spawnBurst(g.mesh.position, 'acid', 6);
      }
    }
  }

  dispose() {
    this._sharedGeos.forEach((g) => g.dispose());
    this._sharedMats.forEach((m) => m.dispose());
  }
}
