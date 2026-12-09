"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { haptic } from "@/lib/haptics";
import { comicSfx } from "./ComicSfx";

/**
 * Floating bathroom buddies: original cartoon poop, toilet, TP roll and plunger
 * with googly eyes that follow the cursor. Click one to make it talk.
 */

const INK = "#0b0710";

/** Googly eye: pupil follows --lx/--ly set on the buddy's root element. */
function Eye({ cx, cy, r }: { cx: number; cy: number; r: number }) {
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} fill="#fff" stroke={INK} strokeWidth="3" />
      <circle
        cx={cx}
        cy={cy}
        r={r * 0.48}
        fill={INK}
        style={{
          transform: `translate(calc(var(--lx, 0) * ${r * 0.42}px), calc(var(--ly, 0) * ${r * 0.42}px))`,
          transition: "transform 0.08s linear",
        }}
      />
      <circle cx={cx - r * 0.25} cy={cy - r * 0.3} r={r * 0.16} fill="#fff" style={{
        transform: `translate(calc(var(--lx, 0) * ${r * 0.42}px), calc(var(--ly, 0) * ${r * 0.42}px))`,
        transition: "transform 0.08s linear",
      }} />
    </g>
  );
}

function Poop() {
  return (
    <svg viewBox="0 0 100 100" className="h-full w-full overflow-visible">
      {/* stink lines */}
      <g stroke="#39ff14" strokeWidth="3.5" fill="none" strokeLinecap="round">
        <path d="M22 18 q-6 -8 0 -14" />
        <path d="M78 16 q6 -8 0 -14" />
      </g>
      <g stroke={INK} strokeWidth="4" strokeLinejoin="round">
        <ellipse cx="50" cy="82" rx="42" ry="14" fill="#8a4b22" />
        <ellipse cx="50" cy="62" rx="33" ry="13" fill="#a35d2c" />
        <ellipse cx="50" cy="44" rx="23" ry="11" fill="#b8703a" />
        <path d="M44 34 Q52 14 60 10 Q58 26 62 34 Z" fill="#c98247" />
      </g>
      {/* shine */}
      <path d="M30 78 q8 -6 18 -4" stroke="#e7a36b" strokeWidth="3" fill="none" strokeLinecap="round" />
      <Eye cx={39} cy={58} r={9} />
      <Eye cx={61} cy={58} r={9} />
      <circle cx="26" cy="80" r="5" fill="#ff7ab8" opacity="0.8" />
      <circle cx="74" cy="80" r="5" fill="#ff7ab8" opacity="0.8" />
      <path d="M34 76 Q50 94 66 76 Q50 84 34 76 Z" fill={INK} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <path d="M44 84 Q50 90 56 84 Q50 86 44 84 Z" fill="#ff3d5a" />
    </svg>
  );
}

function Toilet() {
  return (
    <svg viewBox="0 0 100 100" className="h-full w-full overflow-visible">
      <g stroke={INK} strokeWidth="4" strokeLinejoin="round">
        <rect x="22" y="6" width="56" height="34" rx="8" fill="#f5f0ff" />
        <rect x="18" y="2" width="64" height="9" rx="4" fill="#6d28d9" />
        <path d="M30 70 L36 96 L64 96 L70 70 Z" fill="#e9e4f5" />
        <ellipse cx="50" cy="58" rx="38" ry="16" fill="#f5f0ff" />
        <ellipse cx="50" cy="56" rx="30" ry="10" fill="#6d28d9" />
        <ellipse cx="50" cy="56" rx="20" ry="5.5" fill="#39ff14" />
      </g>
      <rect x="28" y="14" width="10" height="4" rx="2" fill="#39ff14" stroke={INK} strokeWidth="2.5" />
      <Eye cx={40} cy={27} r={8} />
      <Eye cx={60} cy={27} r={8} />
      {/* grin across the bowl front */}
      <path d="M30 70 Q50 84 70 70" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" />
      <path d="M40 74 L40 79 M50 76 L50 81 M60 74 L60 79" stroke={INK} strokeWidth="2.5" />
    </svg>
  );
}

function Paper() {
  return (
    <svg viewBox="0 0 100 100" className="h-full w-full overflow-visible">
      <g stroke={INK} strokeWidth="4" strokeLinejoin="round">
        {/* dangling sheet */}
        <path d="M70 56 L70 92 L84 96 L82 86 L90 84 L84 56 Z" fill="#fdf8ec" />
        <rect x="16" y="14" width="56" height="62" rx="10" fill="#fdf8ec" />
        <ellipse cx="44" cy="14" rx="28" ry="9" fill="#e9e4f5" />
        <ellipse cx="44" cy="14" rx="9" ry="3.5" fill="#c4b5fd" />
      </g>
      <path d="M20 30 L68 30 M20 58 L68 58" stroke="#c4b5fd" strokeWidth="3" strokeDasharray="4 5" />
      <Eye cx={34} cy={42} r={8} />
      <Eye cx={54} cy={42} r={8} />
      <path d="M32 62 Q44 74 56 62" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" />
      <circle cx="24" cy="54" r="4" fill="#ff7ab8" opacity="0.8" />
      <circle cx="64" cy="54" r="4" fill="#ff7ab8" opacity="0.8" />
    </svg>
  );
}

function Plunger() {
  return (
    <svg viewBox="0 0 100 100" className="h-full w-full overflow-visible">
      <g stroke={INK} strokeWidth="4" strokeLinejoin="round">
        <rect x="44" y="0" width="12" height="54" rx="5" fill="#d9a35b" />
        <path d="M14 92 Q14 54 50 52 Q86 54 86 92 Z" fill="#ff7a1a" />
        <rect x="10" y="88" width="80" height="9" rx="4" fill="#e85d00" />
      </g>
      <path d="M24 78 Q26 64 40 60" stroke="#ffb37a" strokeWidth="3" fill="none" strokeLinecap="round" />
      <Eye cx={38} cy={72} r={8} />
      <Eye cx={62} cy={72} r={8} />
      <path d="M42 84 Q50 90 58 84" fill="none" stroke={INK} strokeWidth="3.5" strokeLinecap="round" />
    </svg>
  );
}

type BuddyDef = {
  id: string;
  Art: () => React.JSX.Element;
  lines: string[];
  pos: React.CSSProperties;
  size: number;
  drift: { x: number[]; y: number[]; rotate: number[]; duration: number };
  mobile: boolean;
  bubble: "left" | "right";
};

const BUDDIES: BuddyDef[] = [
  {
    id: "poop",
    Art: Poop,
    lines: ["I’M NUMBER TWO!", "WHAT’S THE CODE?!", "LET ME OUT!", "HURRY!!"],
    pos: { right: "4%", top: "26%" },
    size: 74,
    drift: { x: [0, -14, 6, 0], y: [0, 10, -8, 0], rotate: [-6, 6, -4, -6], duration: 7 },
    mobile: true,
    bubble: "left",
  },
  {
    id: "toilet",
    Art: Toilet,
    lines: ["FEED ME.", "I’M LOCKED!", "1234#? WRONG.", "SIT DOWN."],
    pos: { left: "3%", top: "44%" },
    size: 70,
    drift: { x: [0, 12, -6, 0], y: [0, -12, 6, 0], rotate: [4, -5, 3, 4], duration: 8 },
    mobile: true,
    bubble: "right",
  },
  {
    id: "paper",
    Art: Paper,
    lines: ["I’M ON A ROLL!", "DON’T SQUEEZE!", "OVER > UNDER.", "TWO-PLY, BABY."],
    pos: { right: "10%", bottom: "8%" },
    size: 62,
    drift: { x: [0, -10, 10, 0], y: [0, -14, -4, 0], rotate: [-8, 8, -8], duration: 9 },
    mobile: false,
    bubble: "left",
  },
  {
    id: "plunger",
    Art: Plunger,
    lines: ["I’VE SEEN THINGS.", "PLUNGE TIME!", "CALL ME.", "SHLOOP!"],
    pos: { left: "26%", bottom: "6%" },
    size: 64,
    drift: { x: [0, 8, -12, 0], y: [0, -10, 4, 0], rotate: [3, -6, 5, 3], duration: 7.5 },
    mobile: false,
    bubble: "right",
  },
];

function Buddy({ def, talking, onTalk }: { def: BuddyDef; talking: string | null; onTalk: (id: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();

  // googly eyes follow the pointer (CSS variables, no re-render)
  useEffect(() => {
    let raf = 0;
    const onMove = (e: PointerEvent) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const el = ref.current;
        if (!el) return;
        const r = el.getBoundingClientRect();
        const dx = e.clientX - (r.left + r.width / 2);
        const dy = e.clientY - (r.top + r.height / 2);
        const len = Math.hypot(dx, dy) || 1;
        const k = Math.min(1, len / 120);
        el.style.setProperty("--lx", ((dx / len) * k).toFixed(3));
        el.style.setProperty("--ly", ((dy / len) * k).toFixed(3));
      });
    };
    window.addEventListener("pointermove", onMove);
    return () => {
      window.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <motion.div
      ref={ref}
      className={`pointer-events-auto absolute ${def.mobile ? "" : "hidden sm:block"}`}
      style={{ ...def.pos, width: def.size, height: def.size }}
      initial={{ scale: 0, opacity: 0 }}
      animate={
        reduced
          ? { scale: 1, opacity: 1 }
          : { scale: 1, opacity: 1, x: def.drift.x, y: def.drift.y, rotate: def.drift.rotate }
      }
      transition={
        reduced
          ? { duration: 0.3 }
          : {
              scale: { type: "spring", stiffness: 300, damping: 14, delay: 0.6 },
              opacity: { delay: 0.6 },
              default: { duration: def.drift.duration, repeat: Infinity, ease: "easeInOut" },
            }
      }
    >
      <motion.button
        type="button"
        aria-label={`Poke the ${def.id}`}
        onClick={(e) => {
          haptic("tap");
          comicSfx(e.clientX, e.clientY);
          onTalk(def.id);
        }}
        whileHover={{ scale: 1.12 }}
        whileTap={{ scale: 0.85, rotate: -12 }}
        className="block h-full w-full cursor-pointer drop-shadow-[4px_4px_0_#0b0710]"
      >
        <def.Art />
      </motion.button>
      <AnimatePresence>
        {talking && (
          <motion.div
            key={talking}
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0, opacity: 0, transition: { duration: 0.12 } }}
            transition={{ type: "spring", stiffness: 450, damping: 16 }}
            className={`jester-bubble jester-bubble-${def.bubble} pointer-events-none absolute bottom-[85%] z-10 w-max max-w-[160px] font-display text-base ${
              def.bubble === "left" ? "right-[70%] origin-bottom-right" : "left-[70%] origin-bottom-left"
            }`}
          >
            {talking}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

/** Scripted chats the buddies have when nobody's touching anything. */
const CONVOS: [string, string][][] = [
  [["poop", "IS ANYONE THERE?"], ["toilet", "THEY LEFT US."], ["paper", "TYPICAL."], ["plunger", "I’LL GO CHECK."]],
  [["toilet", "WHAT’S THE CODE?"], ["poop", "1234#?"], ["toilet", "WRONG."], ["poop", "…4321#?"], ["toilet", "COME IN."]],
  [["paper", "I’M RUNNING LOW."], ["plunger", "YOU’RE ALWAYS LOW."], ["paper", "I’M LITERALLY A ROLL."]],
  [["poop", "I HAVE TO GO."], ["toilet", "YOU ARE THE GO."], ["poop", "…WOW."]],
  [["plunger", "NEED A HAND?"], ["toilet", "YOU DON’T HAVE HANDS."], ["plunger", "I HAVE A STICK."]],
  [["toilet", "SOMEONE REPORTED ME."], ["poop", "FOR WHAT?"], ["toilet", "BEING LOCKED."], ["poop", "THAT’S YOUR JOB!"]],
];

const IDLE_MS = 12000;
const LINE_MS = 2300;

export default function Buddies() {
  const [talk, setTalk] = useState<{ id: string; line: string } | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const lastActive = useRef(0);
  const chatting = useRef(false);

  const clearAll = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };

  const say = (id: string) => {
    const def = BUDDIES.find((b) => b.id === id)!;
    clearAll();
    chatting.current = false;
    setTalk({ id, line: def.lines[Math.floor(Math.random() * def.lines.length)] });
    timers.current.push(setTimeout(() => setTalk(null), 2600));
  };

  useEffect(() => {
    lastActive.current = Date.now();
    const wake = () => {
      lastActive.current = Date.now();
      // any activity interrupts an idle chat
      if (chatting.current) {
        chatting.current = false;
        clearAll();
        setTalk(null);
      }
    };
    const events = ["pointermove", "pointerdown", "keydown", "wheel", "touchstart"] as const;
    events.forEach((e) => window.addEventListener(e, wake, { passive: true }));

    const check = setInterval(() => {
      if (chatting.current || Date.now() - lastActive.current < IDLE_MS) return;
      // only use scripts whose speakers are all on screen (phones show just two)
      const visible = new Set(BUDDIES.filter((b) => b.mobile || window.innerWidth >= 640).map((b) => b.id));
      const options = CONVOS.filter((c) => c.every(([who]) => visible.has(who)));
      if (options.length === 0) return;
      const convo = options[Math.floor(Math.random() * options.length)];
      chatting.current = true;
      convo.forEach(([id, line], i) => {
        timers.current.push(setTimeout(() => setTalk({ id, line }), i * LINE_MS));
      });
      timers.current.push(
        setTimeout(() => {
          setTalk(null);
          chatting.current = false;
          lastActive.current = Date.now(); // wait another idle period before the next chat
        }, convo.length * LINE_MS),
      );
    }, 1000);

    return () => {
      events.forEach((e) => window.removeEventListener(e, wake));
      clearInterval(check);
      clearAll();
    };
  }, []);

  return (
    <div className="pointer-events-none absolute inset-0 z-[950] overflow-hidden">
      {BUDDIES.map((b) => (
        <Buddy key={b.id} def={b} talking={talk?.id === b.id ? talk.line : null} onTalk={say} />
      ))}
    </div>
  );
}
