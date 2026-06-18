import * as THREE from "three";
import { TRACK } from "./trackData";

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Prop {
  x: number;
  z: number;
  s: number;
  r: number;
  c: number;
}

function nearRoad(x: number, z: number, margin: number) {
  const m2 = margin * margin;
  for (const s of TRACK.offSamples) {
    const dx = s.x - x;
    const dz = s.z - z;
    if (dx * dx + dz * dz < m2) return true;
  }
  return false;
}

export const SCENERY = (() => {
  const rng = mulberry32(20260219);
  const trees: Prop[] = [];
  const rocks: Prop[] = [];
  const hills: Prop[] = [];

  let attempts = 0;
  while (trees.length < 460 && attempts < 6000) {
    attempts++;
    const x = rng() * 820 - 410;
    const z = rng() * 820 - 410;
    if (nearRoad(x, z, 15)) continue;
    trees.push({ x, z, s: 0.8 + rng() * 0.8, r: rng() * Math.PI * 2, c: rng() });
  }

  attempts = 0;
  while (rocks.length < 160 && attempts < 4000) {
    attempts++;
    const x = rng() * 820 - 410;
    const z = rng() * 820 - 410;
    if (nearRoad(x, z, 12)) continue;
    rocks.push({ x, z, s: 0.5 + rng() * 1.6, r: rng() * Math.PI * 2, c: rng() });
  }

  for (let i = 0; i < 22; i++) {
    const ang = rng() * Math.PI * 2;
    const rad = 230 + rng() * 170;
    hills.push({ x: Math.cos(ang) * rad, z: Math.sin(ang) * rad, s: 30 + rng() * 60, r: rng() * Math.PI * 2, c: rng() });
  }

  // distant mountain ring
  const mountains: Prop[] = [];
  for (let i = 0; i < 26; i++) {
    const ang = (i / 26) * Math.PI * 2 + rng() * 0.06;
    const rad = 720 + rng() * 220;
    mountains.push({ x: Math.cos(ang) * rad, z: Math.sin(ang) * rad, s: 180 + rng() * 220, r: rng() * Math.PI * 2, c: rng() });
  }

  return { trees, rocks, hills, mountains };
})();

export const _v = new THREE.Vector3();
