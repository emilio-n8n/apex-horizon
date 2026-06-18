import { useEffect, useRef, useState, type RefObject, type PointerEvent } from "react";
import type { CarDef } from "../game/cars";
import type { Controls } from "../game/controls";
import type { Telemetry } from "../game/physics";
import { TRACK } from "../game/trackData";

function fmt(t: number) {
  if (t < 0) return "--:--.---";
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  const ms = Math.floor((t * 1000) % 1000);
  return `${m}:${String(s).padStart(2, "0")}.${String(ms).padStart(3, "0")}`;
}

interface Props {
  car: CarDef;
  telemetry: RefObject<Telemetry>;
  controls: RefObject<Controls>;
  countdown: number;
  muted: boolean;
  onToggleMute: () => void;
  onExit: () => void;
}

const MAJOR = Array.from({ length: 10 }, (_, i) => i * 40); // 0..360

export default function HUD({ car, telemetry, controls, countdown, muted, onToggleMute, onExit }: Props) {
  const [touch] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches
  );

  const speedRef = useRef<HTMLSpanElement | null>(null);
  const needleRef = useRef<SVGGElement | null>(null);
  const gearRef = useRef<HTMLSpanElement | null>(null);
  const rpmRef = useRef<HTMLDivElement | null>(null);
  const rpmWrapRef = useRef<HTMLDivElement | null>(null);
  const lapRef = useRef<HTMLSpanElement | null>(null);
  const curRef = useRef<HTMLSpanElement | null>(null);
  const bestRef = useRef<HTMLSpanElement | null>(null);
  const driftRef = useRef<HTMLDivElement | null>(null);
  const driftScoreRef = useRef<HTMLSpanElement | null>(null);
  const warnRef = useRef<HTMLDivElement | null>(null);
  const miniRef = useRef<HTMLCanvasElement | null>(null);
  const throttleRef = useRef<HTMLDivElement | null>(null);
  const brakeRef = useRef<HTMLDivElement | null>(null);
  const gforceRef = useRef<HTMLSpanElement | null>(null);
  const gforceBarRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let raf = 0;
    const loop = () => {
      const t = telemetry.current;
      if (speedRef.current) speedRef.current.textContent = String(Math.round(t.speedKmh));
      if (needleRef.current) {
        const a = -130 + (Math.min(t.speedKmh, 360) / 360) * 260;
        needleRef.current.setAttribute("transform", `rotate(${a} 100 100)`);
      }
      if (gearRef.current) {
        gearRef.current.textContent = t.gear === -1 ? "R" : t.gear === 0 ? "N" : String(t.gear);
      }
      if (rpmRef.current && rpmWrapRef.current) {
        const frac = Math.min(t.rpm / t.maxRpm, 1);
        rpmRef.current.style.width = `${frac * 100}%`;
        rpmWrapRef.current.style.opacity = t.gear === 0 && t.speedKmh < 1 ? "0.5" : "1";
        rpmRef.current.style.background =
          t.rpm > 7400 ? "linear-gradient(90deg,#f59e0b,#ef4444)" : "linear-gradient(90deg,#22d3ee,#3b82f6)";
      }
      if (lapRef.current) lapRef.current.textContent = String(t.lap);
      if (curRef.current) curRef.current.textContent = fmt(t.lapTime);
      if (bestRef.current) bestRef.current.textContent = fmt(t.bestLap);
      if (driftRef.current && driftScoreRef.current) {
        const show = t.driftScore > 40;
        driftRef.current.style.opacity = show ? "1" : "0";
        driftScoreRef.current.textContent = String(t.driftScore);
      }
      if (warnRef.current) warnRef.current.style.opacity = t.offTrack ? "1" : "0";
      if (throttleRef.current) throttleRef.current.style.height = `${Math.round(t.throttle * 100)}%`;
      if (brakeRef.current) brakeRef.current.style.height = `${Math.round(t.brake * 100)}%`;
      if (gforceRef.current) gforceRef.current.textContent = t.gforce.toFixed(1);
      if (gforceBarRef.current) {
        const pct = Math.min(t.gforce / 2.2, 1) * 100;
        gforceBarRef.current.style.width = `${pct}%`;
        gforceBarRef.current.style.background = t.gforce > 1.2 ? "linear-gradient(90deg,#f59e0b,#ef4444)" : "linear-gradient(90deg,#34d399,#22d3ee)";
      }

      // minimap
      const cv = miniRef.current;
      if (cv) {
        const ctx = cv.getContext("2d")!;
        const W = cv.width, H = cv.height;
        const b = TRACK.bounds;
        const rangeX = b.maxX - b.minX;
        const rangeZ = b.maxZ - b.minZ;
        const pad = 12;
        const sc = Math.min((W - pad * 2) / rangeX, (H - pad * 2) / rangeZ);
        const ox = (W - rangeX * sc) / 2;
        const oy = (H - rangeZ * sc) / 2;
        const mx = (x: number) => ox + (x - b.minX) * sc;
        const my = (z: number) => oy + (z - b.minZ) * sc;
        ctx.clearRect(0, 0, W, H);
        ctx.strokeStyle = "rgba(255,255,255,0.28)";
        ctx.lineWidth = 6;
        ctx.lineJoin = "round";
        ctx.beginPath();
        TRACK.mini.forEach((p, i) => {
          const x = mx(p.x), y = my(p.z);
          i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        });
        ctx.closePath();
        ctx.stroke();
        ctx.strokeStyle = "rgba(34,211,238,0.9)";
        ctx.lineWidth = 2;
        ctx.stroke();
        TRACK.checkpoints.forEach((cp, i) => {
          ctx.fillStyle = i === t.nextCp ? "#f59e0b" : "rgba(255,255,255,0.35)";
          ctx.beginPath();
          ctx.arc(mx(cp.pos.x), my(cp.pos.z), i === t.nextCp ? 3.2 : 2, 0, Math.PI * 2);
          ctx.fill();
        });
        const px = mx(t.posX), py = my(t.posZ);
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(-t.yaw);
        ctx.fillStyle = "#22d3ee";
        ctx.strokeStyle = "#0b1220";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, 6);
        ctx.lineTo(4, -5);
        ctx.lineTo(0, -2);
        ctx.lineTo(-4, -5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [telemetry]);

  const hold = (key: keyof Controls, v: number) => ({
    onPointerDown: (e: PointerEvent) => {
      e.preventDefault();
      controls.current[key] = v;
    },
    onPointerUp: () => (controls.current[key] = 0),
    onPointerLeave: () => (controls.current[key] = 0),
    onPointerCancel: () => (controls.current[key] = 0),
  });

  return (
    <div className="pointer-events-none absolute inset-0 select-none font-sans text-white">
      {/* top bar */}
      <div className="absolute left-0 right-0 top-0 flex items-center justify-between p-4">
        <div className="pointer-events-auto rounded-xl bg-black/35 px-4 py-2 backdrop-blur-md">
          <div className="text-[10px] uppercase tracking-[0.25em] text-cyan-300">{car.brand}</div>
          <div className="text-lg font-bold leading-tight">{car.name}</div>
        </div>
        <div className="flex gap-2">
          <button
            onClick={onToggleMute}
            className="pointer-events-auto flex h-10 w-10 items-center justify-center rounded-xl bg-black/35 text-lg backdrop-blur-md hover:bg-black/55"
          >
            {muted ? "🔇" : "🔊"}
          </button>
          <button
            onClick={onExit}
            className="pointer-events-auto rounded-xl bg-black/35 px-4 text-sm font-semibold backdrop-blur-md hover:bg-black/55"
          >
            ✕ Quitter
          </button>
        </div>
      </div>

      {/* lap panel */}
      <div className="absolute right-4 top-20 rounded-xl bg-black/35 px-4 py-3 text-right backdrop-blur-md">
        <div className="text-[10px] uppercase tracking-widest text-white/60">Tour</div>
        <div className="text-2xl font-bold">
          <span ref={lapRef}>1</span>
          <span className="text-sm text-white/50"> / ∞</span>
        </div>
        <div className="mt-1 text-sm tabular-nums">
          <span className="text-white/50">Actuel </span>
          <span ref={curRef} className="font-semibold text-cyan-300">--:--.---</span>
        </div>
        <div className="text-sm tabular-nums">
          <span className="text-white/50">Meilleur </span>
          <span ref={bestRef} className="font-semibold text-amber-300">--:--.---</span>
        </div>
        {/* g-force */}
        <div className="mt-3 border-t border-white/10 pt-2 text-left">
          <div className="flex items-center justify-between text-[10px] uppercase tracking-widest text-white/50">
            <span>G-Force</span>
            <span className="font-bold text-white"><span ref={gforceRef}>0.0</span> g</span>
          </div>
          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
            <div ref={gforceBarRef} className="h-full w-0 rounded-full" style={{ background: "linear-gradient(90deg,#34d399,#22d3ee)" }} />
          </div>
        </div>
      </div>

      {/* minimap */}
      <div className="absolute bottom-4 left-4 rounded-xl bg-black/35 p-2 backdrop-blur-md">
        <canvas ref={miniRef} width={150} height={150} className="rounded-lg" />
      </div>

      {/* drift badge */}
      <div
        ref={driftRef}
        className="absolute left-1/2 top-24 -translate-x-1/2 rounded-full bg-fuchsia-600/80 px-5 py-2 text-center opacity-0 transition-opacity"
      >
        <div className="text-[10px] font-bold uppercase tracking-widest">Drift</div>
        <div className="text-xl font-black tabular-nums">
          +<span ref={driftScoreRef}>0</span>
        </div>
      </div>

      {/* off-track warning */}
      <div
        ref={warnRef}
        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-xl bg-red-600/80 px-6 py-2 text-lg font-bold uppercase tracking-widest opacity-0 transition-opacity"
      >
        ⚠ Hors piste
      </div>

      {/* speedometer */}
      <div className="absolute bottom-4 right-4 flex flex-col items-center">
        <svg viewBox="0 0 200 200" className="h-44 w-44 drop-shadow-[0_4px_20px_rgba(0,0,0,0.6)]">
          <circle cx="100" cy="100" r="92" fill="rgba(8,12,20,0.72)" stroke="rgba(255,255,255,0.12)" strokeWidth="2" />
          {MAJOR.map((kmh) => {
            const a = -130 + (kmh / 360) * 260;
            const r = (a * Math.PI) / 180;
            const x1 = 100 + Math.sin(r) * 78;
            const y1 = 100 - Math.cos(r) * 78;
            const x2 = 100 + Math.sin(r) * 88;
            const y2 = 100 - Math.cos(r) * 88;
            return (
              <line key={kmh} x1={x1} y1={y1} x2={x2} y2={y2} stroke={kmh >= 280 ? "#ef4444" : "#cbd5e1"} strokeWidth="2.5" />
            );
          })}
          <g ref={needleRef} transform="rotate(-130 100 100)">
            <line x1="100" y1="100" x2="100" y2="28" stroke="#22d3ee" strokeWidth="3" strokeLinecap="round" />
            <circle cx="100" cy="100" r="6" fill="#22d3ee" />
          </g>
        </svg>
        <div className="-mt-16 flex items-end gap-1">
          <span ref={speedRef} className="text-5xl font-black tabular-nums leading-none">0</span>
          <span className="mb-1 text-xs font-semibold text-white/60">KM/H</span>
        </div>
        <div className="mt-1 flex items-center gap-2">
          <span className="text-3xl font-black text-amber-300">
            <span ref={gearRef}>N</span>
          </span>
        </div>
        <div ref={rpmWrapRef} className="mt-1 h-2 w-36 overflow-hidden rounded-full bg-white/10">
          <div ref={rpmRef} className="h-full w-0 rounded-full" style={{ background: "linear-gradient(90deg,#22d3ee,#3b82f6)" }} />
        </div>
      </div>

      {/* pedals */}
      <div className="absolute bottom-44 right-6 flex items-end gap-2">
        <div className="flex h-20 w-5 flex-col-reverse overflow-hidden rounded-md bg-white/10">
          <div ref={brakeRef} className="w-full rounded-md bg-gradient-to-t from-red-500 to-rose-400" style={{ height: "0%" }} />
        </div>
        <div className="flex h-20 w-5 flex-col-reverse overflow-hidden rounded-md bg-white/10">
          <div ref={throttleRef} className="w-full rounded-md bg-gradient-to-t from-emerald-500 to-teal-300" style={{ height: "0%" }} />
        </div>
      </div>

      {/* controls hint (desktop) */}
      {!touch && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-xl bg-black/30 px-4 py-2 text-center text-xs text-white/70 backdrop-blur-md">
          <span className="font-semibold text-white">WASD / Flèches</span> conduire ·
          <span className="font-semibold text-white"> Espace</span> frein à main ·
          <span className="font-semibold text-white"> C</span> caméra ·
          <span className="font-semibold text-white"> R</span> reset
        </div>
      )}

      {/* countdown */}
      {countdown >= 0 && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div
            key={countdown}
            className="animate-[pop_0.6s_ease-out] text-8xl font-black drop-shadow-[0_4px_30px_rgba(0,0,0,0.7)]"
            style={{ color: countdown === 0 ? "#4ade80" : "#fff" }}
          >
            {countdown === 0 ? "GO !" : countdown}
          </div>
        </div>
      )}

      {/* touch controls */}
      {touch && (
        <>
          <div className="absolute bottom-6 left-4 flex gap-3">
            <button {...hold("left", 1)} className="pointer-events-auto flex h-20 w-20 items-center justify-center rounded-2xl bg-white/15 text-3xl backdrop-blur-md active:bg-white/35">◀</button>
            <button {...hold("right", 1)} className="pointer-events-auto flex h-20 w-20 items-center justify-center rounded-2xl bg-white/15 text-3xl backdrop-blur-md active:bg-white/35">▶</button>
          </div>
          <div className="absolute bottom-6 right-4 flex items-end gap-3">
            <button {...hold("handbrake", 1)} className="pointer-events-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-fuchsia-500/40 text-xs font-bold backdrop-blur-md active:bg-fuchsia-500/70">FREIN<br/>MAIN</button>
            <button {...hold("brake", 1)} className="pointer-events-auto flex h-20 w-20 items-center justify-center rounded-2xl bg-red-500/40 text-2xl backdrop-blur-md active:bg-red-500/70">▼</button>
            <button {...hold("throttle", 1)} className="pointer-events-auto flex h-24 w-24 items-center justify-center rounded-2xl bg-emerald-500/50 text-3xl backdrop-blur-md active:bg-emerald-500/80">▲</button>
          </div>
        </>
      )}
    </div>
  );
}
