"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useId, useState } from "react";

/**
 * "The Code Jester" — the site's original mascot.
 * Pass `src` to swap the drawing for your own transparent PNG.
 */

export type Expression = "grin" | "laugh" | "wink" | "shock";

const INK = "#0b0710";

function JesterSvg({ expression, blink }: { expression: Expression; blink: boolean }) {
  const id = useId().replace(/:/g, "");
  const eyeOpen = !blink;
  return (
    <svg viewBox="0 0 220 240" className="h-full w-full overflow-visible" aria-hidden>
      <defs>
        {/* halftone stipple used for shadows */}
        <pattern id={`dots-${id}`} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <circle cx="3.5" cy="3.5" r="1.7" fill={INK} />
        </pattern>
        <clipPath id={`face-${id}`}>
          <ellipse cx="110" cy="138" rx="62" ry="66" />
        </clipPath>
      </defs>

      <g stroke={INK} strokeWidth="5" strokeLinejoin="round" strokeLinecap="round">
        {/* ruff collar */}
        <path
          d="M40 196 L62 182 L70 206 L90 188 L100 214 L112 192 L124 214 L134 188 L152 206 L160 182 L182 196 L170 226 L50 226 Z"
          fill="#39ff14"
        />
        <path d="M50 226 L170 226 L160 236 L60 236 Z" fill="#6d28d9" />

        {/* hat points */}
        <path d="M58 92 C30 70 14 40 6 18 C40 24 66 46 84 74 Z" fill="#6d28d9" />
        <path d="M84 74 C88 40 98 14 110 0 C122 14 132 40 136 74 Z" fill="#39ff14" />
        <path d="M136 74 C154 46 180 24 214 18 C206 40 190 70 162 92 Z" fill="#6d28d9" />
        {/* hat shadow stipple */}
        <path d="M110 0 C122 14 132 40 136 74 L112 74 Z" fill={`url(#dots-${id})`} stroke="none" opacity="0.55" />
        {/* bells */}
        <circle cx="8" cy="18" r="10" fill="#fff36b" />
        <circle cx="110" cy="4" r="10" fill="#fff36b" />
        <circle cx="212" cy="18" r="10" fill="#fff36b" />

        {/* face */}
        <ellipse cx="110" cy="138" rx="62" ry="66" fill="#fdf8ec" />
        {/* cel shadow + stipple on the right of the face */}
        <g clipPath={`url(#face-${id})`} stroke="none">
          <path d="M140 70 C190 110 190 180 130 214 L220 214 L220 70 Z" fill="#c4b5fd" opacity="0.7" />
          <path d="M150 70 C196 115 192 185 140 214 L220 214 L220 70 Z" fill={`url(#dots-${id})`} opacity="0.5" />
        </g>
        <ellipse cx="110" cy="138" rx="62" ry="66" fill="none" />

        {/* zigzag hat band */}
        <path
          d="M46 96 L58 80 L70 96 L82 80 L94 96 L106 80 L118 96 L130 80 L142 96 L154 80 L166 96 L174 88 L170 104 L50 104 L46 96 Z"
          fill="#6d28d9"
        />

        {/* diamond eye paint */}
        <path d="M84 112 L96 132 L84 152 L72 132 Z" fill="#6d28d9" strokeWidth="4" />
        <path d="M136 112 L148 132 L136 152 L124 132 Z" fill="#6d28d9" strokeWidth="4" />

        {/* eyes */}
        {expression === "wink" ? (
          <>
            {eyeOpen ? <ellipse cx="84" cy="132" rx="7" ry="9" fill={INK} /> : <path d="M76 133 Q84 128 92 133" fill="none" />}
            <path d="M128 134 Q136 126 144 134" fill="none" />
          </>
        ) : expression === "laugh" ? (
          <>
            <path d="M76 136 Q84 124 92 136" fill="none" />
            <path d="M128 136 Q136 124 144 136" fill="none" />
          </>
        ) : eyeOpen ? (
          <>
            <ellipse cx="84" cy="132" rx={expression === "shock" ? 9 : 7} ry={expression === "shock" ? 11 : 9} fill={INK} />
            <ellipse cx="136" cy="132" rx={expression === "shock" ? 9 : 7} ry={expression === "shock" ? 11 : 9} fill={INK} />
            <circle cx="87" cy="128" r="2.5" fill="#fff" stroke="none" />
            <circle cx="139" cy="128" r="2.5" fill="#fff" stroke="none" />
          </>
        ) : (
          <>
            <path d="M76 133 Q84 128 92 133" fill="none" />
            <path d="M128 133 Q136 128 144 133" fill="none" />
          </>
        )}

        {/* rosy cheeks */}
        <circle cx="70" cy="160" r="11" fill="#ff7ab8" stroke="none" opacity="0.8" />
        <circle cx="150" cy="160" r="11" fill="#ff7ab8" stroke="none" opacity="0.8" />

        {/* round red nose */}
        <circle cx="110" cy="150" r="10" fill="#ff3d5a" />
        <circle cx="107" cy="147" r="3" fill="#fff" stroke="none" />

        {/* mouth */}
        {expression === "shock" ? (
          <ellipse cx="110" cy="182" rx="12" ry="15" fill={INK} />
        ) : expression === "laugh" ? (
          <>
            <path d="M76 168 Q110 172 144 168 Q138 206 110 208 Q82 206 76 168 Z" fill={INK} />
            <path d="M84 171 Q110 174 136 171 L134 180 Q110 183 86 180 Z" fill="#fff" strokeWidth="3" />
            <path d="M96 198 Q110 188 124 198 Q118 206 110 206 Q102 206 96 198 Z" fill="#ff3d5a" strokeWidth="3" />
          </>
        ) : (
          <>
            <path d="M72 168 Q110 206 148 168 Q110 186 72 168 Z" fill={INK} />
            <path d="M80 171 Q110 184 140 171 L138 176 Q110 188 82 176 Z" fill="#fff" strokeWidth="2.5" />
            <path d="M68 164 Q72 170 76 168" fill="none" strokeWidth="4" />
            <path d="M152 164 Q148 170 144 168" fill="none" strokeWidth="4" />
          </>
        )}
      </g>
    </svg>
  );
}

type BubbleSide = "left" | "right" | "top";

export default function Jester({
  quips,
  expression = "grin",
  side = "right",
  size = 180,
  src,
  className = "",
  peek = false,
  bubbleClassName = "",
}: {
  /** Lines the jester says. Click him to cycle. */
  quips: string[];
  expression?: Expression;
  side?: BubbleSide;
  size?: number;
  /** Optional: use your own image instead of the drawing. */
  src?: string;
  className?: string;
  /** Slide in from below, like he's peeking up from behind something. */
  peek?: boolean;
  bubbleClassName?: string;
}) {
  const reduced = useReducedMotion();
  const [i, setI] = useState(0);
  const [blink, setBlink] = useState(false);
  const [face, setFace] = useState<Expression>(expression);

  // Blink every few seconds
  useEffect(() => {
    if (reduced) return;
    let t: ReturnType<typeof setTimeout>;
    const loop = () => {
      t = setTimeout(() => {
        setBlink(true);
        setTimeout(() => setBlink(false), 140);
        loop();
      }, 2200 + Math.random() * 2600);
    };
    loop();
    return () => clearTimeout(t);
  }, [reduced]);

  const bubblePos =
    side === "right"
      ? "left-[88%] bottom-[62%] origin-bottom-left"
      : side === "left"
        ? "right-[88%] bottom-[62%] origin-bottom-right"
        : "left-1/2 bottom-[96%] -translate-x-1/2 origin-bottom";

  return (
    <motion.div
      className={`relative select-none ${className}`}
      style={{ width: size, height: size * 1.09 }}
      initial={peek ? { y: size * 0.9, opacity: 0 } : { scale: 0, rotate: -20, opacity: 0 }}
      whileInView={peek ? { y: 0, opacity: 1 } : { scale: 1, rotate: 0, opacity: 1 }}
      viewport={{ once: true, amount: 0.3 }}
      transition={{ type: "spring", stiffness: 180, damping: 14 }}
    >
      <motion.button
        type="button"
        aria-label="Poke the jester"
        data-sfx=""
        onClick={() => {
          setI((n) => (n + 1) % quips.length);
          setFace("laugh");
          setTimeout(() => setFace(expression), 900);
        }}
        className="block h-full w-full cursor-pointer"
        animate={reduced ? undefined : { y: [0, -8, 0], rotate: [-2, 2, -2] }}
        transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
        whileHover={reduced ? undefined : { scale: 1.06, rotate: [0, -6, 6, -4, 0], transition: { duration: 0.5 } }}
        whileTap={{ scale: 0.92 }}
      >
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt="" className="h-full w-full object-contain drop-shadow-[6px_6px_0_#0b0710]" />
        ) : (
          <div className="h-full w-full drop-shadow-[6px_6px_0_#0b0710]">
            <JesterSvg expression={face} blink={blink} />
          </div>
        )}
      </motion.button>

      <AnimatePresence mode="wait">
        <motion.div
          key={i}
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0, opacity: 0, transition: { duration: 0.12 } }}
          transition={{ type: "spring", stiffness: 420, damping: 16, delay: 0.1 }}
          className={`jester-bubble jester-bubble-${side} pointer-events-none absolute z-10 w-max max-w-[min(230px,52vw)] ${bubblePos} ${bubbleClassName}`}
        >
          {quips[i]}
        </motion.div>
      </AnimatePresence>
    </motion.div>
  );
}
