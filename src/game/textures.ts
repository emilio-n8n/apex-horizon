import * as THREE from "three";

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

type Ctx = CanvasRenderingContext2D;

// ---- helpers ----
function noiseField(c: Ctx, w: number, h: number, count: number, size: number, alpha: number, dark: boolean) {
  for (let i = 0; i < count; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const s = Math.random() * size + 0.6;
    const a = Math.random() * alpha;
    c.fillStyle = dark ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a})`;
    c.beginPath();
    c.arc(x, y, s, 0, Math.PI * 2);
    c.fill();
  }
}

// Build a height field (Float32) from a draw callback returning 0..1 height per pixel.
function heightField(w: number, h: number, draw: (c: Ctx) => void): Float32Array {
  const c = canvas(w, h);
  const x = c.getContext("2d")!;
  x.fillStyle = "#808080";
  x.fillRect(0, 0, w, h);
  draw(x);
  const data = x.getImageData(0, 0, w, h).data;
  const f = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) f[i] = data[i * 4] / 255;
  return f;
}

// Sobel normal map from a height field. strength scales bumpiness.
function normalMapFromHeight(field: Float32Array, w: number, h: number, strength: number): THREE.CanvasTexture {
  const c = canvas(w, h);
  const x = c.getContext("2d")!;
  const img = x.createImageData(w, h);
  const d = img.data;
  const at = (px: number, py: number) => field[((py + h) % h) * w + ((px + w) % w)];
  for (let y = 0; y < h; y++) {
    for (let px = 0; px < w; px++) {
      const dx = (at(px + 1, y) - at(px - 1, y)) * 0.5 * strength;
      const dy = (at(px, y + 1) - at(px, y - 1)) * 0.5 * strength;
      const len = Math.hypot(dx, dy, 1);
      const nx = -dx / len, ny = -dy / len, nz = 1 / len;
      const i = (y * w + px) * 4;
      d[i] = (nx * 0.5 + 0.5) * 255;
      d[i + 1] = (ny * 0.5 + 0.5) * 255;
      d[i + 2] = (nz * 0.5 + 0.5) * 255;
      d[i + 3] = 255;
    }
  }
  x.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.NoColorSpace;
  return t;
}

function setRepeat(t: THREE.Texture, rx: number, ry: number, aniso = 8) {
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.anisotropy = aniso;
  return t;
}

// =========================================================================
// ASPHALT — detailed aggregate, subtle cracks, worn patches
// =========================================================================
export function makeAsphaltTextures() {
  const S = 512;
  // height = aggregate bumpiness
  const field = heightField(S, S, (c) => {
    c.fillStyle = "#7a7a7a";
    c.fillRect(0, 0, S, S);
    // fine aggregate grain
    for (let i = 0; i < 9000; i++) {
      const v = Math.random();
      const g = 90 + Math.floor(v * 90);
      c.fillStyle = `rgb(${g},${g},${g})`;
      const s = Math.random() * 2.4 + 0.4;
      c.beginPath();
      c.arc(Math.random() * S, Math.random() * S, s, 0, Math.PI * 2);
      c.fill();
    }
    // larger stones (darker pits / lighter tops)
    for (let i = 0; i < 240; i++) {
      const g = 60 + Math.floor(Math.random() * 130);
      c.fillStyle = `rgb(${g},${g},${g})`;
      const s = Math.random() * 4 + 1.5;
      c.beginPath();
      c.arc(Math.random() * S, Math.random() * S, s, 0, Math.PI * 2);
      c.fill();
    }
    // a few cracks (dark thin lines)
    for (let i = 0; i < 5; i++) {
      c.strokeStyle = `rgba(20,20,20,${0.3 + Math.random() * 0.3})`;
      c.lineWidth = Math.random() * 1.4 + 0.4;
      c.beginPath();
      let x = Math.random() * S, y = Math.random() * S;
      c.moveTo(x, y);
      for (let k = 0; k < 6; k++) {
        x += (Math.random() - 0.5) * 80;
        y += (Math.random() - 0.5) * 80;
        c.lineTo(x, y);
      }
      c.stroke();
    }
  });

  // albedo: dark grey asphalt with colour variation + worn lighter patches
  const albedoC = canvas(S, S);
  const a = albedoC.getContext("2d")!;
  a.fillStyle = "#2b2d31";
  a.fillRect(0, 0, S, S);
  noiseField(a, S, S, 14000, 2.4, 0.06, true);
  noiseField(a, S, S, 9000, 2.0, 0.05, false);
  for (let i = 0; i < 300; i++) {
    const g = 38 + Math.floor(Math.random() * 28);
    a.fillStyle = `rgb(${g},${g},${g + 2})`;
    const s = Math.random() * 3 + 1;
    a.beginPath();
    a.arc(Math.random() * S, Math.random() * S, s, 0, Math.PI * 2);
    a.fill();
  }
  // faint worn patches (slightly lighter/greyer)
  for (let i = 0; i < 26; i++) {
    a.fillStyle = `rgba(70,72,76,${0.05 + Math.random() * 0.08})`;
    const r = 18 + Math.random() * 50;
    a.beginPath();
    a.arc(Math.random() * S, Math.random() * S, r, 0, Math.PI * 2);
    a.fill();
  }
  // painted edge line (white) on one side — subtle
  const albedo = new THREE.CanvasTexture(albedoC);
  albedo.colorSpace = THREE.SRGBColorSpace;

  const normal = normalMapFromHeight(field, S, S, 3.2);

  // roughness: mostly rough (~0.9), patches slightly smoother where worn
  const roughC = canvas(S, S);
  const r = roughC.getContext("2d")!;
  r.fillStyle = "#e0e0e0"; // 0.88 rough
  r.fillRect(0, 0, S, S);
  noiseField(r, S, S, 5000, 2.2, 0.08, true);
  noiseField(r, S, S, 3000, 2.0, 0.06, false);
  for (let i = 0; i < 20; i++) {
    r.fillStyle = `rgba(180,180,180,${0.1 + Math.random() * 0.1})`;
    const rad = 18 + Math.random() * 45;
    r.beginPath();
    r.arc(Math.random() * S, Math.random() * S, rad, 0, Math.PI * 2);
    r.fill();
  }
  const roughness = new THREE.CanvasTexture(roughC);
  roughness.colorSpace = THREE.NoColorSpace;

  setRepeat(albedo, 1, 1, 16);
  setRepeat(normal, 1, 1, 16);
  setRepeat(roughness, 1, 1, 16);
  return { albedo, normal, roughness };
}

// =========================================================================
// GRASS — blades + dirt variation
// =========================================================================
export function makeGrassTextures() {
  const S = 256;
  const field = heightField(S, S, (c) => {
    c.fillStyle = "#7d7d7d";
    c.fillRect(0, 0, S, S);
    for (let i = 0; i < 5000; i++) {
      const v = 110 + Math.floor(Math.random() * 80);
      c.fillStyle = `rgb(${v},${v},${v})`;
      const x = Math.random() * S, y = Math.random() * S;
      c.fillRect(x, y, 1, Math.random() * 3 + 1);
    }
  });
  const albedoC = canvas(S, S);
  const a = albedoC.getContext("2d")!;
  a.fillStyle = "#3c6b33";
  a.fillRect(0, 0, S, S);
  for (let i = 0; i < 5200; i++) {
    const g = 70 + Math.floor(Math.random() * 80);
    const rr = 30 + Math.floor(Math.random() * 50);
    a.fillStyle = `rgb(${rr},${g + 20},${rr - 6})`;
    const s = Math.random() * 2.4 + 0.6;
    a.fillRect(Math.random() * S, Math.random() * S, s, s);
  }
  for (let i = 0; i < 60; i++) {
    a.fillStyle = `rgba(20,50,20,${0.1 + Math.random() * 0.12})`;
    const r = 8 + Math.random() * 34;
    a.beginPath();
    a.arc(Math.random() * S, Math.random() * S, r, 0, Math.PI * 2);
    a.fill();
  }
  // dry patches
  for (let i = 0; i < 18; i++) {
    a.fillStyle = `rgba(120,110,60,${0.06 + Math.random() * 0.08})`;
    const r = 10 + Math.random() * 30;
    a.beginPath();
    a.arc(Math.random() * S, Math.random() * S, r, 0, Math.PI * 2);
    a.fill();
  }
  const albedo = new THREE.CanvasTexture(albedoC);
  albedo.colorSpace = THREE.SRGBColorSpace;
  const normal = normalMapFromHeight(field, S, S, 2.0);
  setRepeat(albedo, 1, 1, 8);
  setRepeat(normal, 1, 1, 8);
  return { albedo, normal };
}

// =========================================================================
// KERB — red/white rumble strip with raised blocks (normal map matters)
// =========================================================================
export function makeKerbTextures() {
  const W = 256, H = 128;
  const blocks = 8;
  const field = heightField(W, H, (c) => {
    c.fillStyle = "#808080";
    c.fillRect(0, 0, W, H);
    // raised blocks along length, bevelled edges
    const bw = W / blocks;
    for (let i = 0; i < blocks; i++) {
      const x = i * bw;
      const grad = c.createLinearGradient(x, 0, x + bw, 0);
      grad.addColorStop(0, "#a0a0a0");
      grad.addColorStop(0.5, "#d8d8d8");
      grad.addColorStop(1, "#a0a0a0");
      c.fillStyle = grad;
      c.fillRect(x + 1, 1, bw - 2, H - 2);
    }
    noiseField(c, W, H, 1200, 1.6, 0.12, true);
  });
  const albedoC = canvas(W, H);
  const a = albedoC.getContext("2d")!;
  const bw = W / blocks;
  for (let i = 0; i < blocks; i++) {
    a.fillStyle = i % 2 === 0 ? "#c0272d" : "#ededed";
    a.fillRect(i * bw, 0, bw, H);
    noiseField(a, W, H, 0, 0, 0, false);
  }
  noiseField(a, W, H, 900, 1.4, 0.1, true);
  noiseField(a, W, H, 600, 1.2, 0.08, false);
  const albedo = new THREE.CanvasTexture(albedoC);
  albedo.colorSpace = THREE.SRGBColorSpace;
  const normal = normalMapFromHeight(field, W, H, 4.0);
  albedo.wrapS = THREE.RepeatWrapping;
  albedo.wrapT = THREE.ClampToEdgeWrapping;
  normal.wrapS = THREE.RepeatWrapping;
  normal.wrapT = THREE.ClampToEdgeWrapping;
  albedo.anisotropy = 8;
  normal.anisotropy = 8;
  return { albedo, normal };
}

// =========================================================================
// METAL (guardrail) — brushed steel with anisotropic streaks
// =========================================================================
export function makeMetalTextures() {
  const S = 256;
  const field = heightField(S, S, (c) => {
    c.fillStyle = "#808080";
    c.fillRect(0, 0, S, S);
    // horizontal brushed streaks
    for (let y = 0; y < S; y += 1) {
      const v = 120 + Math.sin(y * 0.6) * 18 + Math.random() * 20;
      c.fillStyle = `rgb(${v | 0},${v | 0},${v | 0})`;
      c.fillRect(0, y, S, 1);
    }
  });
  const albedoC = canvas(S, S);
  const a = albedoC.getContext("2d")!;
  a.fillStyle = "#9aa0a8";
  a.fillRect(0, 0, S, S);
  for (let y = 0; y < S; y += 1) {
    const v = 150 + Math.sin(y * 0.6) * 14 + Math.random() * 16;
    a.fillStyle = `rgb(${v | 0},${(v + 4) | 0},${(v + 10) | 0})`;
    a.fillRect(0, y, S, 1);
  }
  // rust spots
  for (let i = 0; i < 18; i++) {
    a.fillStyle = `rgba(120,70,40,${0.15 + Math.random() * 0.2})`;
    const r = 2 + Math.random() * 6;
    a.beginPath();
    a.arc(Math.random() * S, Math.random() * S, r, 0, Math.PI * 2);
    a.fill();
  }
  const albedo = new THREE.CanvasTexture(albedoC);
  albedo.colorSpace = THREE.SRGBColorSpace;
  const normal = normalMapFromHeight(field, S, S, 1.4);
  setRepeat(albedo, 1, 1, 8);
  setRepeat(normal, 1, 1, 8);
  return { albedo, normal };
}

// =========================================================================
// CONCRETE — walls / barriers
// =========================================================================
export function makeConcreteTextures() {
  const S = 256;
  const field = heightField(S, S, (c) => {
    c.fillStyle = "#888888";
    c.fillRect(0, 0, S, S);
    noiseField(c, S, S, 4000, 2, 0.14, true);
    noiseField(c, S, S, 2000, 1.6, 0.1, false);
    // formwork seams
    c.strokeStyle = "rgba(40,40,40,0.5)";
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(0, S / 2); c.lineTo(S, S / 2);
    c.moveTo(S / 2, 0); c.lineTo(S / 2, S);
    c.stroke();
  });
  const albedoC = canvas(S, S);
  const a = albedoC.getContext("2d")!;
  a.fillStyle = "#b8b4ac";
  a.fillRect(0, 0, S, S);
  noiseField(a, S, S, 3000, 2, 0.08, true);
  noiseField(a, S, S, 1500, 1.6, 0.06, false);
  for (let i = 0; i < 12; i++) {
    a.fillStyle = `rgba(90,88,82,${0.08 + Math.random() * 0.1})`;
    const r = 10 + Math.random() * 40;
    a.beginPath();
    a.arc(Math.random() * S, Math.random() * S, r, 0, Math.PI * 2);
    a.fill();
  }
  const albedo = new THREE.CanvasTexture(albedoC);
  albedo.colorSpace = THREE.SRGBColorSpace;
  const normal = normalMapFromHeight(field, S, S, 2.2);
  setRepeat(albedo, 1, 1, 8);
  setRepeat(normal, 1, 1, 8);
  return { albedo, normal };
}

// =========================================================================
// SMOKE / SPARK / DUST particles
// =========================================================================
export function makeSmokeTexture(): THREE.CanvasTexture {
  const c = canvas(128, 128);
  const x = c.getContext("2d")!;
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "rgba(255,255,255,0.9)");
  g.addColorStop(0.4, "rgba(220,220,225,0.5)");
  g.addColorStop(1, "rgba(200,200,210,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  // soft noise
  for (let i = 0; i < 400; i++) {
    x.fillStyle = `rgba(0,0,0,${Math.random() * 0.05})`;
    x.fillRect(Math.random() * 128, Math.random() * 128, 2, 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function makeSparkTexture(): THREE.CanvasTexture {
  const c = canvas(64, 64);
  const x = c.getContext("2d")!;
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,240,180,1)");
  g.addColorStop(0.25, "rgba(255,170,60,0.8)");
  g.addColorStop(1, "rgba(255,80,20,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// =========================================================================
// CHECKERED start/finish line
// =========================================================================
export function makeCheckerTexture(cells = 8): THREE.CanvasTexture {
  const S = 256;
  const c = canvas(S, S);
  const x = c.getContext("2d")!;
  const cs = S / cells;
  for (let i = 0; i < cells; i++) {
    for (let j = 0; j < cells; j++) {
      x.fillStyle = (i + j) % 2 === 0 ? "#f4f4f4" : "#1a1a1a";
      x.fillRect(i * cs, j * cs, cs, cs);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
