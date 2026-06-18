import { useMemo } from "react";
import * as THREE from "three";
import { Instances, Instance } from "@react-three/drei";
import { TRACK } from "../game/trackData";
import {
  makeAsphaltTextures,
  makeKerbTextures,
  makeConcreteTextures,
  makeCheckerTexture,
} from "../game/textures";
import { asphaltMaterial, groundMaterial } from "../game/materials";

interface Curb {
  pos: [number, number, number];
  rot: number;
}

export default function Track() {
  const asphalt = useMemo(() => makeAsphaltTextures(), []);
  const kerb = useMemo(() => makeKerbTextures(), []);
  const concrete = useMemo(() => makeConcreteTextures(), []);
  const checker = useMemo(() => makeCheckerTexture(8), []);

  const roadMat = useMemo(
    () =>
      asphaltMaterial(
        {
          map: asphalt.albedo,
          normalMap: asphalt.normal,
          roughnessMap: asphalt.roughness,
          repeat: [4, 1],
          anisotropy: 16,
          envMapIntensity: 1.0,
        },
        0 // wetness 0 (dry); increase to add sheen
      ),
    [asphalt]
  );

  const geom = useMemo(() => {
    const pts = TRACK.points;
    const nrm = TRACK.normals;
    const hw = TRACK.halfWidth;
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const n = nrm[i];
      const lx = p.x + n.x * hw, lz = p.z + n.z * hw;
      const rx = p.x - n.x * hw, rz = p.z - n.z * hw;
      positions.push(lx, 0.04, lz, rx, 0.04, rz);
      const v = (i / (pts.length - 1)) * (TRACK.length / 12);
      uvs.push(0, v, 1, v);
    }
    const last = pts.length - 1;
    for (let i = 0; i < last; i++) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(indices);
    g.computeVertexNormals();
    return g;
  }, []);

  const { redCurbs, whiteCurbs } = useMemo(() => {
    const pts = TRACK.points;
    const nrm = TRACK.normals;
    const hw = TRACK.halfWidth;
    const red: Curb[] = [];
    const white: Curb[] = [];
    const curbW = 0.7;
    const offset = hw - curbW * 0.5;
    let parity = 0;
    let prevCorner = false;
    for (let i = 0; i < pts.length; i += 3) {
      const a = pts[(i - 4 + pts.length) % pts.length];
      const c = pts[(i + 4) % pts.length];
      const dx = c.x - a.x;
      const dz = c.z - a.z;
      const seg = pts[(i + 6) % pts.length];
      const dx2 = seg.x - pts[i].x;
      const dz2 = seg.z - pts[i].z;
      const cross = dx * dz2 - dz * dx2;
      const len = Math.hypot(dx, dz) * Math.hypot(dx2, dz2) + 1e-4;
      const curv = Math.abs(cross) / len;
      const isCorner = curv > 0.022;
      if (isCorner) {
        if (!prevCorner) parity = 0;
        const p = pts[i];
        const n = nrm[i];
        const t = new THREE.Vector3(dx, 0, dz).normalize();
        const yaw = Math.atan2(t.x, t.z);
        for (const side of [1, -1]) {
          const cx = p.x + n.x * side * offset;
          const cz = p.z + n.z * side * offset;
          (parity % 2 === 0 ? red : white).push({ pos: [cx, 0.07, cz], rot: yaw });
        }
        parity++;
      }
      prevCorner = isCorner;
    }
    return { redCurbs: red, whiteCurbs: white };
  }, []);

  const start = TRACK.start;
  const sy = Math.sin(start.yaw), cy = Math.cos(start.yaw);
  const hw = TRACK.halfWidth;
  const postL: [number, number, number] = [start.pos.x + cy * hw, 0, start.pos.z - sy * hw];
  const postR: [number, number, number] = [start.pos.x - cy * hw, 0, start.pos.z + sy * hw];

  const postMat = useMemo(
    () =>
      groundMaterial({
        map: concrete.albedo,
        normalMap: concrete.normal,
        roughness: 0.6,
        metalness: 0.1,
        repeat: [2, 4],
        anisotropy: 8,
      }),
    [concrete]
  );
  const gateMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#1f2430",
        roughness: 0.6,
        metalness: 0.3,
        envMapIntensity: 1.0,
      }),
    []
  );
  const gateEmitMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#22d3ee",
        emissive: "#22d3ee",
        emissiveIntensity: 1.8,
      }),
    []
  );
  const checkerMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: checker,
        roughness: 0.65,
        metalness: 0,
        envMapIntensity: 0.8,
      }),
    [checker]
  );

  return (
    <group>
      <mesh geometry={geom} receiveShadow material={roadMat} />

      {/* corner curbs */}
      <Instances limit={Math.max(1, redCurbs.length)} castShadow>
        <boxGeometry args={[0.7, 0.08, 3]} />
        <meshStandardMaterial
          map={kerb.albedo}
          normalMap={kerb.normal}
          roughness={0.7}
          metalness={0}
          envMapIntensity={0.8}
        />
        {redCurbs.map((c, i) => (
          <Instance key={i} position={c.pos} rotation={[0, c.rot, 0]} />
        ))}
      </Instances>
      <Instances limit={Math.max(1, whiteCurbs.length)} castShadow>
        <boxGeometry args={[0.7, 0.08, 3]} />
        <meshStandardMaterial color="#ededed" roughness={0.7} metalness={0} envMapIntensity={0.8} />
        {whiteCurbs.map((c, i) => (
          <Instance key={i} position={c.pos} rotation={[0, c.rot, 0]} />
        ))}
      </Instances>

      {/* start line (checkered) */}
      <mesh
        position={[start.pos.x, 0.06, start.pos.z]}
        rotation={[-Math.PI / 2, 0, start.yaw]}
        receiveShadow
        material={checkerMat}
      >
        <planeGeometry args={[hw * 2, 2.4]} />
      </mesh>

      {/* gate posts */}
      {[postL, postR].map((p, i) => (
        <mesh key={i} position={[p[0], 3, p[2]]} castShadow material={postMat}>
          <cylinderGeometry args={[0.22, 0.26, 6, 16]} />
        </mesh>
      ))}
      <mesh position={[start.pos.x, 6, start.pos.z]} rotation={[0, start.yaw, 0]} castShadow material={gateMat}>
        <boxGeometry args={[hw * 2 + 1.4, 1.3, 0.4]} />
      </mesh>
      <mesh position={[start.pos.x, 6.5, start.pos.z]} rotation={[0, start.yaw, 0]} material={gateEmitMat}>
        <boxGeometry args={[hw * 2 + 1.2, 0.18, 0.42]} />
      </mesh>
    </group>
  );
}
