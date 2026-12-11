import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';

/**
 * Reusable GLTF/GLB asset loader with Draco compression support,
 * in-memory caching, and SkeletonUtils cloning for animated characters.
 */
class ModelAssetLoader {
  constructor() {
    this.loader = new GLTFLoader();
    const draco = new DRACOLoader();
    draco.setDecoderPath('https://www.gstatic.com/dre/draco/versioned/1.5.7/');
    this.loader.setDRACOLoader(draco);
    this.cache = new Map();
  }

  async loadCached(url) {
    if (this.cache.has(url)) {
      return this.cache.get(url);
    }
    const gltf = await this.loader.loadAsync(url);
    this.cache.set(url, gltf);
    return gltf;
  }

  instantiate(gltf) {
    const root = cloneSkinned(gltf.scene);
    const mixer = gltf.animations?.length ? new THREE.AnimationMixer(root) : null;
    return { root, mixer, animations: gltf.animations || [] };
  }

  dispose() {
    this.cache.clear();
  }
}

export const sharedModelLoader = new ModelAssetLoader();
