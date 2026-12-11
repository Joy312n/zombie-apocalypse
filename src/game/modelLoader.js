import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';

/**
 * Lightweight GLB/glTF asset loader with Draco support and SkeletonUtils cloning.
 * Allows dropping custom .glb zombie or weapon models into /public/models/
 * without rewriting engine code, while keeping procedural rigs as zero-latency fallback.
 */
class GlbModelRegistry {
  constructor() {
    this.loader = new GLTFLoader();
    const draco = new DRACOLoader();
    draco.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
    this.loader.setDRACOLoader(draco);
    this.cache = new Map();
  }

  async loadOptional(url) {
    if (this.cache.has(url)) {
      return this.cache.get(url);
    }
    try {
      const gltf = await this.loader.loadAsync(url);
      this.cache.set(url, gltf);
      return gltf;
    } catch {
      this.cache.set(url, null);
      return null;
    }
  }

  instantiate(gltf) {
    if (!gltf) return null;
    const root = cloneSkinned(gltf.scene);
    const mixer = gltf.animations?.length ? new THREE.AnimationMixer(root) : null;
    return { root, mixer, clips: gltf.animations || [] };
  }
}

export const glbRegistry = new GlbModelRegistry();
