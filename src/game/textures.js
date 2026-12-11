import * as THREE from 'three';

function makeCanvas(size = 256) {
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
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a tileable tangent-space normal map canvas from a grayscale height canvas
 * using a wrapping 3x3 Sobel filter.
 */
function heightToNormalCanvas(heightCanvas, strength = 2.4) {
  const size = heightCanvas.width;
  const hCtx = heightCanvas.getContext('2d');
  const hData = hCtx.getImageData(0, 0, size, size).data;

  const { canvas: nCanvas, ctx: nCtx } = makeCanvas(size);
  const nImg = nCtx.createImageData(size, size);
  const out = nImg.data;

  const sample = (x, y) => {
    const wx = ((x % size) + size) % size;
    const wy = ((y % size) + size) % size;
    return hData[(wy * size + wx) * 4] / 255;
  };

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      let nx = -dx;
      let ny = -dy;
      let nz = 1.0;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len;
      ny /= len;
      nz /= len;

      const idx = (y * size + x) * 4;
      out[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      out[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      out[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      out[idx + 3] = 255;
    }
  }
  nCtx.putImageData(nImg, 0, 0);
  return nCanvas;
}

export class TextureLibrary {
  constructor() {
    this.cache = new Map();
    this.pbrCache = new Map();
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

  /**
   * Returns a cached PBR texture bundle { map, normalMap, roughnessMap }
   * with proper colorSpace tagging (sRGB albedo, linear data maps).
   */
  getPBRSet(key, options = {}) {
    const cacheKey = `pbr:${key}:${options.repeatX || 1}:${options.repeatY || 1}`;
    if (this.pbrCache.has(cacheKey)) {
      return this.pbrCache.get(cacheKey);
    }
    const set = this.generatePBRSet(key, options);
    this.pbrCache.set(cacheKey, set);
    return set;
  }

  generatePBRSet(key, options = {}) {
    switch (key) {
      case 'asphalt': {
        const size = 512;
        const { canvas: albedo, ctx } = makeCanvas(size);
        const { canvas: height, ctx: hCtx } = makeCanvas(size);
        const { canvas: rough, ctx: rCtx } = makeCanvas(size);

        ctx.fillStyle = '#2e333b';
        ctx.fillRect(0, 0, size, size);
        hCtx.fillStyle = '#8a8a8a';
        hCtx.fillRect(0, 0, size, size);
        rCtx.fillStyle = '#d6d6d6';
        rCtx.fillRect(0, 0, size, size);

        // Aggregate tarmac pebble texture
        for (let i = 0; i < 3600; i += 1) {
          const x = Math.random() * size;
          const y = Math.random() * size;
          const w = 1 + Math.random() * 2;
          const bright = Math.random() < 0.5;
          ctx.fillStyle = bright ? 'rgba(130,140,152,0.16)' : 'rgba(15,18,22,0.22)';
          ctx.fillRect(x, y, w, w);
          hCtx.fillStyle = bright ? 'rgba(220,220,220,0.28)' : 'rgba(60,60,60,0.28)';
          hCtx.fillRect(x, y, w, w);
        }

        // Subtle damp puddles (lower roughness so IBL catches wet sheen)
        for (let p = 0; p < 3; p += 1) {
          const px = 80 + Math.random() * (size - 160);
          const py = 80 + Math.random() * (size - 160);
          const pr = 42 + Math.random() * 44;
          const rg = rCtx.createRadialGradient(px, py, 6, px, py, pr);
          rg.addColorStop(0, 'rgba(42,42,42,0.85)');
          rg.addColorStop(1, 'rgba(42,42,42,0)');
          rCtx.fillStyle = rg;
          rCtx.fillRect(px - pr, py - pr, pr * 2, pr * 2);

          const ag = ctx.createRadialGradient(px, py, 6, px, py, pr);
          ag.addColorStop(0, 'rgba(18,22,28,0.45)');
          ag.addColorStop(1, 'rgba(18,22,28,0)');
          ctx.fillStyle = ag;
          ctx.fillRect(px - pr, py - pr, pr * 2, pr * 2);
        }

        // Crisp road lane markings
        ctx.fillStyle = 'rgba(218, 224, 232, 0.72)';
        ctx.fillRect(14, 0, 10, size);
        ctx.fillRect(size - 24, 0, 10, size);

        ctx.fillStyle = 'rgba(232, 182, 58, 0.85)';
        ctx.fillRect(size * 0.478, 0, 8, size);
        ctx.fillRect(size * 0.512, 0, 8, size);

        // Weathered cracks etched into both albedo & heightmap
        ctx.strokeStyle = 'rgba(12, 14, 18, 0.78)';
        hCtx.strokeStyle = 'rgba(20, 20, 20, 0.9)';
        for (let c = 0; c < 9; c += 1) {
          const lw = 1.4 + Math.random() * 1.5;
          ctx.lineWidth = lw;
          hCtx.lineWidth = lw + 0.6;
          ctx.beginPath();
          hCtx.beginPath();
          let x = Math.random() * size;
          let y = Math.random() * size;
          ctx.moveTo(x, y);
          hCtx.moveTo(x, y);
          for (let s = 0; s < 5; s += 1) {
            x += (Math.random() - 0.5) * 68;
            y += (Math.random() - 0.5) * 68;
            ctx.lineTo(x, y);
            hCtx.lineTo(x, y);
          }
          ctx.stroke();
          hCtx.stroke();
        }

        const normalCanvas = heightToNormalCanvas(height, 2.6);
        return {
          map: finalizeTexture(albedo, { ...options, srgb: true }),
          normalMap: finalizeTexture(normalCanvas, { ...options, srgb: false }),
          roughnessMap: finalizeTexture(rough, { ...options, srgb: false })
        };
      }

      case 'concrete': {
        const size = 256;
        const { canvas: albedo, ctx } = makeCanvas(size);
        const { canvas: height, ctx: hCtx } = makeCanvas(size);
        const { canvas: rough, ctx: rCtx } = makeCanvas(size);

        ctx.fillStyle = '#838992';
        ctx.fillRect(0, 0, size, size);
        hCtx.fillStyle = '#9a9a9a';
        hCtx.fillRect(0, 0, size, size);
        rCtx.fillStyle = '#dcdcdc';
        rCtx.fillRect(0, 0, size, size);
        addNoise(ctx, size, 16);
        addNoise(hCtx, size, 22);

        // Recessed expansion joints + beveled top highlights
        ctx.strokeStyle = 'rgba(34, 38, 44, 0.65)';
        hCtx.strokeStyle = '#222222';
        ctx.lineWidth = 3;
        hCtx.lineWidth = 4;
        ctx.strokeRect(2, 2, size - 4, size / 2 - 3);
        ctx.strokeRect(2, size / 2 + 2, size - 4, size / 2 - 4);
        hCtx.strokeRect(2, 2, size - 4, size / 2 - 3);
        hCtx.strokeRect(2, size / 2 + 2, size - 4, size / 2 - 4);

        // Weathering streaks
        for (let i = 0; i < 6; i += 1) {
          const sx = Math.random() * size;
          const g = ctx.createLinearGradient(sx, 0, sx, size * 0.75);
          g.addColorStop(0, 'rgba(32, 36, 40, 0.34)');
          g.addColorStop(1, 'rgba(32, 36, 40, 0)');
          ctx.fillStyle = g;
          ctx.fillRect(sx, 0, 8 + Math.random() * 10, size * 0.75);
        }

        return {
          map: finalizeTexture(albedo, { ...options, srgb: true }),
          normalMap: finalizeTexture(heightToNormalCanvas(height, 2.5), { ...options, srgb: false }),
          roughnessMap: finalizeTexture(rough, { ...options, srgb: false })
        };
      }

      case 'brick': {
        const size = 256;
        const { canvas: albedo, ctx } = makeCanvas(size);
        const { canvas: height, ctx: hCtx } = makeCanvas(size);
        const { canvas: rough, ctx: rCtx } = makeCanvas(size);

        ctx.fillStyle = '#8b8378';
        ctx.fillRect(0, 0, size, size);
        hCtx.fillStyle = '#383838';
        hCtx.fillRect(0, 0, size, size);
        rCtx.fillStyle = '#e5e5e5';
        rCtx.fillRect(0, 0, size, size);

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
            hCtx.fillStyle = `rgb(${180 + Math.floor(Math.random() * 45)},180,180)`;
            hCtx.fillRect(c * bw + offset + 2, r * bh + 2, bw - 4, bh - 4);
          }
        }
        addNoise(ctx, size, 14);
        addNoise(hCtx, size, 12);

        return {
          map: finalizeTexture(albedo, { ...options, srgb: true }),
          normalMap: finalizeTexture(heightToNormalCanvas(height, 3.1), { ...options, srgb: false }),
          roughnessMap: finalizeTexture(rough, { ...options, srgb: false })
        };
      }

      case 'facade': {
        const size = 512;
        const { canvas: albedo, ctx } = makeCanvas(size);
        const { canvas: height, ctx: hCtx } = makeCanvas(size);
        const { canvas: rough, ctx: rCtx } = makeCanvas(size);

        ctx.fillStyle = '#5c626d';
        ctx.fillRect(0, 0, size, size);
        hCtx.fillStyle = '#a0a0a0';
        hCtx.fillRect(0, 0, size, size);
        rCtx.fillStyle = '#cccccc';
        rCtx.fillRect(0, 0, size, size);
        addNoise(ctx, size, 14);

        ctx.fillStyle = '#7e8692';
        hCtx.fillStyle = '#dcdcdc';
        for (let row = 0; row < 4; row += 1) {
          ctx.fillRect(0, row * (size / 4), size, 12);
          hCtx.fillRect(0, row * (size / 4), size, 12);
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
            // Glass windows are recessed & glossy in roughnessMap
            hCtx.fillStyle = '#404040';
            hCtx.fillRect(wx, wy, ww, wh);
            rCtx.fillStyle = '#383838';
            rCtx.fillRect(wx, wy, ww, wh);

            ctx.fillStyle = 'rgba(175, 210, 240, 0.18)';
            ctx.beginPath();
            ctx.moveTo(wx, wy);
            ctx.lineTo(wx + ww * 0.65, wy);
            ctx.lineTo(wx, wy + wh * 0.65);
            ctx.closePath();
            ctx.fill();

            ctx.strokeStyle = '#2d333d';
            ctx.lineWidth = 4;
            ctx.strokeRect(wx, wy, ww, wh);
            hCtx.strokeStyle = '#e5e5e5';
            hCtx.lineWidth = 5;
            hCtx.strokeRect(wx, wy, ww, wh);

            if (Math.random() < 0.35) {
              ctx.fillStyle = '#8b6540';
              ctx.fillRect(wx - 4, wy + wh * 0.42, ww + 8, 10);
              hCtx.fillStyle = '#f0f0f0';
              hCtx.fillRect(wx - 4, wy + wh * 0.42, ww + 8, 10);
              rCtx.fillStyle = '#d8d8d8';
              rCtx.fillRect(wx - 4, wy + wh * 0.42, ww + 8, 10);
            }
          }
        }

        return {
          map: finalizeTexture(albedo, { ...options, srgb: true }),
          normalMap: finalizeTexture(heightToNormalCanvas(height, 2.8), { ...options, srgb: false }),
          roughnessMap: finalizeTexture(rough, { ...options, srgb: false })
        };
      }

      case 'suburbSiding': {
        const size = 256;
        const { canvas: albedo, ctx } = makeCanvas(size);
        const { canvas: height, ctx: hCtx } = makeCanvas(size);
        const { canvas: rough, ctx: rCtx } = makeCanvas(size);

        ctx.fillStyle = '#859096';
        ctx.fillRect(0, 0, size, size);
        rCtx.fillStyle = '#c8c8c8';
        rCtx.fillRect(0, 0, size, size);

        for (let y = 0; y < size; y += 16) {
          ctx.fillStyle = 'rgba(255,255,255,0.12)';
          ctx.fillRect(0, y, size, 3);
          ctx.fillStyle = 'rgba(20,25,30,0.22)';
          ctx.fillRect(0, y + 13, size, 3);

          const grad = hCtx.createLinearGradient(0, y, 0, y + 16);
          grad.addColorStop(0, '#444');
          grad.addColorStop(1, '#dcdcdc');
          hCtx.fillStyle = grad;
          hCtx.fillRect(0, y, size, 16);
        }
        addNoise(ctx, size, 12);

        return {
          map: finalizeTexture(albedo, { ...options, srgb: true }),
          normalMap: finalizeTexture(heightToNormalCanvas(height, 2.6), { ...options, srgb: false }),
          roughnessMap: finalizeTexture(rough, { ...options, srgb: false })
        };
      }

      case 'rustMetal': {
        const size = 256;
        const { canvas: albedo, ctx } = makeCanvas(size);
        const { canvas: height, ctx: hCtx } = makeCanvas(size);
        const { canvas: rough, ctx: rCtx } = makeCanvas(size);

        ctx.fillStyle = '#686e75';
        ctx.fillRect(0, 0, size, size);
        hCtx.fillStyle = '#909090';
        hCtx.fillRect(0, 0, size, size);
        rCtx.fillStyle = '#707070';
        rCtx.fillRect(0, 0, size, size);

        for (let x = 0; x < size; x += 24) {
          ctx.fillStyle = 'rgba(255,255,255,0.09)';
          ctx.fillRect(x, 0, 6, size);
          ctx.fillStyle = 'rgba(0,0,0,0.18)';
          ctx.fillRect(x + 12, 0, 6, size);

          hCtx.fillStyle = '#d0d0d0';
          hCtx.fillRect(x, 0, 10, size);
          hCtx.fillStyle = '#555555';
          hCtx.fillRect(x + 12, 0, 10, size);
        }
        for (let i = 0; i < 20; i += 1) {
          const rx = Math.random() * size;
          const ry = Math.random() * size;
          const rr = 12 + Math.random() * 28;
          ctx.fillStyle = i % 2 === 0 ? 'rgba(176, 84, 38, 0.44)' : 'rgba(92, 98, 106, 0.35)';
          ctx.beginPath();
          ctx.arc(rx, ry, rr, 0, Math.PI * 2);
          ctx.fill();
          // Rust patches are much rougher than bare steel
          rCtx.fillStyle = i % 2 === 0 ? 'rgba(235, 235, 235, 0.85)' : 'rgba(130, 130, 130, 0.5)';
          rCtx.beginPath();
          rCtx.arc(rx, ry, rr, 0, Math.PI * 2);
          rCtx.fill();
        }
        addNoise(ctx, size, 16);

        return {
          map: finalizeTexture(albedo, { ...options, srgb: true }),
          normalMap: finalizeTexture(heightToNormalCanvas(height, 2.4), { ...options, srgb: false }),
          roughnessMap: finalizeTexture(rough, { ...options, srgb: false })
        };
      }

      case 'hospitalTile': {
        const size = 256;
        const { canvas: albedo, ctx } = makeCanvas(size);
        const { canvas: height, ctx: hCtx } = makeCanvas(size);
        const { canvas: rough, ctx: rCtx } = makeCanvas(size);

        ctx.fillStyle = '#9aa6aa';
        ctx.fillRect(0, 0, size, size);
        hCtx.fillStyle = '#d8d8d8';
        hCtx.fillRect(0, 0, size, size);
        // Glossy ceramic tiles
        rCtx.fillStyle = '#686868';
        rCtx.fillRect(0, 0, size, size);

        const step = 32;
        ctx.strokeStyle = 'rgba(42, 50, 56, 0.58)';
        hCtx.strokeStyle = '#303030';
        rCtx.strokeStyle = '#e0e0e0';
        ctx.lineWidth = 2;
        hCtx.lineWidth = 3;
        rCtx.lineWidth = 3;
        for (let i = 0; i <= size; i += step) {
          [ctx, hCtx, rCtx].forEach((c) => {
            c.beginPath();
            c.moveTo(i, 0);
            c.lineTo(i, size);
            c.stroke();
            c.beginPath();
            c.moveTo(0, i);
            c.lineTo(size, i);
            c.stroke();
          });
        }
        const g = ctx.createRadialGradient(110, 140, 4, 110, 140, 48);
        g.addColorStop(0, 'rgba(135, 22, 22, 0.55)');
        g.addColorStop(1, 'rgba(135, 22, 22, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(50, 80, 130, 130);
        addNoise(ctx, size, 10);

        return {
          map: finalizeTexture(albedo, { ...options, srgb: true }),
          normalMap: finalizeTexture(heightToNormalCanvas(height, 2.4), { ...options, srgb: false }),
          roughnessMap: finalizeTexture(rough, { ...options, srgb: false })
        };
      }

      case 'grass':
      case 'camo':
      case 'zombieSkin':
      case 'zombieClothes':
      default: {
        const albedoTex = this.get(key, options);
        const { canvas: height, ctx: hCtx } = makeCanvas(128);
        hCtx.fillStyle = '#808080';
        hCtx.fillRect(0, 0, 128, 128);
        addNoise(hCtx, 128, key === 'grass' ? 60 : 34);
        return {
          map: albedoTex,
          normalMap: finalizeTexture(heightToNormalCanvas(height, 1.8), { ...options, srgb: false }),
          roughnessMap: null
        };
      }
    }
  }

  generate(key, options) {
    if (
      ['asphalt', 'concrete', 'brick', 'facade', 'suburbSiding', 'rustMetal', 'hospitalTile'].includes(
        key
      )
    ) {
      return this.getPBRSet(key, options).map;
    }

    switch (key) {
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

      case 'zombieSkin': {
        const size = 128;
        const { canvas, ctx } = makeCanvas(size);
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
    for (const set of this.pbrCache.values()) {
      set.map?.dispose();
      set.normalMap?.dispose();
      set.roughnessMap?.dispose();
    }
    this.cache.clear();
    this.pbrCache.clear();
  }

  preloadAllAsync() {
    if (this._preloading || typeof window === 'undefined') return;
    this._preloading = true;

    const queue = [
      ['asphalt', { repeatX: 1, repeatY: 4 }],
      ['concrete', { repeatX: 2, repeatY: 2 }],
      ['brick', { repeatX: 2, repeatY: 2 }],
      ['facade', { repeatX: 2, repeatY: 2 }],
      ['suburbSiding', { repeatX: 2, repeatY: 2 }],
      ['rustMetal', { repeatX: 1, repeatY: 1 }],
      ['hospitalTile', { repeatX: 4, repeatY: 6 }],
      ['grass', { repeatX: 4, repeatY: 4 }],
      ['camo', { repeatX: 2, repeatY: 2 }],
      ['zombieSkin', {}],
      ['zombieClothes', {}],
      ['glow', {}]
    ];

    const step = () => {
      const next = queue.shift();
      if (!next) return;
      this.getPBRSet(next[0], next[1]);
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
