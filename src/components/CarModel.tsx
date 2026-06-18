import * as THREE from "three";
import { useMemo } from "react";
import { RoundedBox } from "@react-three/drei";
import type { RefObject } from "react";
import type { CarVisual } from "../game/cars";
import { carPaint, carGlass, chrome, rubber, metalDark } from "../game/materials";

export interface CarModelProps {
  visual: CarVisual;
  wheelRadius: number;
  wheelbase: number;
  bodyRef: RefObject<THREE.Group | null>;
  spinRefs: RefObject<THREE.Group | null>[];
  steerRefs: RefObject<THREE.Group | null>[];
}

function Wheel({ radius, accent }: { radius: number; accent: string }) {
  const tireMat = useMemo(() => rubber(), []);
  const rimMat = useMemo(() => chrome(), []);
  const brakeMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#8a8f98",
        metalness: 0.95,
        roughness: 0.35,
        envMapIntensity: 1.8,
      }),
    []
  );
  const barrelMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#15171c",
        metalness: 0.6,
        roughness: 0.4,
        envMapIntensity: 1.0,
      }),
    []
  );
  const caliperMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: accent,
        metalness: 0.5,
        roughness: 0.4,
        emissive: accent,
        emissiveIntensity: 0.15,
      }),
    [accent]
  );
  const spokes = Array.from({ length: 8 });

  return (
    <group>
      {/* tyre */}
      <mesh rotation={[0, 0, Math.PI / 2]} castShadow material={tireMat}>
        <cylinderGeometry args={[radius, radius, 0.28, 40]} />
      </mesh>
      {/* tyre sidewall bevel */}
      <mesh rotation={[0, 0, Math.PI / 2]} material={tireMat}>
        <torusGeometry args={[radius - 0.015, 0.05, 12, 40]} />
      </mesh>
      {/* tread ring (darker, slightly smaller) */}
      <mesh rotation={[0, 0, Math.PI / 2]} castShadow material={tireMat}>
        <cylinderGeometry args={[radius * 0.99, radius * 0.99, 0.26, 40, 1, true]} />
      </mesh>
      {/* brake disc */}
      <mesh rotation={[0, 0, Math.PI / 2]} material={brakeMat}>
        <cylinderGeometry args={[radius * 0.66, radius * 0.66, 0.04, 32]} />
      </mesh>
      {/* drilled holes on disc */}
      {Array.from({ length: 12 }).map((_, i) => {
        const a = (i / 12) * Math.PI * 2;
        return (
          <mesh
            key={i}
            position={[0.02, Math.cos(a) * radius * 0.5, Math.sin(a) * radius * 0.5]}
            rotation={[0, 0, Math.PI / 2]}
            material={barrelMat}
          >
            <cylinderGeometry args={[0.018, 0.018, 0.06, 8]} />
          </mesh>
        );
      })}
      {/* brake caliper */}
      <mesh position={[0.05, radius * 0.45, 0]} material={caliperMat} castShadow>
        <boxGeometry args={[0.1, 0.14, 0.18]} />
      </mesh>
      {/* inner barrel */}
      <mesh rotation={[0, 0, Math.PI / 2]} material={barrelMat}>
        <cylinderGeometry args={[radius * 0.6, radius * 0.6, 0.3, 24]} />
      </mesh>
      {/* rim faces */}
      {[0.135, -0.135].map((x, i) => (
        <mesh key={i} position={[x, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={rimMat} castShadow>
          <cylinderGeometry args={[radius * 0.58, radius * 0.58, 0.04, 32]} />
        </mesh>
      ))}
      {/* spokes (Y-shaped dual spokes for a sporty look) */}
      {spokes.map((_, i) => {
        const ang = (i / 8) * Math.PI * 2;
        return (
          <group key={i} rotation={[ang, 0, 0]}>
            <mesh position={[0, radius * 0.4, 0]} castShadow material={rimMat}>
              <boxGeometry args={[0.1, radius * 0.74, 0.08]} />
            </mesh>
            <mesh position={[0, radius * 0.4, 0]} rotation={[0, 0, 0.3]} castShadow material={rimMat}>
              <boxGeometry args={[0.07, radius * 0.7, 0.07]} />
            </mesh>
          </group>
        );
      })}
      {/* centre cap */}
      <mesh position={[0.15, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={caliperMat}>
        <cylinderGeometry args={[radius * 0.16, radius * 0.16, 0.06, 20]} />
      </mesh>
      {/* lug nuts */}
      {Array.from({ length: 5 }).map((_, i) => {
        const a = (i / 5) * Math.PI * 2;
        return (
          <mesh
            key={i}
            position={[0.17, Math.cos(a) * radius * 0.1, Math.sin(a) * radius * 0.1]}
            rotation={[0, 0, Math.PI / 2]}
            material={barrelMat}
          >
            <cylinderGeometry args={[0.012, 0.012, 0.03, 6]} />
          </mesh>
        );
      })}
    </group>
  );
}

function Arch({ radius }: { radius: number }) {
  const mat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#0a0b0d",
        roughness: 0.8,
        metalness: 0.3,
      }),
    []
  );
  return (
    <mesh rotation={[0, 0, Math.PI / 2]} material={mat}>
      <torusGeometry args={[radius * 1.14, 0.07, 10, 28, Math.PI]} />
    </mesh>
  );
}

export default function CarModel({
  visual,
  wheelRadius,
  wheelbase,
  bodyRef,
  spinRefs,
  steerRefs,
}: CarModelProps) {
  const L = visual.length;
  const W = visual.width;
  const tw = W * 0.46;
  const wr = wheelRadius;
  const muscle = visual.shape === "muscle";
  const hyper = visual.shape === "hyper";

  const paintMat = useMemo(
    () =>
      carPaint({
        color: visual.bodyColor,
        metalness: muscle ? 0.4 : 0.75,
        roughness: muscle ? 0.45 : hyper ? 0.3 : 0.34,
        clearcoat: 1,
        clearcoatRoughness: muscle ? 0.18 : 0.07,
        envMapIntensity: 1.8,
      }),
    [visual.bodyColor, muscle, hyper]
  );
  const glassMat = useMemo(() => carGlass(visual.glassColor), [visual.glassColor]);
  const darkMat = useMemo(() => metalDark(), []);
  const trimMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#15171c",
        metalness: 0.6,
        roughness: 0.5,
        envMapIntensity: 1.2,
      }),
    []
  );
  const chromeMat = useMemo(() => chrome(), []);
  const headlightMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: "#eaf6ff",
        emissive: "#d7ecff",
        emissiveIntensity: 3.0,
        metalness: 0.0,
        roughness: 0.15,
        transmission: 0.4,
        transparent: true,
        opacity: 0.9,
        envMapIntensity: 2.5,
        clearcoat: 1,
        clearcoatRoughness: 0.05,
      }),
    []
  );
  const drlMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#cfeaff",
        emissive: "#9fd8ff",
        emissiveIntensity: 2.4,
      }),
    []
  );
  const tailMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#ff2a2a",
        emissive: "#ff1a1a",
        emissiveIntensity: 2.6,
      }),
    []
  );
  const exhaustMat = useMemo(() => chrome(), []);

  const wheelPts: [number, number, number][] = [
    [-tw, wr, wheelbase / 2],
    [tw, wr, wheelbase / 2],
    [-tw, wr, -wheelbase / 2],
    [tw, wr, -wheelbase / 2],
  ];

  return (
    <group>
      <group ref={bodyRef}>
        {/* lower wide body / sills */}
        <mesh position={[0, wr + 0.12, 0]} castShadow material={trimMat}>
          <boxGeometry args={[W * 1.02, 0.26, L * 0.86]} />
        </mesh>
        {/* main body */}
        <RoundedBox
          args={[W, 0.5, L]}
          radius={0.12}
          smoothness={6}
          position={[0, wr + 0.32, 0]}
          castShadow
          material={paintMat}
        />
        {/* hood / front deck (raked) */}
        <RoundedBox
          args={[W * 0.92, 0.24, L * 0.34]}
          radius={0.08}
          smoothness={4}
          position={[0, wr + 0.44, L * 0.3]}
          rotation={[-0.05, 0, 0]}
          castShadow
          material={paintMat}
        />
        {/* side accent line */}
        <mesh position={[0, wr + 0.3, 0]} material={trimMat}>
          <boxGeometry args={[W * 1.01, 0.05, L * 0.7]} />
        </mesh>
        {/* cabin glass greenhouse */}
        <RoundedBox
          args={[W * 0.86, 0.5, L * 0.42]}
          radius={0.12}
          smoothness={5}
          position={[0, wr + 0.7, -L * 0.03]}
          castShadow
          material={glassMat}
        />
        {/* roof */}
        <RoundedBox
          args={[W * 0.74, 0.14, L * 0.3]}
          radius={0.06}
          smoothness={4}
          position={[0, wr + 0.92, -L * 0.05]}
          castShadow
          material={paintMat}
        />
        {/* rear deck */}
        <RoundedBox
          args={[W * 0.92, 0.24, L * 0.3]}
          radius={0.08}
          smoothness={4}
          position={[0, wr + 0.44, -L * 0.31]}
          castShadow
          material={paintMat}
        />
        {/* front splitter + canards */}
        <mesh position={[0, wr + 0.06, L * 0.495]} castShadow material={darkMat}>
          <boxGeometry args={[W * 0.98, 0.07, 0.34]} />
        </mesh>
        {/* rear diffuser fins */}
        <mesh position={[0, wr + 0.07, -L * 0.495]} castShadow material={darkMat}>
          <boxGeometry args={[W * 0.96, 0.12, 0.3]} />
        </mesh>
        {[-W * 0.28, -W * 0.1, W * 0.1, W * 0.28].map((x, i) => (
          <mesh key={i} position={[x, wr + 0.07, -L * 0.52]} castShadow material={darkMat}>
            <boxGeometry args={[0.03, 0.1, 0.22]} />
          </mesh>
        ))}
        {/* headlights (projectors + DRL) with glass cover */}
        {[-W * 0.3, W * 0.3].map((x, i) => (
          <group key={i} position={[x, wr + 0.38, L * 0.492]}>
            <mesh material={headlightMat}>
              <boxGeometry args={[0.42, 0.14, 0.07]} />
            </mesh>
            {/* glass cover */}
            <mesh position={[0, 0, 0.03]} material={glassMat}>
              <boxGeometry args={[0.44, 0.16, 0.03]} />
            </mesh>
          </group>
        ))}
        <mesh position={[0, wr + 0.5, L * 0.491]} material={drlMat}>
          <boxGeometry args={[W * 0.7, 0.04, 0.04]} />
        </mesh>
        {/* full-width taillight */}
        <mesh position={[0, wr + 0.46, -L * 0.498]} material={tailMat}>
          <boxGeometry args={[W * 0.72, 0.1, 0.05]} />
        </mesh>
        {/* exhaust tips (chrome) */}
        {[-W * 0.28, W * 0.28].map((x, i) => (
          <mesh
            key={i}
            position={[x, wr + 0.12, -L * 0.5]}
            rotation={[Math.PI / 2, 0, 0]}
            material={exhaustMat}
            castShadow
          >
            <cylinderGeometry args={[0.07, 0.07, 0.16, 16]} />
          </mesh>
        ))}
        {/* mirrors with chrome arm */}
        {[-W * 0.5, W * 0.5].map((x, i) => (
          <group key={i} position={[x, wr + 0.62, L * 0.06]}>
            <mesh position={[Math.sign(x) * 0.08, 0, 0]} material={chromeMat}>
              <boxGeometry args={[0.04, 0.04, 0.1]} />
            </mesh>
            <mesh castShadow material={paintMat}>
              <boxGeometry args={[0.16, 0.1, 0.18]} />
            </mesh>
            <mesh position={[Math.sign(x) * 0.1, 0, 0]} material={glassMat}>
              <boxGeometry args={[0.01, 0.08, 0.16]} />
            </mesh>
          </group>
        ))}
        {/* spoiler */}
        {visual.spoiler && (
          <group position={[0, wr + 0.5, -L * 0.45]}>
            <mesh position={[0, hyper ? 0.4 : 0.3, 0]} castShadow material={darkMat}>
              <boxGeometry args={[W * 0.84, 0.05, hyper ? 0.42 : 0.3]} />
            </mesh>
            {[-W * 0.3, W * 0.3].map((x, i) => (
              <mesh key={i} position={[x, hyper ? 0.2 : 0.15, 0]} material={chromeMat} castShadow>
                <boxGeometry args={[0.07, hyper ? 0.4 : 0.3, 0.12]} />
              </mesh>
            ))}
          </group>
        )}
        {/* windshield wiper (subtle detail) */}
        <mesh position={[0, wr + 0.66, L * 0.12]} rotation={[-0.3, 0, 0]} material={darkMat}>
          <boxGeometry args={[W * 0.5, 0.02, 0.04]} />
        </mesh>
        {/* side vents */}
        {[-W * 0.5, W * 0.5].map((x, i) => (
          <mesh key={i} position={[x, wr + 0.4, -L * 0.2]} material={darkMat}>
            <boxGeometry args={[0.02, 0.12, 0.2]} />
          </mesh>
        ))}
        {/* wheel arches */}
        {wheelPts.map((p, i) => (
          <group key={"a" + i} position={p}>
            <Arch radius={wr} />
          </group>
        ))}
      </group>

      {/* wheels */}
      {[
        { p: [-tw, wr, wheelbase / 2], steer: 0, spin: 0 },
        { p: [tw, wr, wheelbase / 2], steer: 1, spin: 1 },
        { p: [-tw, wr, -wheelbase / 2], steer: -1, spin: 2 },
        { p: [tw, wr, -wheelbase / 2], steer: -1, spin: 3 },
      ].map((w, i) => (
        <group key={i} position={w.p as [number, number, number]}>
          <group ref={w.steer >= 0 ? steerRefs[w.steer] : undefined}>
            <group ref={spinRefs[w.spin]}>
              <Wheel radius={wr} accent={visual.accentColor} />
            </group>
          </group>
        </group>
      ))}
    </group>
  );
}
