import { useEffect, type RefObject } from "react";

export interface Controls {
  throttle: number; // 0..1
  brake: number; // 0..1
  left: number; // 0..1
  right: number; // 0..1
  handbrake: number; // 0..1
}

export function createControls(): Controls {
  return { throttle: 0, brake: 0, left: 0, right: 0, handbrake: 0 };
}

const KEY_MAP: Record<string, Partial<Record<keyof Controls, number>>> = {
  ArrowUp: { throttle: 1 },
  KeyW: { throttle: 1 },
  ArrowDown: { brake: 1 },
  KeyS: { brake: 1 },
  ArrowLeft: { left: 1 },
  KeyA: { left: 1 },
  ArrowRight: { right: 1 },
  KeyD: { right: 1 },
  Space: { handbrake: 1 },
};

export function useKeyboard(
  controls: RefObject<Controls>,
  onReset: () => void,
  onCamera: () => void
) {
  useEffect(() => {
    const blocked = new Set([
      "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space",
    ]);

    // Internal state to handle digital-to-analog smoothing for keyboard
    const target = { throttle: 0, brake: 0, left: 0, right: 0, handbrake: 0 };

    const down = (e: KeyboardEvent) => {
      const m = KEY_MAP[e.code];
      if (m) {
        for (const k in m) (target as any)[k] = (m as any)[k];
        if (blocked.has(e.code)) e.preventDefault();
      }
      if (e.code === "KeyR") onReset();
      if (e.code === "KeyC") onCamera();
    };
    const up = (e: KeyboardEvent) => {
      const m = KEY_MAP[e.code];
      if (m) {
        for (const k in m) (target as any)[k] = 0;
      }
    };

    let raf: number;
    const update = () => {
      const c = controls.current;
      if (c) {
        const lerp = (cur: number, tar: number, spd: number) => cur + (tar - cur) * spd;
        // Smooth steering to avoid "flic" effect on keyboard
        c.left = lerp(c.left, target.left, 0.2);
        c.right = lerp(c.right, target.right, 0.2);
        c.throttle = lerp(c.throttle, target.throttle, 0.15);
        c.brake = lerp(c.brake, target.brake, 0.3);
        c.handbrake = target.handbrake;
      }
      raf = requestAnimationFrame(update);
    };
    raf = requestAnimationFrame(update);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    const blur = () => {
      target.throttle = target.brake = target.left = target.right = target.handbrake = 0;
    };
    window.addEventListener("blur", blur);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
    };
  }, [controls, onReset, onCamera]);
}
