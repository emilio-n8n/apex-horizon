import { useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, Lightformer, ContactShadows } from "@react-three/drei";
import * as THREE from "three";
import CarModel from "./CarModel";
import type { CarDef } from "../game/cars";

function Spinner({ car }: { car: CarDef }) {
  const group = useRef<THREE.Group | null>(null);
  const bodyRef = useRef<THREE.Group | null>(null);
  const spinRefs = [useRef<THREE.Group | null>(null), useRef<THREE.Group | null>(null), useRef<THREE.Group | null>(null), useRef<THREE.Group | null>(null)];
  const steerRefs = [useRef<THREE.Group | null>(null), useRef<THREE.Group | null>(null)];

  useFrame((_, dt) => {
    if (group.current) group.current.rotation.y += dt * 0.45;
    for (const r of spinRefs) if (r.current) r.current.rotation.x -= dt * 6;
  });

  return (
    <group ref={group} position={[0, -0.15, 0]}>
      <CarModel
        visual={car.visual}
        wheelRadius={car.stats.wheelRadius}
        wheelbase={car.stats.wheelbase}
        bodyRef={bodyRef}
        spinRefs={spinRefs}
        steerRefs={steerRefs}
      />
    </group>
  );
}

export default function CarShowcase({ car }: { car: CarDef }) {
  const key = useMemo(() => car.id + car.visual.bodyColor, [car]);
  return (
    <Canvas key={key} shadows dpr={[1, 2]} camera={{ position: [4, 1.5, 5], fov: 32 }} gl={{ antialias: true }}>
      <color attach="background" args={["#0b0f1a"]} />
      <ambientLight intensity={0.45} />
      <spotLight position={[5, 8, 4]} angle={0.5} penumbra={1} intensity={2.4} castShadow color="#fff4e0" />
      <spotLight position={[-6, 4, -3]} angle={0.6} penumbra={1} intensity={1.4} color="#5cc8ff" />
      <Environment resolution={256} frames={1}>
        <Lightformer form="rect" intensity={1} color="#dbe9ff" scale={[20, 12, 1]} position={[0, 6, -8]} />
        <Lightformer form="circle" intensity={2} color="#fff3d6" scale={[3, 3, 1]} position={[6, 5, 2]} />
        <Lightformer form="rect" intensity={0.6} color="#88a8ff" scale={[14, 8, 1]} position={[-8, 3, 6]} />
      </Environment>

      <Spinner car={car} />

      {/* platform */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow>
        <circleGeometry args={[3.4, 64]} />
        <meshStandardMaterial color="#11151f" metalness={0.6} roughness={0.35} />
      </mesh>
      <ContactShadows position={[0, 0.001, 0]} opacity={0.6} scale={9} blur={2.4} far={4} />
    </Canvas>
  );
}
