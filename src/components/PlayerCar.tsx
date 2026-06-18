import { useMemo, useRef, type RefObject } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import CarModel from "./CarModel";
import type { CarDef } from "../game/cars";
import type { Controls } from "../game/controls";
import { useKeyboard } from "../game/controls";
import {
  createCarState,
  resetCar,
  stepCar,
  type CarPhysicsState,
  type Telemetry,
} from "../game/physics";
import { TRACK } from "../game/trackData";
import { makeSmokeTexture } from "../game/textures";
import { SUN_OFFSET } from "./World";
import type { EngineAudio } from "../game/audio";

const ZERO: Controls = { throttle: 0, brake: 0, left: 0, right: 0, handbrake: 0 };
const SMOKE_COUNT = 26;
const SKID_COUNT = 240;
const RAD = 180 / Math.PI;

interface PFX {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  yaw: number;
  life: number;
  max: number;
  active: boolean;
}

interface Props {
  car: CarDef;
  controls: RefObject<Controls>;
  telemetry: RefObject<Telemetry>;
  engine: EngineAudio;
  readyRef: RefObject<boolean>;
}

export default function PlayerCar({ car, controls, telemetry, engine, readyRef }: Props) {
  const { camera } = useThree();
  const stats = car.stats;
  const visual = car.visual;

  const groupRef = useRef<THREE.Group | null>(null);
  const bodyRef = useRef<THREE.Group | null>(null);
  const spinRefs = [
    useRef<THREE.Group | null>(null),
    useRef<THREE.Group | null>(null),
    useRef<THREE.Group | null>(null),
    useRef<THREE.Group | null>(null),
  ];
  const steerRefs = [useRef<THREE.Group | null>(null), useRef<THREE.Group | null>(null)];
  const sunRef = useRef<THREE.DirectionalLight | null>(null);
  const sunTarget = useMemo(() => new THREE.Object3D(), []);

  const start = TRACK.start;
  const state = useRef<CarPhysicsState>(createCarState(start.pos, start.yaw));
  const camMode = useRef(0);
  const camLook = useRef(new THREE.Vector3(start.pos.x, 1, start.pos.z + 6));

  const lap = useRef({
    nextCp: 1,
    lap: 1,
    elapsed: 0,
    lapStart: 0,
    best: -1,
    prevVLong: 0,
    prevVLat: 0,
    driftScore: 0,
    driftTimer: 0,
  });

  // ---- smoke ----
  const smokeTex = useMemo(() => makeSmokeTexture(), []);
  const smokeGeo = useMemo(() => new THREE.PlaneGeometry(1, 1), []);
  const smokeMats = useMemo(
    () =>
      Array.from({ length: SMOKE_COUNT }, () =>
        new THREE.MeshBasicMaterial({
          map: smokeTex,
          transparent: true,
          depthWrite: false,
          color: new THREE.Color("#d7d8de"),
        })
      ),
    [smokeTex]
  );
  const smokeMesh = useRef<(THREE.Mesh | null)[]>([]);
  const smokePool = useRef<PFX[]>(
    Array.from({ length: SMOKE_COUNT }, () => ({
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      yaw: 0,
      life: 0,
      max: 0.9,
      active: false,
    }))
  );
  const smokeCursor = useRef(0);
  const smokeAcc = useRef(0);

  // ---- skid marks ----
  const skidGeo = useMemo(() => new THREE.PlaneGeometry(0.26, 1.4), []);
  const skidMats = useMemo(
    () =>
      Array.from({ length: SKID_COUNT }, () =>
        new THREE.MeshBasicMaterial({
          color: new THREE.Color("#0c0d10"),
          transparent: true,
          opacity: 0,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -4,
        })
      ),
    []
  );
  const skidMesh = useRef<(THREE.Mesh | null)[]>([]);
  const skidPool = useRef<PFX[]>(
    Array.from({ length: SKID_COUNT }, () => ({
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      yaw: 0,
      life: 0,
      max: 8,
      active: false,
    }))
  );
  const skidCursor = useRef(0);
  const skidAcc = useRef(0);

  // temps
  const tmpPos = useMemo(() => new THREE.Vector3(), []);
  const tmpLook = useMemo(() => new THREE.Vector3(), []);
  const rightV = useMemo(() => new THREE.Vector3(), []);
  const fwdV = useMemo(() => new THREE.Vector3(), []);

  const onReset = () => {
    resetCar(state.current, start.pos, start.yaw);
    const l = lap.current;
    l.nextCp = 1;
    l.lap = 1;
    l.lapStart = l.elapsed;
    l.driftScore = 0;
    for (const p of skidPool.current) p.active = false;
    for (const p of smokePool.current) p.active = false;
  };
  const onCamera = () => {
    camMode.current = (camMode.current + 1) % 3;
  };
  useKeyboard(controls, onReset, onCamera);

  const dropSkid = (s: CarPhysicsState) => {
    fwdV.set(Math.sin(s.yaw), 0, Math.cos(s.yaw));
    rightV.set(Math.cos(s.yaw), 0, -Math.sin(s.yaw));
    const wb = stats.wheelbase;
    const tw = visual.width * 0.46;
    for (const side of [-1, 1]) {
      const p = skidPool.current[skidCursor.current];
      skidCursor.current = (skidCursor.current + 1) % SKID_COUNT;
      p.pos.copy(s.pos).addScaledVector(fwdV, -wb / 2).addScaledVector(rightV, side * tw);
      p.pos.y = 0.06;
      p.yaw = s.yaw;
      p.life = p.max = 7 + Math.random() * 3;
      p.active = true;
    }
  };

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.033);
    const s = state.current;
    const l = lap.current;
    const input = readyRef.current ? controls.current : ZERO;

    stepCar(s, stats, input, dt);

    // off-track slow-down + roughness
    let minD2 = Infinity;
    for (const o of TRACK.offSamples) {
      const dx = s.pos.x - o.x;
      const dz = s.pos.z - o.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < minD2) minD2 = d2;
    }
    const offTrack = minD2 > (TRACK.halfWidth + 2.5) * (TRACK.halfWidth + 2.5);
    if (offTrack && Math.abs(s.vLong) > 2) s.vel.multiplyScalar(Math.max(0, 1 - 1.1 * dt));

    // lap timing (starts at GO)
    if (readyRef.current) l.elapsed += dt;
    const cp = TRACK.checkpoints[l.nextCp];
    const cpd = (s.pos.x - cp.pos.x) ** 2 + (s.pos.z - cp.pos.z) ** 2;
    if (cpd < 20 * 20) {
      const passed = l.nextCp;
      l.nextCp = (l.nextCp + 1) % TRACK.checkpoints.length;
      if (passed === 0) {
        const t = l.elapsed - l.lapStart;
        l.lapStart = l.elapsed;
        l.lap++;
        l.best = l.best < 0 ? t : Math.min(l.best, t);
      }
    }

    // visuals: transform + wheels + body
    const g = groupRef.current;
    if (g) {
      g.position.set(s.pos.x, 0, s.pos.z);
      g.rotation.y = s.yaw;
    }
    for (let i = 0; i < 4; i++) {
      const r = spinRefs[i].current;
      if (r) r.rotation.x = s.wheelSpin;
    }
    if (steerRefs[0].current) steerRefs[0].current.rotation.y = s.steerAngle;
    if (steerRefs[1].current) steerRefs[1].current.rotation.y = s.steerAngle;
    if (bodyRef.current) bodyRef.current.rotation.set(s.bodyPitch, 0, s.bodyRoll);

    // sun follows car for crisp shadows
    const sun = sunRef.current;
    if (sun) {
      sun.position.set(s.pos.x + SUN_OFFSET[0], SUN_OFFSET[1], s.pos.z + SUN_OFFSET[2]);
      sunTarget.position.set(s.pos.x, 0, s.pos.z);
      sunTarget.updateMatrixWorld();
    }

    // telemetry
    const speed = Math.abs(s.vLong);
    const aLong = (s.vLong - l.prevVLong) / dt;
    const aLat = (s.vLat - l.prevVLat) / dt;
    l.prevVLong = s.vLong;
    l.prevVLat = s.vLat;
    const gforce = Math.sqrt(aLong * aLong + aLat * aLat) / 9.81;
    const driftDeg = Math.abs(s.driftAngle) * RAD;
    const drifting = driftDeg > 14 && speed > 8;
    if (drifting) {
      l.driftScore += driftDeg * speed * dt * 0.85;
      l.driftTimer = 0;
    } else {
      l.driftTimer += dt;
      if (l.driftTimer > 0.9) l.driftScore = 0;
    }

    const tel = telemetry.current;
    tel.speedKmh = speed * 3.6;
    tel.rpm = s.engineRpm;
    tel.gear = s.gear;
    tel.maxRpm = stats.rpmRedline;
    tel.driftDeg = driftDeg;
    tel.driftScore = Math.round(l.driftScore);
    tel.drifting = drifting;
    tel.gforce = gforce;
    tel.lap = l.lap;
    tel.lapTime = l.elapsed - l.lapStart;
    tel.bestLap = l.best;
    tel.nextCp = l.nextCp;
    tel.cpCount = TRACK.checkpoints.length;
    tel.offTrack = offTrack;
    tel.posX = s.pos.x;
    tel.posZ = s.pos.z;
    tel.yaw = s.yaw;
    tel.throttle = input.throttle;
    tel.brake = input.brake;
    tel.skid = s.skid;

    engine.update(s.engineRpm, input.throttle, s.skid, speed * 3.6);

    // ---- skid marks ----
    skidAcc.current += dt;
    const wantSkid = s.skid > 0.18 && speed > 5;
    if (wantSkid && skidAcc.current > 0.028) {
      skidAcc.current = 0;
      dropSkid(s);
    }
    for (let i = 0; i < SKID_COUNT; i++) {
      const p = skidPool.current[i];
      const m = skidMesh.current[i];
      if (!m) continue;
      if (!p.active) {
        if (m.visible) m.visible = false;
        continue;
      }
      p.life -= dt;
      const k = 1 - p.life / p.max;
      m.visible = true;
      m.position.set(p.pos.x, p.pos.y, p.pos.z);
      m.rotation.set(-Math.PI / 2, 0, -p.yaw);
      skidMats[i].opacity = (1 - k) * 0.5;
      if (p.life <= 0) p.active = false;
    }

    // ---- smoke ----
    smokeAcc.current += dt;
    if ((s.skid > 0.28 || drifting) && speed > 6 && smokeAcc.current > 0.03) {
      smokeAcc.current = 0;
      const p = smokePool.current[smokeCursor.current];
      smokeCursor.current = (smokeCursor.current + 1) % SMOKE_COUNT;
      const side = smokeCursor.current % 2 === 0 ? -1 : 1;
      const tw = visual.width * 0.46;
      const sy = Math.sin(s.yaw), cy = Math.cos(s.yaw);
      const lx = side * tw;
      const lz = -stats.wheelbase / 2;
      p.pos.set(s.pos.x + sy * lz + cy * lx, stats.wheelRadius * 0.5, s.pos.z + cy * lz - sy * lx);
      p.vel.set(
        (Math.random() - 0.5) * 1.5 - Math.sin(s.yaw) * speed * 0.15,
        1.4 + Math.random() * 1.6,
        (Math.random() - 0.5) * 1.5 - Math.cos(s.yaw) * speed * 0.15
      );
      p.life = p.max = 0.7 + Math.random() * 0.4;
      p.active = true;
    }
    for (let i = 0; i < SMOKE_COUNT; i++) {
      const p = smokePool.current[i];
      const m = smokeMesh.current[i];
      if (!m) continue;
      if (!p.active) {
        if (m.visible) m.visible = false;
        continue;
      }
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        m.visible = false;
        continue;
      }
      p.pos.addScaledVector(p.vel, dt);
      p.vel.y = Math.max(0.3, p.vel.y - 0.4 * dt);
      p.vel.multiplyScalar(0.95);
      const k = 1 - p.life / p.max;
      m.visible = true;
      m.position.copy(p.pos);
      m.scale.setScalar(0.9 + k * 2.8);
      m.quaternion.copy(camera.quaternion);
      smokeMats[i].opacity = (p.life / p.max) * 0.5;
    }

    // ---- camera ----
    const fx = Math.sin(s.yaw), fz = Math.cos(s.yaw);
    const mode = camMode.current;
    const speedFrac = Math.min(speed / stats.topSpeed, 1);
    if (mode === 0) {
      tmpPos.set(s.pos.x - fx * 8.4, 4.3, s.pos.z - fz * 8.4);
      tmpLook.set(s.pos.x + fx * 8, 1.3, s.pos.z + fz * 8);
    } else if (mode === 1) {
      tmpPos.set(s.pos.x + fx * 0.65, 1.45, s.pos.z + fz * 0.65);
      tmpLook.set(s.pos.x + fx * 16, 1.4, s.pos.z + fz * 16);
    } else {
      tmpPos.set(s.pos.x - fx * 15, 6.8, s.pos.z - fz * 15);
      tmpLook.set(s.pos.x + fx * 2, 1.1, s.pos.z + fz * 2);
    }
    // speed & skid shake
    const shake = speedFrac * 0.025 + s.skid * 0.14;
    if (shake > 0.001) {
      tmpPos.x += (Math.random() - 0.5) * shake;
      tmpPos.y += (Math.random() - 0.5) * shake * 0.6;
      tmpPos.z += (Math.random() - 0.5) * shake;
    }
    const k = mode === 1 ? 17 : 6.5;
    const a = 1 - Math.exp(-k * dt);
    camera.position.lerp(tmpPos, a);
    camLook.current.lerp(tmpLook, a);
    camera.lookAt(camLook.current);

    const baseFov = mode === 1 ? 75 : mode === 2 ? 50 : 62;
    const targetFov = baseFov + speedFrac * (mode === 2 ? 5 : mode === 1 ? 5 : 12);
    const cam = camera as THREE.PerspectiveCamera;
    if (Math.abs(cam.fov - targetFov) > 0.05) {
      cam.fov += (targetFov - cam.fov) * Math.min(1, 5 * dt);
      cam.updateProjectionMatrix();
    }
  });

  return (
    <>
      <directionalLight
        ref={sunRef}
        castShadow
        intensity={3.2}
        color={"#fff2dc"}
        target={sunTarget}
        shadow-mapSize={[4096, 4096]}
        shadow-bias={-0.0002}
        shadow-normalBias={0.03}
        shadow-radius={4}
        shadow-camera-near={1}
        shadow-camera-far={320}
        shadow-camera-left={-95}
        shadow-camera-right={95}
        shadow-camera-top={95}
        shadow-camera-bottom={-95}
      />
      <primitive object={sunTarget} />

      <group ref={groupRef}>
        <CarModel
          visual={visual}
          wheelRadius={stats.wheelRadius}
          wheelbase={stats.wheelbase}
          bodyRef={bodyRef}
          spinRefs={spinRefs}
          steerRefs={steerRefs}
        />
      </group>

      {/* skid marks */}
      {Array.from({ length: SKID_COUNT }).map((_, i) => (
        <mesh
          key={"sk" + i}
          ref={(el) => {
            skidMesh.current[i] = el;
          }}
          geometry={skidGeo}
          material={skidMats[i]}
          visible={false}
          frustumCulled={false}
        />
      ))}

      {/* tire smoke */}
      {Array.from({ length: SMOKE_COUNT }).map((_, i) => (
        <mesh
          key={"sm" + i}
          ref={(el) => {
            smokeMesh.current[i] = el;
          }}
          geometry={smokeGeo}
          material={smokeMats[i]}
          visible={false}
          frustumCulled={false}
        />
      ))}
    </>
  );
}
