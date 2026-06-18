import * as THREE from "three";
import type { CarStats } from "./cars";
import type { Controls } from "./controls";

const G = 9.81;
const RHO = 1.225;

// Pacejka "magic formula" lateral params (Peak grip around ~12° for stability)
const LAT_B = 10;
const LAT_C = 1.3;
const LAT_E = 0.97;

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);

export interface CarPhysicsState {
  pos: THREE.Vector3;
  vel: THREE.Vector3; // world-space (XZ)
  yaw: number; // heading (rad)
  yawRate: number; // rad/s
  steer: number; // smoothed steer input -1..1
  steerAngle: number; // actual front steer (rad)
  vLong: number; // forward speed (m/s)
  vLat: number; // lateral speed (m/s, +right)
  wheelSpin: number; // accumulated wheel rotation (rad) for visuals
  engineRpm: number;
  gear: number; // -1 reverse, 0 neutral, 1..n
  slipRatio: number; // for smoke/audio (-1..1 ish)
  skid: number; // 0..1 overall skid intensity
  driftAngle: number; // rad
  bodyPitch: number;
  bodyRoll: number;
  lastALong: number;
  lastALat: number;
}

const _f = new THREE.Vector3();
const _r = new THREE.Vector3();

export function createCarState(start: THREE.Vector3, yaw = 0): CarPhysicsState {
  return {
    pos: start.clone(),
    vel: new THREE.Vector3(),
    yaw,
    yawRate: 0,
    steer: 0,
    steerAngle: 0,
    vLong: 0,
    vLat: 0,
    wheelSpin: 0,
    engineRpm: 900,
    gear: 1,
    slipRatio: 0,
    skid: 0,
    driftAngle: 0,
    bodyPitch: 0,
    bodyRoll: 0,
    lastALong: 0,
    lastALat: 0,
  };
}

export function resetCar(s: CarPhysicsState, pos: THREE.Vector3, yaw: number) {
  s.pos.copy(pos);
  s.vel.set(0, 0, 0);
  s.yaw = yaw;
  s.yawRate = 0;
  s.steer = 0;
  s.steerAngle = 0;
  s.vLong = 0;
  s.vLat = 0;
  s.engineRpm = 900;
  s.gear = 1;
  s.slipRatio = 0;
  s.skid = 0;
  s.driftAngle = 0;
  s.bodyPitch = 0;
  s.bodyRoll = 0;
  s.lastALong = 0;
  s.lastALat = 0;
}

// Lateral tire force from slip angle (rad). D = peak force (N).
function lateralForce(slipAngle: number, peak: number) {
  const B = LAT_B * slipAngle;
  return -peak * Math.sin(LAT_C * Math.atan(B - LAT_E * (B - Math.atan(B))));
}

// Engine torque (N·m) vs rpm using a smooth curve peaking near 0.55× redline.
function engineTorque(stats: CarStats, rpm: number) {
  const r = clamp(rpm / stats.rpmRedline, 0.1, 1.08);
  const shape = clamp(1 - Math.pow((r - 0.55) / 0.52, 2), 0.28, 1);
  return stats.peakTorque * shape;
}

/** One physics step. */
export function stepCar(s: CarPhysicsState, stats: CarStats, c: Controls, dt: number) {
  dt = Math.min(dt, 0.033);
  if (!isFinite(s.vel.x) || !isFinite(s.pos.x) || !isFinite(s.yaw)) {
    s.vel.set(0, 0, 0);
    s.yawRate = 0;
    if (!isFinite(s.yaw)) s.yaw = 0;
  }
  const m = stats.mass;

  // basis vectors
  const sy = Math.sin(s.yaw);
  const cy = Math.cos(s.yaw);
  _f.set(sy, 0, cy); // forward
  _r.set(cy, 0, -sy); // right
  let u = s.vel.dot(_f); // longitudinal
  let v = s.vel.dot(_r); // lateral
  const speed = Math.hypot(u, v);

  // ---- steering (speed sensitive) ----
  // Input is now pre-smoothed in controls.ts for keyboard, 
  // we just apply speed-sensitivity to the steering ratio here.
  const inputSteer = c.right - c.left;
  s.steer = inputSteer; 
  const speedFrac = Math.min(speed / stats.topSpeed, 1);
  // Reduce steering lock at high speeds to maintain stability
  s.steerAngle = s.steer * stats.maxSteer * (1 - speedFrac * 0.75);

  const a = stats.a;
  const b = stats.b;

  // ---- vertical loads (static + longitudinal transfer + downforce) ----
  const statFront = (m * G * b) / stats.wheelbase;
  const statRear = (m * G * a) / stats.wheelbase;
  const dFlong = (m * s.lastALong * stats.cgHeight) / stats.wheelbase; // front<->rear transfer
  let loadFront = clamp(statFront - dFlong, statFront * 0.25, statFront * 2.2);
  let loadRear = clamp(statRear + dFlong, statRear * 0.25, statRear * 2.2);
  const df = stats.downforce * u * u; // total downforce (N)
  const gripFront = stats.mu * loadFront * Math.pow(loadFront / statFront, -0.12) + stats.mu * 0.5 * df * 0.9;
  const gripRear = stats.mu * loadRear * Math.pow(loadRear / statRear, -0.12) + stats.mu * 0.5 * df * 0.9;

  // ---- slip angles (bicycle model) ----
  const denom = Math.max(Math.abs(u), 3);
  const aF = Math.atan2(v + a * s.yawRate, denom) - s.steerAngle;
  const aR = Math.atan2(v - b * s.yawRate, denom);
  let FyF = lateralForce(aF, gripFront);
  let FyR = lateralForce(aR, gripRear);

  // ---- longitudinal demand (engine / brake / reverse) ----
  const rpm = s.engineRpm;
  const ratio = s.gear === -1 ? stats.reverseRatio : s.gear > 0 ? stats.gearRatios[s.gear - 1] : 0;
  let driveDemand = 0;
  if (c.throttle > 0 && s.gear >= 0 && u > -1) {
    driveDemand += (engineTorque(stats, rpm) * c.throttle * ratio * stats.finalDrive * stats.drivetrainEff) / stats.wheelRadius;
  }
  if (c.brake > 0) {
    if (u > 0.5) driveDemand -= c.brake * stats.brakeForce;
    else driveDemand -= c.brake * stats.reverseForce; // reverse
  }
  // engine braking when coasting
  if (c.throttle === 0 && c.brake === 0 && Math.abs(u) > 1) {
    driveDemand -= (0.05 * m * G * Math.sign(u));
  }

  // distribute longitudinal demand front/rear
  let dFront = 0;
  let dRear = 0;
  if (driveDemand >= 0) {
    if (stats.drive === "rwd") dRear = driveDemand;
    else if (stats.drive === "fwd") dFront = driveDemand;
    else {
      dFront = driveDemand * 0.4;
      dRear = driveDemand * 0.6;
    }
  } else {
    dFront = driveDemand * 0.62; // brake bias to front
    dRear = driveDemand * 0.38;
  }

  // ---- combined slip: friction circle per axle ----
  const combine = (demand: number, peak: number) => {
    const Fx = clamp(demand, -peak, peak);
    const latCap = Math.sqrt(Math.max(0, peak * peak - Fx * Fx));
    return { Fx, latCap };
  };
  const cF = combine(dFront, gripFront);
  const cR = combine(dRear, gripRear);
  FyF = clamp(FyF, -cF.latCap, cF.latCap);
  FyR = clamp(FyR, -cR.latCap, cR.latCap);

  let Fx = cF.Fx + cR.Fx;
  // aero drag + rolling resistance
  Fx -= 0.5 * RHO * stats.dragCdA * u * Math.abs(u);
  if (Math.abs(u) > 0.05) Fx -= (0.012 * m * G + 0.0004 * Math.abs(u) * m * G) * Math.sign(u);

  const Fy = FyF * Math.cos(s.steerAngle) + FyR;

  // ---- accelerations ----
  const aLong = Fx / m;
  const aLat = Fy / m;

  // ---- yaw dynamics from tire forces ----
  // Corrected Bicycle Model: Front force * a - Rear force * b
  // FyF and FyR are defined as opposing slip, so we align signs for torque.
  const yawMoment = (FyF * Math.cos(s.steerAngle) * a) - (FyR * b);
  
  // Higher damping + rotational inertia make the car feel stable in a straight line
  let yawDamping = s.yawRate * (2.5 + speed * 0.12); 
  let yawAccel = (yawMoment / (stats.inertiaYaw * 1.5)) - yawDamping;
  
  yawAccel = clamp(yawAccel, -35, 35);
  s.yawRate += yawAccel * dt;
  s.yaw += s.yawRate * dt;

  // ---- integrate velocity / position in the new heading ----
  const sy2 = Math.sin(s.yaw);
  const cy2 = Math.cos(s.yaw);
  s.vel.x += (sy2 * aLong + cy2 * aLat) * dt;
  s.vel.z += (cy2 * aLong - sy2 * aLat) * dt;
  // safety: keep lateral velocity sane
  if (speed > 2) {
    const maxV = speed * 1.05;
    const vmag = Math.hypot(s.vel.x, s.vel.z);
    if (vmag > maxV * 1.5) s.vel.multiplyScalar((maxV * 1.5) / vmag);
  }
  s.pos.x += s.vel.x * dt;
  s.pos.z += s.vel.z * dt;

  // safety: guard against NaN or runaway velocity
  const vmag = Math.hypot(s.vel.x, s.vel.z);
  if (!isFinite(vmag)) {
    s.vel.set(0, 0, 0);
  } else if (vmag > stats.topSpeed * 1.3) {
    s.vel.multiplyScalar((stats.topSpeed * 1.3) / vmag);
  }

  // recompute local velocities
  _f.set(sy2, 0, cy2);
  _r.set(cy2, 0, -sy2);
  u = s.vel.dot(_f);
  v = s.vel.dot(_r);
  s.vLong = u;
  s.vLat = v;

  // ---- gear selection (automatic) ----
  const wheelOmega = Math.max(u, 0) / stats.wheelRadius;
  let gear = s.gear;
  if (c.brake > 0 && u < 2) {
    gear = -1;
  } else if (c.throttle > 0 || u > 1.5) {
    if (gear <= 0) gear = 1;
    const gR = stats.gearRatios[gear - 1];
    const gRpm = (wheelOmega * gR * stats.finalDrive * 60) / (2 * Math.PI);
    if (gRpm > stats.rpmRedline * 0.9 && gear < stats.gearRatios.length) gear++;
    else if (gRpm < stats.rpmRedline * 0.42 && gear > 1) gear--;
  } else if (Math.abs(u) < 1.2) {
    gear = 0;
  }
  s.gear = gear;

  // ---- engine rpm ----
  const gRatio = gear === -1 ? stats.reverseRatio : gear > 0 ? stats.gearRatios[gear - 1] : 0;
  const driveOmega = (gear < 0 ? Math.min(u, 0) : Math.max(u, 0)) / stats.wheelRadius;
  let engRpm = Math.abs(driveOmega) * gRatio * stats.finalDrive * (60 / (2 * Math.PI));
  engRpm = clamp(engRpm, stats.rpmIdle, stats.rpmRedline * 1.06);
  if (gear === 0) engRpm = stats.rpmIdle + c.throttle * (stats.rpmRedline - stats.rpmIdle) * 0.55;
  s.engineRpm = engRpm;

  // ---- skid / slip for effects ----
  const drivenGrip = stats.drive === "fwd" ? gripFront : stats.drive === "rwd" ? gripRear : gripFront + gripRear;
  let skid = 0;
  if (driveDemand > drivenGrip) skid = Math.min(1, (driveDemand - drivenGrip) / drivenGrip);
  if (c.brake > 0 && u > 0.5) {
    const bg = gripFront + gripRear;
    const excess = c.brake * stats.brakeForce - bg;
    if (excess > 0) skid = Math.max(skid, Math.min(1, excess / bg));
  }
  const latSkid = Math.max(0, (Math.abs(aF) - 0.16) / 0.32, (Math.abs(aR) - 0.16) / 0.32);
  skid = Math.min(1, Math.max(skid, latSkid));
  s.skid = skid;
  s.slipRatio = clamp((skid * 0.35 * Math.sign(driveDemand || 1) + (c.brake > 0 && u > 0.5 ? -skid * 0.2 : 0)), -1, 1);

  // ---- visuals ----
  s.wheelSpin += (u / stats.wheelRadius) * dt + skid * 8 * dt;
  s.driftAngle = Math.atan2(v, Math.abs(u) + 1);
  const tp = clamp(aLong * 0.0035, -0.07, 0.07);
  const tr = clamp(aLat * 0.0055, -0.09, 0.09);
  const k = Math.min(1, 9 * dt);
  s.bodyPitch += (tp - s.bodyPitch) * k;
  s.bodyRoll += (tr - s.bodyRoll) * k;
  s.lastALong = aLong;
  s.lastALat = aLat;
}

export interface Telemetry {
  speedKmh: number;
  rpm: number;
  gear: number;
  maxRpm: number;
  driftDeg: number;
  driftScore: number;
  drifting: boolean;
  gforce: number;
  lap: number;
  lapTime: number;
  bestLap: number;
  nextCp: number;
  cpCount: number;
  offTrack: boolean;
  posX: number;
  posZ: number;
  yaw: number;
  throttle: number;
  brake: number;
  skid: number;
}

export function createTelemetry(): Telemetry {
  return {
    speedKmh: 0,
    rpm: 900,
    gear: 1,
    maxRpm: 9000,
    driftDeg: 0,
    driftScore: 0,
    drifting: false,
    gforce: 0,
    lap: 1,
    lapTime: 0,
    bestLap: -1,
    nextCp: 1,
    cpCount: 10,
    offTrack: false,
    posX: 0,
    posZ: 0,
    yaw: 0,
    throttle: 0,
    brake: 0,
    skid: 0,
  };
}
