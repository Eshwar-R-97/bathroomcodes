"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { haptic } from "@/lib/haptics";

/**
 * Comic-book sound effects that pop up where you click.
 *
 * - Any element with `data-sfx` triggers one. `data-sfx="FLUSH!"` forces a word,
 *   `data-sfx` with no value picks a random one.
 * - Or call `comicSfx(x, y, word?)` from code.
 */

const WORDS = [
  "POW!", "BAM!", "WHAM!", "KAPOW!", "ZAP!", "BOOM!", "WOW!", "PHAZZAM!",
  "KABLAM!", "SPLOOSH!", "BLAMMO!", "ZOWIE!", "KER-PLUNK!", "WHOOSH!", "BONK!",
  "SPLAT!", "KRAKOOM!", "FWOOSH!", "BLORP!", "HAHAHA!",
];

const PALETTES = [
  { fill: "#39ff14", text: "#ffffff" },
  { fill: "#ff7a1a", text: "#fff36b" },
  { fill: "#7c3aed", text: "#39ff14" },
  { fill: "#fff36b", text: "#ff3db8" },
  { fill: "#ff3db8", text: "#fff36b" },
  { fill: "#c4b5fd", text: "#ffffff" },
];

type Pop = {
  id: number;
  x: number;
  y: number;
  word: string;
  rotate: number;
  size: number;
  clip: string;
  fill: string;
  text: string;
};

const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

/** A jagged star polygon, different every time. */
function starClip() {
  const spikes = 11 + Math.floor(Math.random() * 7);
  const pts: string[] = [];
  for (let i = 0; i < spikes * 2; i++) {
    const a = (i / (spikes * 2)) * Math.PI * 2;
    const r = i % 2 === 0 ? 50 : 30 + Math.random() * 10;
    pts.push(`${(50 + Math.cos(a) * r).toFixed(1)}% ${(50 + Math.sin(a) * r).toFixed(1)}%`);
  }
  return `polygon(${pts.join(",")})`;
}

let nextId = 0;

export function comicSfx(x: number, y: number, word?: string) {
  window.dispatchEvent(new CustomEvent("comic-sfx", { detail: { x, y, word } }));
}

export default function ComicSfx() {
  const [pops, setPops] = useState<Pop[]>([]);

  useEffect(() => {
    const spawn = (x: number, y: number, word?: string) => {
      const make = (dx: number, dy: number, w: string, scale = 1): Pop => {
        const pal = pick(PALETTES);
        const size = (150 + Math.random() * 70) * scale;
        return {
          id: nextId++,
          x: Math.min(Math.max(x + dx, size / 2), window.innerWidth - size / 2),
          y: Math.min(Math.max(y + dy, size / 2), window.innerHeight - size / 2),
          word: w,
          rotate: Math.random() * 36 - 18,
          size,
          clip: starClip(),
          ...pal,
        };
      };
      const batch = [make(0, -40, word || pick(WORDS))];
      // Sometimes a little sidekick burst tags along.
      if (Math.random() < 0.35) {
        batch.push(make((Math.random() < 0.5 ? -1 : 1) * 130, 50, pick(["!!", "!?", "WOW!", "ZAP!"]), 0.55));
      }
      setPops((p) => [...p, ...batch]);
      const ids = new Set(batch.map((b) => b.id));
      setTimeout(() => setPops((p) => p.filter((q) => !ids.has(q.id))), 900);
    };

    const onPointer = (e: PointerEvent) => {
      const el = (e.target as HTMLElement | null)?.closest<HTMLElement>("[data-sfx]");
      if (!el || (el as HTMLButtonElement).disabled) return;
      haptic("tap");
      spawn(e.clientX, e.clientY, el.dataset.sfx || undefined);
    };
    const onCustom = (e: Event) => {
      const { x, y, word } = (e as CustomEvent<{ x: number; y: number; word?: string }>).detail;
      spawn(x, y, word);
    };

    document.addEventListener("pointerdown", onPointer);
    window.addEventListener("comic-sfx", onCustom);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      window.removeEventListener("comic-sfx", onCustom);
    };
  }, []);

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[5000] overflow-hidden">
      <AnimatePresence>
        {pops.map((p) => (
          <motion.div
            key={p.id}
            initial={{ scale: 0, rotate: p.rotate - 40, opacity: 1 }}
            animate={{ scale: 1, rotate: p.rotate, opacity: 1 }}
            exit={{ scale: 1.35, opacity: 0, transition: { duration: 0.2 } }}
            transition={{ type: "spring", stiffness: 520, damping: 14 }}
            className="absolute"
            style={{ left: p.x - p.size / 2, top: p.y - p.size * 0.4, width: p.size, height: p.size * 0.8 }}
          >
            {/* ink outline layer */}
            <div className="absolute -inset-[7px] bg-[var(--ink)]" style={{ clipPath: p.clip }} />
            {/* colored fill with halftone dots */}
            <div className="sfx-fill absolute inset-0" style={{ clipPath: p.clip, backgroundColor: p.fill }} />
            <span
              className="sfx-word absolute inset-0 grid place-items-center text-center"
              style={{ color: p.text, fontSize: p.size * (p.word.length > 7 ? 0.17 : 0.24) }}
            >
              {p.word}
            </span>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
