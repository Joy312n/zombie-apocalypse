import * as THREE from 'three';

function makeCanvas(size = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  return { canvas, ctx: canvas.getContext('2d') };
}

function addNoise(ctx, size, intensity = 16) {
  const img = ctx.getImageData(0, 0, size, size);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (Math.random() - 0.5) * intensity;
    d[i] = Math.max(0, Math.min(255, d[i] + n));
    d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
    d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
  }
  ctx.putImageData(img, 0, 0);
}

function finalizeTexture(canvas, { repeatX = 1, repeatY = 1, srgb = true } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  if (srgb) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

export class TextureLibrary {
  constructor() {
    this.cache = new Map();
  }

  get(key, options = {}) {
    const cacheKey = `${key}:${options.repeatX || 1}:${options.repeatY || 1}`;
    if (this.cache.has(cacheKey)) {
      return this.cache.get(cacheKey);
    }
    const tex = this.generate(key, options);
    this.cache.set(cacheKey, tex);
    return tex;
  }

  getBump(key, options = {}) {
    const cacheKey = `bump:${key}:${options.repeatX || 1}:${options.repeatY || 1}`;
    if (this.cache.has(cacheKey)) {
      return this.cache.get(cacheKey);
    }
    const baseTex = this.get(key, options);
    // Reuse the grayscale-compatible CanvasTexture as a lightweight bumpMap (linear space)
    const bump = baseTex.clone();
    bump.colorSpace = THREE.NoColorSpace;
    bump.needsUpdate = true;
    this.cache.set(cacheKey, bump);
    return bump;
  }

  generate(key, options) {
    switch (key) {
      case 'asphalt': {
        const size = 512;
        const { canvas, ctx } = makeCanvas(size);
        ctx.fillStyle = '#2d323a';
        ctx.fillRect(0, 0, size, size);
        addNoise(ctx, size, 24);

        // Crisp road edge markings
        ctx.fillStyle = 'rgba(218, 224, 232, 0.72)';
        ctx.fillRect(14, 0, 10, size);
        ctx.fillRect(size - 24, 0, 10, size);

        // Double yellow center stripe
        ctx.fillStyle = 'rgba(232, 182, 58, 0.85)';
        ctx.fillRect(size * 0.478, 0, 8, size);
        ctx.fillRect(size * 0.512, 0, 8, size);

        // Surface cracks & aggregate detail
        ctx.strokeStyle = 'rgba(14, 16, 20, 0.75)';
        for (let c = 0; c < 10; c += 1) {
          ctx.lineWidth = 1.4 + Math.random() * 1.6;
          ctx.beginPath();
          let x = Math.random() * size;
          let y = Math.random() * size;
          ctx.moveTo(x, y);
          for (let s = 0; s < 5; s += 1) {
            x += (Math.random() - 0.5) * 68;
            y += (Math.random() - 0.5) * 68;
            ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
        return finalizeTexture(canvas, options);
      }

      case 'concrete': {
        const size = 256;
        const { canvas, ctx } = makeCanvas(size);
        ctx.fillStyle = '#7e848c';
        ctx.fillRect(0, 0, size, size);
        addNoise(ctx, size, 18);
        ctx.strokeStyle = 'rgba(38, 42, 48, 0.6)';
        ctx.lineWidth = 3;
        ctx.strokeRect(2, 2, size - 4, size / 2 - 3);
        ctx.strokeRect(2, size / 2 + 2, size - 4, size / 2 - 4);
        // Subtle light highlight edges so concrete slabs read clearly
        ctx.strokeStyle = 'rgba(215, 224, 234, 0.25)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(4, 4);
        ctx.lineTo(size - 4, 4);
        ctx.moveTo(4, size / 2 + 4);
        ctx.lineTo(size - 4, size / 2 + 4);
        ctx.stroke();
        return finalizeTexture(canvas, options);
      }

      case 'brick': {
        const size = 256;
        const { canvas, ctx } = makeCanvas(size);
        // Light mortar background
        ctx.fillStyle = '#8b8378';
        ctx.fillRect(0, 0, size, size);
        const rows = 8;
        const cols = 4;
        const bh = size / rows;
        const bw = size / cols;
        for (let r = 0; r < rows; r += 1) {
          const offset = (r % 2) * (bw * 0.5);
          for (let c = -1; c <= cols; c += 1) {
            const shade = 104 + Math.floor(Math.random() * 38);
            ctx.fillStyle = `rgb(${shade + 28}, ${Math.round(shade * 0.65)}, ${Math.round(shade * 0.52)})`;
            ctx.fillRect(c * bw + offset + 2, r * bh + 2, bw - 4, bh - 4);
          }
        }
        addNoise(ctx, size, 14);
        return finalizeTexture(canvas, options);
      }

      case 'facade': {
        const size = 512;
        const { canvas, ctx } = makeCanvas(size);
        ctx.fillStyle = '#5c626d';
        ctx.fillRect(0, 0, size, size);
        addNoise(ctx, size, 16);

        // Horizontal floor ledge trim
        ctx.fillStyle = '#78808c';
        for (let row = 0; row < 4; row += 1) {
          ctx.fillRect(0, row * (size / 4), size, 12);
        }

        const cols = 4;
        const rows = 4;
        const padX = 22;
        const padY = 26;
        const cellW = size / cols;
        const cellH = size / rows;
        for (let r = 0; r < rows; r += 1) {
          for (let c = 0; c < cols; c += 1) {
            const wx = c * cellW + padX;
            const wy = r * cellH + padY;
            const ww = cellW - padX * 2;
            const wh = cellH - padY * 1.6;
            const lit = Math.random() < 0.22;
            ctx.fillStyle = lit ? '#8e6d3b' : '#1b2430';
            ctx.fillRect(wx, wy, ww, wh);
            // Glass reflection diagonal
            ctx.fillStyle = 'rgba(175, 210, 240, 0.16)';
            ctx.beginPath();
            ctx.moveTo(wx, wy);
            ctx.lineTo(wx + ww * 0.65, wy);
            ctx.lineTo(wx, wy + wh * 0.65);
            ctx.closePath();
            ctx.fill();

            ctx.strokeStyle = '#2d333d';
            ctx.lineWidth = 4;
            ctx.strokeRect(wx, wy, ww, wh);
            if (Math.random() < 0.35) {
              ctx.fillStyle = '#8b6540';
              ctx.fillRect(wx - 4, wy + wh * 0.42, ww + 8, 10);
            }
          }
        }
        return finalizeTexture(canvas, options);
      }

      case 'suburbSiding': {
        const size = 256;
        const { canvas, ctx } = makeCanvas(size);
        ctx.fillStyle = '#859096';
        ctx.fillRect(0, 0, size, size);
        for (let y = 0; y < size; y += 16) {
          ctx.fillStyle = 'rgba(255,255,255,0.12)';
          ctx.fillRect(0, y, size, 3);
          ctx.fillStyle = 'rgba(20,25,30,0.22)';
          ctx.fillRect(0, y + 13, size, 3);
        }
        addNoise(ctx, size, 12);
        return finalizeTexture(canvas, options);
      }

      case 'rustMetal': {
        const size = 256;
        const { canvas, ctx } = makeCanvas(size);
        ctx.fillStyle = '#686e75';
        ctx.fillRect(0, 0, size, size);
        // Corrugated ribs
        for (let x = 0; x < size; x += 24) {
          ctx.fillStyle = 'rgba(255,255,255,0.09)';
          ctx.fillRect(x, 0, 6, size);
          ctx.fillStyle = 'rgba(0,0,0,0.18)';
          ctx.fillRect(x + 12, 0, 6, size);
        }
        for (let i = 0; i < 20; i += 1) {
          ctx.fillStyle = i % 2 === 0 ? 'rgba(176, 84, 38, 0.44)' : 'rgba(92, 98, 106, 0.35)';
          ctx.beginPath();
          ctx.arc(Math.random() * size, Math.random() * size, 12 + Math.random() * 30, 0, Math.PI * 2);
          ctx.fill();
        }
        addNoise(ctx, size, 16);
        return finalizeTexture(canvas, options);
      }

      case 'grass': {
        const size = 256;
        const { canvas, ctx } = makeCanvas(size);
        ctx.fillStyle = '#36492a';
        ctx.fillRect(0, 0, size, size);
        for (let i = 0; i < 520; i += 1) {
          ctx.fillStyle = Math.random() < 0.5 ? '#4c6637' : '#655c37';
          ctx.fillRect(Math.random() * size, Math.random() * size, 2, 6 + Math.random() * 6);
        }
        addNoise(ctx, size, 16);
        return finalizeTexture(canvas, options);
      }

      case 'camo': {
        const size = 256;
        const { canvas, ctx } = makeCanvas(size);
        ctx.fillStyle = '#556345';
        ctx.fillRect(0, 0, size, size);
        const colors = ['#3c4630', '#737a57', '#2f3529', '#827355'];
        for (let i = 0; i < 28; i += 1) {
          ctx.fillStyle = colors[i % colors.length];
          ctx.beginPath();
          ctx.ellipse(
            Math.random() * size,
            Math.random() * size,
            18 + Math.random() * 28,
            10 + Math.random() * 20,
            Math.random() * Math.PI,
            0,
            Math.PI * 2
          );
          ctx.fill();
        }
        addNoise(ctx, size, 12);
        return finalizeTexture(canvas, options);
      }

      case 'hospitalTile': {
        const size = 256;
        const { canvas, ctx } = makeCanvas(size);
        ctx.fillStyle = '#9aa6aa';
        ctx.fillRect(0, 0, size, size);
        const step = 32;
        ctx.strokeStyle = 'rgba(42, 50, 56, 0.55)';
        ctx.lineWidth = 2;
        for (let i = 0; i <= size; i += step) {
          ctx.beginPath();
          ctx.moveTo(i, 0);
          ctx.lineTo(i, size);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(0, i);
          ctx.lineTo(size, i);
          ctx.stroke();
        }
        const g = ctx.createRadialGradient(110, 140, 4, 110, 140, 48);
        g.addColorStop(0, 'rgba(135, 22, 22, 0.55)');
        g.addColorStop(1, 'rgba(135, 22, 22, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(50, 80, 130, 130);
        addNoise(ctx, size, 12);
        return finalizeTexture(canvas, options);
      }

      case 'zombieSkin': {
        const size = 128;
        const { canvas, ctx } = makeCanvas(size);
        // Pale necrotic greenish-grey flesh with clear blood vessels & bruise contrast
        ctx.fillStyle = '#9ab39a';
        ctx.fillRect(0, 0, size, size);
        ctx.strokeStyle = 'rgba(54, 78, 72, 0.55)';
        ctx.lineWidth = 1.5;
        for (let v = 0; v < 10; v += 1) {
          ctx.beginPath();
          let x = Math.random() * size;
          let y = Math.random() * size;
          ctx.moveTo(x, y);
          for (let s = 0; s < 4; s += 1) {
            x += (Math.random() - 0.5) * 32;
            y += (Math.random() - 0.5) * 32;
            ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
        for (let i = 0; i < 14; i += 1) {
          ctx.fillStyle = i % 2 === 0 ? 'rgba(138, 28, 32, 0.45)' : 'rgba(72, 92, 74, 0.35)';
          ctx.beginPath();
          ctx.arc(Math.random() * size, Math.random() * size, 5 + Math.random() * 11, 0, Math.PI * 2);
          ctx.fill();
        }
        addNoise(ctx, size, 16);
        return finalizeTexture(canvas, options);
      }

      case 'zombieClothes': {
        const size = 128;
        const { canvas, ctx } = makeCanvas(size);
        ctx.fillStyle = '#b4b8bd';
        ctx.fillRect(0, 0, size, size);
        // Fabric weave + torn grime & blood streaks
        for (let y = 0; y < size; y += 6) {
          ctx.fillStyle = y % 12 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.1)';
          ctx.fillRect(0, y, size, 2);
        }
        for (let i = 0; i < 8; i += 1) {
          ctx.fillStyle = 'rgba(128, 18, 22, 0.48)';
          ctx.beginPath();
          ctx.ellipse(
            Math.random() * size,
            Math.random() * size,
            8 + Math.random() * 14,
            4 + Math.random() * 8,
            Math.random() * Math.PI,
            0,
            Math.PI * 2
          );
          ctx.fill();
        }
        addNoise(ctx, size, 14);
        return finalizeTexture(canvas, options);
      }

      case 'glow': {
        const size = 128;
        const { canvas, ctx } = makeCanvas(size);
        const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
        g.addColorStop(0, 'rgba(255, 255, 255, 1)');
        g.addColorStop(0.28, 'rgba(255, 220, 150, 0.85)');
        g.addColorStop(0.65, 'rgba(255, 120, 40, 0.25)');
        g.addColorStop(1, 'rgba(255, 80, 20, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, size, size);
        return finalizeTexture(canvas, { srgb: true });
      }

      default: {
        const { canvas, ctx } = makeCanvas(64);
        ctx.fillStyle = '#666';
        ctx.fillRect(0, 0, 64, 64);
        return finalizeTexture(canvas, options);
      }
    }
  }

  dispose() {
    for (const tex of this.cache.values()) {
      tex.dispose();
    }
    this.cache.clear();
  }

  /**
   * Pre-generates core textures in small idle slices so entering a new
   * environment never stalls the main thread.
   */
  preloadAllAsync() {
    if (this._preloading || typeof window === 'undefined') return;
    this._preloading = true;

    const queue = [
      ['asphalt', { repeatX: 2, repeatY: 26 }],
      ['concrete', { repeatX: 2, repeatY: 2 }],
      ['brick', { repeatX: 2, repeatY: 2 }],
      ['facade', { repeatX: 2, repeatY: 3 }],
      ['suburbSiding', { repeatX: 2, repeatY: 2 }],
      ['rustMetal', { repeatX: 1, repeatY: 1 }],
      ['grass', { repeatX: 18, repeatY: 34 }],
      ['camo', { repeatX: 2, repeatY: 2 }],
      ['hospitalTile', { repeatX: 6, repeatY: 28 }],
      ['zombieSkin', {}],
      ['zombieClothes', {}],
      ['glow', {}]
    ];

    const step = () => {
      const next = queue.shift();
      if (!next) return;
      this.get(next[0], next[1]);
      if (typeof window.requestIdleCallback === 'function') {
        window.requestIdleCallback(step, { timeout: 120 });
      } else {
        setTimeout(step, 16);
      }
    };

    if (typeof window.requestIdleCallback === 'function') {
      window.requestIdleCallback(step, { timeout: 200 });
    } else {
      setTimeout(step, 40);
    }
  }
}

export const sharedTextureLib = new TextureLibrary();

