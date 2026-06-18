import { useMemo, useState } from "react";
import CarShowcase from "./CarShowcase";
import { CARS, PAINT_COLORS, getStatBars, type CarDef } from "../game/cars";

function StatBar({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div>
      <div className="mb-1 flex justify-between text-xs">
        <span className="uppercase tracking-wider text-white/60">{label}</span>
        <span className="font-bold tabular-nums text-white/80">{value}</span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-white/10">
        <div className="h-full rounded-full" style={{ width: `${value}%`, background: color }} />
      </div>
    </div>
  );
}

export default function Garage({ onBack, onStart }: { onBack: () => void; onStart: (car: CarDef) => void }) {
  const [index, setIndex] = useState(0);
  const [color, setColor] = useState(CARS[0].visual.bodyColor);
  const base = CARS[index];

  const car = useMemo<CarDef>(
    () => ({ ...base, visual: { ...base.visual, bodyColor: color } }),
    [base, color]
  );
  const bars = useMemo(() => getStatBars(base), [base]);

  return (
    <div className="relative min-h-screen overflow-hidden bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 text-white">
      <div className="pointer-events-none absolute left-1/2 top-0 h-80 w-[40rem] -translate-x-1/2 rounded-full bg-cyan-500/10 blur-3xl" />

      {/* top bar */}
      <div className="relative flex items-center justify-between border-b border-white/10 px-6 py-4">
        <button onClick={onBack} className="rounded-xl bg-white/5 px-4 py-2 text-sm font-semibold hover:bg-white/10">
          ← Menu
        </button>
        <h1 className="text-xl font-black uppercase tracking-[0.3em]">Garage</h1>
        <div className="w-20" />
      </div>

      <div className="relative mx-auto grid max-w-7xl grid-cols-1 gap-6 px-6 py-6 lg:grid-cols-[260px_1fr_300px]">
        {/* car list */}
        <div className="flex flex-col gap-2">
          {CARS.map((c, i) => (
            <button
              key={c.id}
              onClick={() => {
                setIndex(i);
                setColor(c.visual.bodyColor);
              }}
              className={`flex items-center gap-3 rounded-xl border p-3 text-left transition ${
                i === index ? "border-cyan-400 bg-cyan-400/10" : "border-white/10 bg-white/5 hover:bg-white/10"
              }`}
            >
              <span className="h-8 w-8 shrink-0 rounded-md" style={{ background: c.visual.bodyColor }} />
              <span className="min-w-0">
                <span className="block truncate text-sm font-bold">{c.name}</span>
                <span className="block text-xs text-white/50">{c.brand}</span>
              </span>
              <span className="ml-auto rounded-md bg-black/40 px-2 py-0.5 text-xs font-bold text-amber-300">{c.carClass}</span>
            </button>
          ))}
        </div>

        {/* showcase */}
        <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-black/30">
          <div className="h-[300px] sm:h-[420px]">
            <CarShowcase car={car} />
          </div>
          <div className="pointer-events-none absolute left-5 top-5">
            <div className="text-xs uppercase tracking-widest text-cyan-300">{base.brand}</div>
            <div className="text-3xl font-black">{base.name}</div>
            <div className="mt-1 inline-block rounded-md bg-amber-400/20 px-2 py-0.5 text-sm font-bold text-amber-300">
              P. {base.pIndex} · Classe {base.carClass}
            </div>
          </div>
        </div>

        {/* details */}
        <div className="flex flex-col gap-5">
          <div className="space-y-3 rounded-2xl border border-white/10 bg-white/5 p-5">
            <StatBar label="Vitesse" value={bars.speed} color="linear-gradient(90deg,#22d3ee,#3b82f6)" />
            <StatBar label="Accélération" value={bars.accel} color="linear-gradient(90deg,#f59e0b,#ef4444)" />
            <StatBar label="Tenue de route" value={bars.handling} color="linear-gradient(90deg,#34d399,#10b981)" />
            <StatBar label="Freinage" value={bars.braking} color="linear-gradient(90deg,#a78bfa,#7c3aed)" />
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
            <div className="mb-3 text-xs font-semibold uppercase tracking-wider text-white/60">Peinture</div>
            <div className="flex flex-wrap gap-2">
              {PAINT_COLORS.map((c) => (
                <button
                  key={c}
                  onClick={() => setColor(c)}
                  className={`h-8 w-8 rounded-full border-2 transition ${color === c ? "border-white scale-110" : "border-white/20"}`}
                  style={{ background: c }}
                />
              ))}
            </div>
          </div>

          <p className="text-sm leading-relaxed text-white/70">{base.description}</p>

          <button
            onClick={() => onStart(car)}
            className="mt-auto rounded-2xl bg-gradient-to-r from-emerald-400 to-cyan-500 px-6 py-4 text-lg font-black uppercase tracking-wider text-slate-950 shadow-[0_10px_40px_-10px_rgba(16,185,129,0.6)] transition hover:scale-[1.02] active:scale-95"
          >
            ▶ Démarrer la course
          </button>
        </div>
      </div>
    </div>
  );
}
