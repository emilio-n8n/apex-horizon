import { useMemo } from "react";
import { Sky, Environment, Lightformer } from "@react-three/drei";
import { makeGrassTextures } from "../game/textures";
import { groundMaterial } from "../game/materials";

export const SUN: [number, number, number] = [-3, 2, -4];
export const SUN_OFFSET: [number, number, number] = [-83, 56, -111];

export default function World() {
  const grassMaps = useMemo(() => makeGrassTextures(), []);
  const grassMat = useMemo(
    () =>
      groundMaterial({
        map: grassMaps.albedo,
        normalMap: grassMaps.normal,
        roughness: 1,
        metalness: 0,
        repeat: [220, 220],
        anisotropy: 8,
        envMapIntensity: 0.8,
      }),
    [grassMaps]
  );

  return (
    <>
      <Sky
        distance={450000}
        sunPosition={SUN}
        turbidity={8}
        rayleigh={2.0}
        mieCoefficient={0.005}
        mieDirectionalG={0.85}
      />
      <fogExp2 attach="fog" args={["#cdd9e8", 0.0016]} />

      <hemisphereLight args={["#bfe3ff", "#56613f", 0.55]} />
      <ambientLight intensity={0.18} />
      {/* soft fill from opposite side (no shadows) */}
      <directionalLight position={[60, 40, 70]} intensity={0.3} color="#bcd6ff" />

      {/* Procedural IBL environment (offline, no HDRI download). */}
      <Environment resolution={512} frames={1} background={false}>
        <color attach="background" args={["#9fc0e0"]} />
        {/* sky key light */}
        <Lightformer
          form="rect"
          intensity={3.2}
          color="#fff5e0"
          scale={[40, 14, 1]}
          position={[-8, 16, -18]}
          target={[0, 0, 0]}
        />
        {/* sun disc */}
        <Lightformer
          form="circle"
          intensity={6.0}
          color="#fff1cf"
          scale={[3, 3, 1]}
          position={[-9, 12, -20]}
        />
        {/* ambient sky wash */}
        <Lightformer
          form="rect"
          intensity={1.2}
          color="#cfe4ff"
          scale={[60, 30, 1]}
          position={[0, 18, 18]}
        />
        {/* warm side bounce */}
        <Lightformer
          form="rect"
          intensity={0.9}
          color="#ffd9a0"
          scale={[20, 16, 1]}
          position={[18, 6, 8]}
        />
        {/* cool side bounce */}
        <Lightformer
          form="rect"
          intensity={0.7}
          color="#a9c2e0"
          scale={[26, 16, 1]}
          position={[-18, 4, -8]}
        />
        {/* ground bounce (greenish) */}
        <Lightformer
          form="rect"
          intensity={0.6}
          color="#6b7d4a"
          scale={[40, 12, 1]}
          position={[0, -2, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
        />
      </Environment>

      {/* ground */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow material={grassMat}>
        <planeGeometry args={[3400, 3400]} />
      </mesh>
    </>
  );
}
