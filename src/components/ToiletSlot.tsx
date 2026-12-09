"use client";

import dynamic from "next/dynamic";
import { useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { comicSfx } from "./ComicSfx";

// Code-split: three.js is only downloaded if the slot actually has room.
const ToiletScene = dynamic(() => import("./ToiletScene"), { ssr: false });

const MIN_WIDTH = 260;
const HEIGHT = 240;
/** The panel needs this much height for the toilet *and* the rest of its content. */
const MIN_PANEL_HEIGHT = 620;

/**
 * Shows the 3D toilet only when it fits. If the panel is too small
 * (phones, tablets, short windows) the scene is unmounted, freeing its WebGL context.
 */
export default function ToiletSlot() {
  const ref = useRef<HTMLDivElement>(null);
  const [fits, setFits] = useState(false);
  const reduced = useReducedMotion() ?? false;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const panel = el.closest("aside") ?? document.documentElement;
    const check = () => setFits(el.clientWidth >= MIN_WIDTH && panel.clientHeight >= MIN_PANEL_HEIGHT);
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    ro.observe(panel);
    return () => ro.disconnect();
  }, []);

  return (
    <div ref={ref} className="w-full" style={{ height: fits ? HEIGHT : 0 }}>
      {fits && (
        <ToiletScene
          reduced={reduced}
          onFlush={() => {
            const r = ref.current?.getBoundingClientRect();
            if (r) comicSfx(r.left + r.width / 2, r.top + r.height / 3, "FLUSSSH!");
          }}
        />
      )}
    </div>
  );
}
