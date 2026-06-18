import CarShowcase from "./CarShowcase";
import { CARS } from "../game/cars";

export default function Menu({ onPlay }: { onPlay: () => void }) {
  const hero = CARS[1];
  return (
    <div className="relative min-h-screen overflow-hidden bg-gradient-to-br from-indigo-950 via-fuchsia-950 to-amber-800 text-white">
      {/* glows */}
      <div className="pointer-events-none absolute -left-32 top-10 h-96 w-96 rounded-full bg-fuchsia-500/30 blur-3xl" />
      <div className="pointer-events-none absolute -right-20 bottom-0 h-[28rem] w-[28rem] rounded-full bg-amber-400/30 blur-3xl" />
      <div className="pointer-events-none absolute left-1/2 top-1/3 h-72 w-72 -translate-x-1/2 rounded-full bg-cyan-400/20 blur-3xl" />

      <div className="relative mx-auto grid min-h-screen max-w-7xl grid-cols-1 items-center gap-8 px-6 py-10 lg:grid-cols-2">
        {/* left */}
        <div>
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/5 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.3em] text-cyan-200 backdrop-blur">
            🏁 Festival Horizon · Édition 2026
          </div>
          <h1 className="text-6xl font-black leading-[0.95] tracking-tight drop-shadow-[0_4px_30px_rgba(0,0,0,0.5)] sm:text-7xl xl:text-8xl">
            APEX
            <br />
            <span className="bg-gradient-to-r from-amber-300 via-fuchsia-400 to-cyan-300 bg-clip-text text-transparent">
              HORIZON
            </span>
          </h1>
          <p className="mt-5 max-w-md text-lg text-white/75">
            Un monde ouvert, une physique de conduite poussée et une flopée de
            bolides. Prends le volant, sors de la piste, et envoie le drift.
          </p>

          <div className="mt-7 flex flex-wrap gap-2">
            {["Monde ouvert", "Physique réaliste", "6 supercars", "Drift & courses"].map((f) => (
              <span key={f} className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-sm text-white/80 backdrop-blur">
                {f}
              </span>
            ))}
          </div>

          <div className="mt-9 flex items-center gap-4">
            <button
              onClick={onPlay}
              className="group relative overflow-hidden rounded-2xl bg-gradient-to-r from-amber-400 to-fuchsia-500 px-10 py-4 text-xl font-black uppercase tracking-wider text-slate-950 shadow-[0_10px_40px_-10px_rgba(245,158,11,0.7)] transition hover:scale-[1.03] active:scale-95"
            >
              ▶ Jouer
            </button>
            <div className="text-sm text-white/60">
              <div className="font-semibold text-white">Clavier / Manette tactile</div>
              <div>WASD · Espace · C · R</div>
            </div>
          </div>
        </div>

        {/* right: hero car */}
        <div className="relative">
          <div className="absolute inset-0 rounded-3xl bg-gradient-to-b from-white/5 to-transparent" />
          <div className="h-[360px] overflow-hidden rounded-3xl border border-white/10 sm:h-[440px]">
            <CarShowcase car={hero} />
          </div>
          <div className="pointer-events-none absolute bottom-4 left-5">
            <div className="text-xs uppercase tracking-widest text-cyan-300">{hero.brand}</div>
            <div className="text-2xl font-black">{hero.name}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
