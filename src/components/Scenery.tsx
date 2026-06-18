import { Instances, Instance } from "@react-three/drei";
import { SCENERY } from "../game/scenery";

function foliageColor(c: number) {
  return c > 0.66 ? "#3f7d39" : c > 0.33 ? "#356b30" : "#2c5b2b";
}

export default function Scenery() {
  const { trees, rocks, hills, mountains } = SCENERY;
  return (
    <group>
      {/* tree trunks */}
      <Instances limit={trees.length} castShadow>
        <cylinderGeometry args={[0.22, 0.34, 1.8, 6]} />
        <meshStandardMaterial color="#5a3f28" roughness={0.95} />
        {trees.map((t, i) => (
          <Instance key={i} position={[t.x, 0.9 * t.s, t.z]} scale={[t.s, t.s, t.s]} rotation={[0, t.r, 0]} />
        ))}
      </Instances>

      {/* tree foliage */}
      <Instances limit={trees.length} castShadow>
        <coneGeometry args={[1.7, 4, 7]} />
        <meshStandardMaterial roughness={0.95} />
        {trees.map((t, i) => (
          <Instance
            key={i}
            position={[t.x, 3.4 * t.s, t.z]}
            scale={[t.s, t.s * 1.15, t.s]}
            rotation={[0, t.r, 0]}
            color={foliageColor(t.c)}
          />
        ))}
      </Instances>

      {/* rocks */}
      <Instances limit={rocks.length} castShadow>
        <dodecahedronGeometry args={[1, 0]} />
        <meshStandardMaterial roughness={0.95} />
        {rocks.map((r, i) => (
          <Instance
            key={i}
            position={[r.x, 0.4 * r.s, r.z]}
            scale={[r.s, r.s * 0.7, r.s]}
            rotation={[r.r, r.r * 1.7, r.c * 2]}
            color={r.c > 0.5 ? "#7d828b" : "#6b7079"}
          />
        ))}
      </Instances>

      {/* mid-distance hills */}
      {hills.map((h, i) => (
        <mesh key={i} position={[h.x, 0, h.z]} scale={[h.s, h.s * 0.42, h.s]} rotation={[0, h.r, 0]}>
          <coneGeometry args={[1, 1, 7]} />
          <meshStandardMaterial color={h.c > 0.5 ? "#3c6635" : "#345c2f"} roughness={1} />
        </mesh>
      ))}

      {/* distant mountains */}
      {mountains.map((m, i) => (
        <mesh key={i} position={[m.x, 0, m.z]} scale={[m.s, m.s * 0.85, m.s]} rotation={[0, m.r, 0]}>
          <coneGeometry args={[1, 1, 6]} />
          <meshStandardMaterial color="#6f7e8c" roughness={1} />
        </mesh>
      ))}
    </group>
  );
}
