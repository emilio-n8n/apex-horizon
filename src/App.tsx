import { Suspense, useEffect, useRef, useState, type RefObject } from "react";
import { Canvas } from "@react-three/fiber";
import * as THREE from "three";
import World from "./components/World";
import Track from "./components/Track";
import Scenery from "./components/Scenery";
import PlayerCar from "./components/PlayerCar";
import PostProcessing from "./components/PostProcessing";
import HUD from "./components/HUD";
import Menu from "./components/Menu";
import Garage from "./components/Garage";
import { createControls, type Controls } from "./game/controls";
import { createTelemetry, type Telemetry } from "./game/physics";
import { EngineAudio } from "./game/audio";
import type { CarDef } from "./game/cars";

type Screen = "menu" | "garage" | "playing";

function Game({
  car,
  controls,
  telemetry,
  engine,
  readyRef,
}: {
  car: CarDef;
  controls: RefObject<Controls>;
  telemetry: RefObject<Telemetry>;
  engine: EngineAudio;
  readyRef: RefObject<boolean>;
}) {
  return (
    <Canvas
      shadows="soft"
      dpr={[1, 2]}
      gl={{
        antialias: false,
        powerPreference: "high-performance",
        toneMapping: THREE.NoToneMapping,
        toneMappingExposure: 1.05,
        alpha: false,
        stencil: false,
        depth: true,
      }}
      camera={{ fov: 62, near: 0.1, far: 2200, position: [0, 5, -12] }}
    >
      <Suspense fallback={null}>
        <World />
        <Track />
        <Scenery />
        <PlayerCar car={car} controls={controls} telemetry={telemetry} engine={engine} readyRef={readyRef} />
        <PostProcessing />
      </Suspense>
    </Canvas>
  );
}

export default function App() {
  const [screen, setScreen] = useState<Screen>("menu");
  const [selectedCar, setSelectedCar] = useState<CarDef | null>(null);
  const [countdown, setCountdown] = useState(-1);
  const [muted, setMuted] = useState(false);

  const controls = useRef(createControls());
  const telemetry = useRef(createTelemetry());
  const readyRef = useRef(false);
  const engine = useRef(new EngineAudio());

  useEffect(() => {
    if (screen !== "playing") return;
    readyRef.current = false;
    setCountdown(3);
    const timers: number[] = [];
    timers.push(window.setTimeout(() => setCountdown(2), 1000));
    timers.push(window.setTimeout(() => setCountdown(1), 2000));
    timers.push(window.setTimeout(() => {
      setCountdown(0);
      readyRef.current = true;
    }, 3000));
    timers.push(window.setTimeout(() => setCountdown(-1), 3800));
    return () => timers.forEach((t) => clearTimeout(t));
  }, [screen]);

  const startRace = (car: CarDef) => {
    engine.current.start();
    setSelectedCar(car);
    setScreen("playing");
  };
  const exit = () => {
    engine.current.stop();
    readyRef.current = false;
    setScreen("garage");
  };
  const toggleMute = () => {
    setMuted((m) => {
      engine.current.setMuted(!m);
      return !m;
    });
  };

  if (screen === "menu") return <Menu onPlay={() => setScreen("garage")} />;
  if (screen === "garage") return <Garage onBack={() => setScreen("menu")} onStart={startRace} />;

  return (
    <div className="fixed inset-0 bg-slate-950">
      {selectedCar && (
        <Game
          car={selectedCar}
          controls={controls}
          telemetry={telemetry}
          engine={engine.current}
          readyRef={readyRef}
        />
      )}
      {selectedCar && (
        <HUD
          car={selectedCar}
          telemetry={telemetry}
          controls={controls}
          countdown={countdown}
          muted={muted}
          onToggleMute={toggleMute}
          onExit={exit}
        />
      )}
    </div>
  );
}
