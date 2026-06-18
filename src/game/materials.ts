import * as THREE from "three";

export interface PBRMaps {
  map?: THREE.Texture;
  normalMap?: THREE.Texture;
  roughnessMap?: THREE.Texture;
  metalnessMap?: THREE.Texture;
  aoMap?: THREE.Texture;
}

export interface PBRGroundOpts extends PBRMaps {
  repeat?: [number, number];
  roughness?: number;
  metalness?: number;
  envMapIntensity?: number;
  anisotropy?: number;
}

function applyRepeat(maps: PBRMaps, rx: number, ry: number, aniso: number) {
  for (const t of [maps.map, maps.normalMap, maps.roughnessMap, maps.metalnessMap, maps.aoMap]) {
    if (!t) continue;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx, ry);
    t.anisotropy = aniso;
  }
}

export function groundMaterial(maps: PBRGroundOpts) {
  const [rx, ry] = maps.repeat ?? [1, 1];
  applyRepeat(maps, rx, ry, maps.anisotropy ?? 8);
  const m = new THREE.MeshStandardMaterial({
    map: maps.map,
    normalMap: maps.normalMap,
    roughnessMap: maps.roughnessMap,
    roughness: maps.roughness ?? 1,
    metalness: maps.metalness ?? 0,
    envMapIntensity: maps.envMapIntensity ?? 1,
  });
  if (maps.normalMap) maps.normalMap.colorSpace = THREE.NoColorSpace;
  if (maps.roughnessMap) maps.roughnessMap.colorSpace = THREE.NoColorSpace;
  if (maps.map) maps.map.colorSpace = THREE.SRGBColorSpace;
  return m;
}

// Wet/asphalt with clearcoat sheen + optional puddle glossiness.
export function asphaltMaterial(maps: PBRGroundOpts, wetness = 0) {
  const m = groundMaterial({ ...maps, roughness: 0.9 - wetness * 0.45, metalness: 0 });
  // upgrade to physical for clearcoat sheen when wet
  if (wetness > 0.01) {
    const p = new THREE.MeshPhysicalMaterial({
      map: m.map,
      normalMap: m.normalMap,
      roughnessMap: m.roughnessMap,
      roughness: m.roughness,
      metalness: 0,
      clearcoat: wetness,
      clearcoatRoughness: 0.25 + (1 - wetness) * 0.5,
      envMapIntensity: 1.2 + wetness * 0.8,
    });
    return p;
  }
  return m;
}

export interface PaintOpts {
  color: string;
  metalness?: number;
  roughness?: number;
  clearcoat?: number;
  clearcoatRoughness?: number;
  envMapIntensity?: number;
}

export function carPaint(o: PaintOpts) {
  return new THREE.MeshPhysicalMaterial({
    color: o.color,
    metalness: o.metalness ?? 0.7,
    roughness: o.roughness ?? 0.35,
    clearcoat: o.clearcoat ?? 1,
    clearcoatRoughness: o.clearcoatRoughness ?? 0.08,
    envMapIntensity: o.envMapIntensity ?? 1.6,
    reflectivity: 0.6,
  });
}

export function carGlass(color = "#0b1a2a") {
  return new THREE.MeshPhysicalMaterial({
    color,
    metalness: 0.1,
    roughness: 0.04,
    transmission: 0.0,
    transparent: true,
    opacity: 0.55,
    envMapIntensity: 2.2,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    ior: 1.45,
    reflectivity: 0.5,
  });
}

export function chrome() {
  return new THREE.MeshStandardMaterial({
    color: "#dfe3ea",
    metalness: 1,
    roughness: 0.18,
    envMapIntensity: 2.2,
  });
}

export function rubber() {
  return new THREE.MeshStandardMaterial({
    color: "#0b0c0f",
    roughness: 0.95,
    metalness: 0.0,
    envMapIntensity: 0.5,
  });
}

export function metalDark() {
  return new THREE.MeshStandardMaterial({
    color: "#16181d",
    metalness: 0.85,
    roughness: 0.45,
    envMapIntensity: 1.4,
  });
}
