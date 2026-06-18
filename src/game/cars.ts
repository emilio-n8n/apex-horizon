// Car definitions. Each car feeds a realistic tire/sprung-mass simulation.

export interface CarStats {
  // chassis
  mass: number; // kg
  power: number; // W peak
  mu: number; // peak tire friction coefficient (grip in g)
  wheelbase: number; // m
  a: number; // CG -> front axle (m)
  b: number; // CG -> rear axle (m)
  trackWidth: number; // m
  cgHeight: number; // m
  wheelRadius: number; // m
  wheelInertia: number; // kg·m²
  inertiaYaw: number; // kg·m²
  // aero
  dragCdA: number; // drag coefficient × frontal area
  downforce: number; // downforce coefficient (N at 1 m/s²)
  // drivetrain
  gearRatios: number[];
  reverseRatio: number;
  finalDrive: number;
  drivetrainEff: number;
  drive: "fwd" | "rwd" | "awd";
  // engine
  rpmIdle: number;
  rpmRedline: number;
  rpmPeak: number;
  peakTorque: number; // N·m
  // control
  maxSteer: number; // rad
  steerSpeed: number; // 1/s response
  // derived limits (N)
  brakeForce: number;
  reverseForce: number;
  maxDrive: number;
  topSpeed: number; // m/s
}

export interface CarVisual {
  bodyColor: string;
  accentColor: string;
  glassColor: string;
  length: number;
  width: number;
  height: number;
  rideHeight: number;
  spoiler: boolean;
  shape: "super" | "muscle" | "coupe" | "hyper";
  roofColor?: string;
}

export interface CarDef {
  id: string;
  name: string;
  brand: string;
  carClass: string;
  pIndex: number;
  stats: CarStats;
  visual: CarVisual;
  description: string;
}

interface CarInput {
  mass: number;
  power: number; // W (peak)
  mu: number;
  wheelbase: number;
  weightFront: number; // 0..1 static front load fraction
  trackWidth: number;
  cgHeight: number;
  wheelRadius: number;
  dragCdA: number;
  downforce: number;
  drive: "fwd" | "rwd" | "awd";
  topSpeed: number;
  rpmRedline: number;
}

function buildStats(p: CarInput): CarStats {
  const a = p.wheelbase * (1 - p.weightFront);
  const b = p.wheelbase * p.weightFront;
  const finalDrive = 3.7;
  const redOmega = (p.rpmRedline * 2 * Math.PI) / 60;
  const wheelOmegaTop = p.topSpeed / p.wheelRadius;
  const topGear = redOmega / (wheelOmegaTop * finalDrive);
  const step = 1.42;
  const gearRatios: number[] = [];
  for (let i = 0; i < 6; i++) gearRatios.push(topGear * Math.pow(step, 5 - i));
  const rpmPeak = 0.55 * p.rpmRedline;
  const peakTorque = p.power / ((rpmPeak * 2 * Math.PI) / 60);
  const maxDrive = (peakTorque * gearRatios[0] * finalDrive * 0.9) / p.wheelRadius;
  return {
    mass: p.mass,
    power: p.power,
    mu: p.mu,
    wheelbase: p.wheelbase,
    a,
    b,
    trackWidth: p.trackWidth,
    cgHeight: p.cgHeight,
    wheelRadius: p.wheelRadius,
    wheelInertia: 1.4,
    // Higher polar inertia for stability
    inertiaYaw: (p.mass * (a * a + b * b)) * 0.8,
    dragCdA: p.dragCdA,
    downforce: p.downforce,
    gearRatios,
    reverseRatio: 3.2,
    finalDrive,
    drivetrainEff: 0.9,
    drive: p.drive,
    rpmIdle: 900,
    rpmRedline: p.rpmRedline,
    rpmPeak,
    peakTorque,
    maxSteer: 0.52,
    steerSpeed: 6.5,
    brakeForce: p.mu * p.mass * 9.81 * 1.25,
    reverseForce: 0.45 * maxDrive,
    maxDrive,
    topSpeed: p.topSpeed,
  };
}

export const CARS: CarDef[] = [
  {
    id: "velocita",
    name: "Velocità GT",
    brand: "Maranello",
    carClass: "S",
    pIndex: 724,
    description:
      "Une pure-sang à moteur central central. Vif à l'entrée des virages, V8 hurlant qui monte dans les tours.",
    stats: buildStats({
      mass: 1430, power: 410000, mu: 1.42, wheelbase: 2.65, weightFront: 0.42,
      trackWidth: 1.96, cgHeight: 0.33, wheelRadius: 0.34, dragCdA: 0.8, downforce: 0.95,
      drive: "rwd", topSpeed: 86, rpmRedline: 8600,
    }),
    visual: { bodyColor: "#e11d48", accentColor: "#1d1d1f", glassColor: "#0b1a2a", length: 4.45, width: 1.96, height: 1.16, rideHeight: 0.32, spoiler: true, shape: "super" },
  },
  {
    id: "apex",
    name: "Apex One",
    brand: "Koenig",
    carClass: "S2",
    pIndex: 884,
    description:
      "Brutalité d'hypercar. Bi-turbo furieux, aéro active et une vitesse de pointe sans fin.",
    stats: buildStats({
      mass: 1390, power: 960000, mu: 1.55, wheelbase: 2.7, weightFront: 0.44,
      trackWidth: 2.0, cgHeight: 0.3, wheelRadius: 0.35, dragCdA: 0.78, downforce: 1.4,
      drive: "awd", topSpeed: 96, rpmRedline: 8800,
    }),
    visual: { bodyColor: "#0b0f14", accentColor: "#e11d48", glassColor: "#0a0f14", length: 4.62, width: 2.0, height: 1.1, rideHeight: 0.3, spoiler: true, shape: "hyper" },
  },
  {
    id: "maverick",
    name: "Maverick V8",
    brand: "Detriot",
    carClass: "A",
    pIndex: 658,
    description:
      "Du muscle old-school. Gros V8 paresseux, comportement survireur — fait pour faire chanter les pneus arrière.",
    stats: buildStats({
      mass: 1680, power: 380000, mu: 1.05, wheelbase: 2.86, weightFront: 0.54,
      trackWidth: 1.98, cgHeight: 0.4, wheelRadius: 0.36, dragCdA: 0.92, downforce: 0.25,
      drive: "rwd", topSpeed: 80, rpmRedline: 7200,
    }),
    visual: { bodyColor: "#f59e0b", accentColor: "#111827", glassColor: "#0b0f14", length: 4.92, width: 1.98, height: 1.32, rideHeight: 0.34, spoiler: false, shape: "muscle" },
  },
  {
    id: "strato",
    name: "Strato RS",
    brand: "Aostan",
    carClass: "A",
    pIndex: 702,
    description:
      "Polyvalente d'origine rallye. Adhérence tenace et l'agilité de danser dans chaque épingle.",
    stats: buildStats({
      mass: 1490, power: 350000, mu: 1.5, wheelbase: 2.6, weightFront: 0.58,
      trackWidth: 1.9, cgHeight: 0.38, wheelRadius: 0.36, dragCdA: 0.82, downforce: 0.6,
      drive: "awd", topSpeed: 75, rpmRedline: 7600,
    }),
    visual: { bodyColor: "#2563eb", accentColor: "#f8fafc", glassColor: "#0a0f14", length: 4.3, width: 1.9, height: 1.46, rideHeight: 0.36, spoiler: true, shape: "coupe" },
  },
  {
    id: "cielo",
    name: "Cielo Coupe",
    brand: "Nippon",
    carClass: "B",
    pIndex: 592,
    description:
      "Un coupé sport équilibré et pardonnant. Le premier pas idéal sur la grille du festival.",
    stats: buildStats({
      mass: 1380, power: 270000, mu: 1.25, wheelbase: 2.6, weightFront: 0.55,
      trackWidth: 1.86, cgHeight: 0.36, wheelRadius: 0.34, dragCdA: 0.74, downforce: 0.35,
      drive: "rwd", topSpeed: 73, rpmRedline: 7400,
    }),
    visual: { bodyColor: "#f8fafc", accentColor: "#0ea5e9", glassColor: "#0a0f14", length: 4.5, width: 1.86, height: 1.3, rideHeight: 0.33, spoiler: false, shape: "coupe" },
  },
  {
    id: "tempest",
    name: "Tempest EV",
    brand: "Voltline",
    carClass: "S2",
    pIndex: 856,
    description:
      "Missile tout-électrique. Couple monstrueux instantané et accélération silencieuse et implacable.",
    stats: buildStats({
      mass: 1620, power: 760000, mu: 1.5, wheelbase: 2.75, weightFront: 0.5,
      trackWidth: 2.0, cgHeight: 0.31, wheelRadius: 0.35, dragCdA: 0.72, downforce: 0.9,
      drive: "awd", topSpeed: 90, rpmRedline: 9000,
    }),
    visual: { bodyColor: "#14b8a6", accentColor: "#0f172a", glassColor: "#06231f", length: 4.72, width: 2.0, height: 1.2, rideHeight: 0.31, spoiler: true, shape: "hyper" },
  },
];

export const PAINT_COLORS = [
  "#e11d48", "#2563eb", "#16a34a", "#f59e0b",
  "#0ea5e9", "#7c3aed", "#ec4899", "#0b0f14", "#f8fafc",
];

export function getStatBars(car: CarDef) {
  const clamp = (v: number) => Math.max(8, Math.min(100, Math.round(v)));
  const s = car.stats;
  return {
    speed: clamp((s.topSpeed / 96) * 100),
    accel: clamp((s.power / s.mass / 4) * 100),
    handling: clamp((s.mu / 1.6) * 100),
    braking: clamp(((s.mu - 0.9) / 0.8) * 100),
  };
}
