import * as THREE from "three";

// Closed-loop circuit control points (metres).
const PTS = [
  [0, 0, 0], [-12, 0, -68], [26, 0, -132], [98, 0, -152],
  [162, 0, -120], [178, 0, -54], [150, 0, 6], [176, 0, 72],
  [138, 0, 138], [70, 0, 152], [-2, 0, 122], [-72, 0, 142],
  [-138, 0, 96], [-152, 0, 20], [-120, 0, -44], [-58, 0, -34],
].map(([x, y, z]) => new THREE.Vector3(x, y, z));

export interface Checkpoint {
  pos: THREE.Vector3;
  yaw: number;
}

export const TRACK = (() => {
  const curve = new THREE.CatmullRomCurve3(PTS, true, "catmullrom", 0.5);
  const length = curve.getLength();
  const halfWidth = 7.6;

  const ROAD = 600;
  const points: THREE.Vector3[] = [];
  const normals: THREE.Vector3[] = [];
  for (let i = 0; i <= ROAD; i++) {
    const p = curve.getPointAt(i / ROAD);
    const t = curve.getTangentAt(i / ROAD);
    const n = new THREE.Vector3(t.z, 0, -t.x).normalize(); // right-hand normal in XZ
    points.push(p);
    normals.push(n);
  }

  const CP_COUNT = 10;
  const checkpoints: Checkpoint[] = [];
  for (let i = 0; i < CP_COUNT; i++) {
    const tt = i / CP_COUNT;
    const p = curve.getPointAt(tt);
    const t = curve.getTangentAt(tt);
    checkpoints.push({ pos: p, yaw: Math.atan2(t.x, t.z) });
  }

  // downsampled outline for the minimap
  const mini: { x: number; z: number }[] = [];
  for (let i = 0; i <= 160; i++) {
    const p = curve.getPointAt(i / 160);
    mini.push({ x: p.x, z: p.z });
  }

  // samples for off-track detection
  const offSamples: THREE.Vector3[] = [];
  for (let i = 0; i < 110; i++) offSamples.push(curve.getPointAt(i / 110));

  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const m of mini) {
    if (m.x < minX) minX = m.x;
    if (m.x > maxX) maxX = m.x;
    if (m.z < minZ) minZ = m.z;
    if (m.z > maxZ) maxZ = m.z;
  }

  return {
    curve, length, halfWidth, points, normals,
    checkpoints, mini, offSamples,
    bounds: { minX, maxX, minZ, maxZ },
    start: checkpoints[0],
  };
})();
