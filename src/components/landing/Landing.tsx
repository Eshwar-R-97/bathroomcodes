"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion, useScroll, useSpring, useTransform } from "motion/react";
import { useEffect, useRef, useState } from "react";
import type { CodesFile } from "@/lib/types";
import Jester from "@/components/Jester";

const ToiletScene = dynamic(() => import("./ToiletScene"), {
  ssr: false,
  loading: () => (
    <div className="grid h-full place-items-center font-display text-4xl text-[var(--acid)] [-webkit-text-stroke:2px_var(--ink)]">
      LOADING THE THRONE…
    </div>
  ),
});

/* ---------- little comic building blocks ---------- */

function Burst({
  children,
  className = "",
  color = "var(--acid)",
}: {
  children: React.ReactNode;
  className?: string;
  color?: string;
}) {
  return (
    <div className={`burst-wrap ${className}`}>
      <div className="burst grid place-items-center" style={{ backgroundColor: color }}>
        <span className="burst-text px-[18%] text-center">{children}</span>
      </div>
    </div>
  );
}

function Caption({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`caption-box font-mono text-xs uppercase tracking-wider ${className}`}>{children}</div>
  );
}

const slam = {
  hidden: { opacity: 0, scale: 0.6, rotate: -8 },
  show: (i: number = 0) => ({
    opacity: 1,
    scale: 1,
    rotate: 0,
    transition: { type: "spring" as const, stiffness: 260, damping: 16, delay: i * 0.12 },
  }),
};

function Panel({
  children,
  className = "",
  i = 0,
  tilt = 0,
}: {
  children: React.ReactNode;
  className?: string;
  i?: number;
  tilt?: number;
}) {
  return (
    <motion.div
      variants={slam}
      custom={i}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, amount: 0.35 }}
      style={{ rotate: tilt }}
      className={`ink-panel relative overflow-hidden ${className}`}
    >
      {children}
    </motion.div>
  );
}

function Marquee({ text, reverse = false, className = "" }: { text: string; reverse?: boolean; className?: string }) {
  const row = Array.from({ length: 8 }, () => text).join("  ★  ");
  return (
    <div className={`overflow-hidden border-y-4 border-[var(--ink)] py-2 ${className}`}>
      <div className={`marquee flex w-max whitespace-nowrap font-display text-3xl ${reverse ? "marquee-reverse" : ""}`}>
        <span className="pr-8">{row}  ★  </span>
        <span className="pr-8" aria-hidden>
          {row}  ★
        </span>
      </div>
    </div>
  );
}

/* ---------- sections ---------- */

function Hero() {
  const reduced = useReducedMotion() ?? false;
  const [flushes, setFlushes] = useState(0);
  const [showFlush, setShowFlush] = useState(false);
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const titleY = useTransform(scrollYProgress, [0, 1], [0, reduced ? 0 : -160]);
  const sceneScale = useTransform(scrollYProgress, [0, 1], [1, reduced ? 1 : 0.7]);

  return (
    <section ref={ref} className="sunburst relative min-h-dvh overflow-hidden border-b-8 border-[var(--ink)]">
      <div className="halftone pointer-events-none absolute inset-0 opacity-40" />

      {/* comic-cover masthead */}
      <div className="relative z-10 flex items-center justify-between gap-2 border-b-4 border-[var(--ink)] bg-[var(--acid)] px-4 py-1.5 font-mono text-[11px] font-bold uppercase tracking-widest text-[var(--ink)] sm:text-xs">
        <span>Issue #1</span>
        <span className="hidden sm:inline">The Minneapolis Bathroom Code Saga</span>
        <span>25¢ · free forever</span>
      </div>

      <div className="relative mx-auto grid max-w-7xl gap-4 px-5 pb-16 pt-8 lg:grid-cols-[1.05fr_1fr] lg:items-center lg:pt-4">
        <motion.div style={{ y: titleY }} className="relative z-10">
          <motion.p
            initial={{ opacity: 0, x: -40 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.15 }}
            className="mb-3 inline-block -rotate-2 border-4 border-[var(--ink)] bg-[var(--paper)] px-3 py-1 font-mono text-xs font-bold uppercase tracking-widest text-[var(--ink)] shadow-[4px_4px_0_var(--ink)]"
          >
            A community map that verifies nothing
          </motion.p>

          <h1 className="comic-title whitespace-nowrap text-[clamp(3rem,15vw,6rem)] leading-[0.86] lg:text-[clamp(4rem,6.4vw,7.2rem)]">
            {["BATHROOM", "CODES"].map((word, w) => (
              <span key={word} className="block">
                {word.split("").map((ch, i) => (
                  <motion.span
                    key={i}
                    className={`inline-block ${w === 1 ? "text-[var(--paper)]" : ""}`}
                    initial={{ y: -120, opacity: 0, rotate: -20 }}
                    animate={{ y: 0, opacity: 1, rotate: 0 }}
                    transition={{ type: "spring", stiffness: 380, damping: 14, delay: 0.3 + (w * 8 + i) * 0.045 }}
                    whileHover={reduced ? undefined : { y: -14, rotate: i % 2 ? 8 : -8 }}
                  >
                    {ch}
                  </motion.span>
                ))}
              </span>
            ))}
          </h1>

          <motion.div
            initial={{ opacity: 0, scale: 0.5 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ type: "spring", delay: 1.0 }}
            className="bubble mt-6 max-w-md text-lg font-semibold text-[var(--ink)]"
          >
            Every bathroom code in Minneapolis, typed in by strangers. <b>None of them checked.</b> What could go wrong?
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 1.2 }}
            className="mt-8 flex flex-wrap items-center gap-4"
          >
            <Link href="/map" data-sfx="WHOOSH!" className="comic-btn bg-[var(--acid)] text-3xl">
              OPEN THE MAP →
            </Link>
            <span className="font-mono text-xs uppercase tracking-widest text-[var(--paper)]/80">
              or scroll, if you’re not desperate
            </span>
          </motion.div>
        </motion.div>

        <motion.div style={{ scale: sceneScale }} className="relative h-[50dvh] min-h-[340px] lg:h-[78dvh]">
          <ToiletScene
            reduced={reduced}
            onFlush={() => {
              setFlushes((n) => n + 1);
              setShowFlush(true);
              setTimeout(() => setShowFlush(false), 1100);
            }}
          />
          <AnimatePresence>
            {showFlush && (
              <motion.div
                key={flushes}
                initial={{ scale: 0, rotate: -30, opacity: 0 }}
                animate={{ scale: 1, rotate: -8, opacity: 1 }}
                exit={{ scale: 1.4, opacity: 0 }}
                transition={{ type: "spring", stiffness: 400, damping: 12 }}
                className="pointer-events-none absolute left-[8%] top-[12%]"
              >
                <Burst color="var(--acid)" className="h-44 w-60 text-5xl">FLUSSSH!</Burst>
              </motion.div>
            )}
          </AnimatePresence>
          <div className="absolute -bottom-4 left-0 z-10 hidden sm:block">
            <Jester
              peek
              size={150}
              expression="wink"
              side="right"
              quips={[
                "Psst. The code is 1234#. Probably.",
                "Go on, flush it. I dare you.",
                "I checked zero of these codes!",
                "Trust me. I'm wearing bells.",
              ]}
            />
          </div>
          <div className="pointer-events-none absolute bottom-3 right-3 rotate-3">
            <Caption>
              {flushes === 0
                ? "↑ click the throne"
                : flushes < 5
                  ? `flushed ${flushes}×. water bill: yours.`
                  : `${flushes} flushes. seek help.`}
            </Caption>
          </div>
        </motion.div>
      </div>
    </section>
  );
}

function Problem() {
  return (
    <section className="relative bg-[var(--paper)] px-5 py-20 text-[var(--ink)]">
      <div className="halftone-dark pointer-events-none absolute inset-0 opacity-30" />
      <div className="relative mx-auto max-w-6xl">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-6">
          <h2 className="comic-title-dark text-6xl sm:text-7xl">THE PROBLEM</h2>
          <Jester
            size={130}
            expression="laugh"
            side="left"
            className="ml-auto mr-4 mt-16"
            quips={["HA! Should’ve checked the map.", "Hold it! HOLD IT!", "Hee hee. Keypads."]}
          />
        </div>
        <div className="grid gap-5 md:grid-cols-3">
          <Panel i={0} tilt={-1.5} className="bg-[var(--lilac)] p-6">
            <Caption className="mb-4 w-fit">Panel 1 · 2:47 PM</Caption>
            <p className="font-display text-5xl leading-none">YOU NEED TO GO.</p>
            <p className="mt-3 text-sm">Badly. The coffee has done its job.</p>
            <Burst color="var(--toxic-orange)" className="absolute -bottom-6 -right-6 h-32 w-32 text-2xl">GURGLE</Burst>
          </Panel>
          <Panel i={1} tilt={1} className="bg-[var(--paper)] p-6">
            <Caption className="mb-4 w-fit">Panel 2 · the door</Caption>
            <p className="font-display text-5xl leading-none">IT HAS A KEYPAD.</p>
            <div className="mx-auto mt-5 grid w-40 grid-cols-3 gap-1.5 rounded-lg border-4 border-[var(--ink)] bg-[var(--grape)] p-2">
              {["1", "2", "3", "4", "5", "6", "7", "8", "9", "*", "0", "#"].map((k) => (
                <span
                  key={k}
                  className="grid aspect-square place-items-center rounded border-2 border-[var(--ink)] bg-[var(--grape-2)] font-display text-lg text-[var(--acid)]"
                >
                  {k}
                </span>
              ))}
            </div>
          </Panel>
          <Panel i={2} tilt={-0.5} className="bg-[var(--acid)] p-6">
            <Caption className="mb-4 w-fit">Panel 3 · the counter</Caption>
            <p className="font-display text-5xl leading-none">THE BARISTA IS ON BREAK.</p>
            <div className="bubble mt-6 text-sm font-semibold">…forever, apparently.</div>
          </Panel>
        </div>
      </div>
    </section>
  );
}

const BELIEFS: [string, string][] = [
  ["BATHROOM CODES WANT TO BE FREE.", "They’re on a sticky note behind the register anyway."],
  ["EVERY CODE IS CORRECT UNTIL IT ISN’T.", "Schrödinger’s 1234#."],
  ["VERIFICATION IS FOR PEOPLE WHO DON’T HAVE TO GO.", "You have to go."],
];

function WeThink() {
  return (
    <section className="relative overflow-hidden bg-[var(--grape)] px-5 py-24">
      <div className="halftone pointer-events-none absolute inset-0 opacity-25" />
      <div className="relative mx-auto max-w-6xl">
        <Caption className="mb-8 w-fit -rotate-2">Meanwhile, at headquarters…</Caption>
        <h2 className="sr-only">We think</h2>
        <ol className="space-y-12">
          {BELIEFS.map(([claim, foot], i) => (
            <motion.li
              key={claim}
              initial={{ opacity: 0, x: i % 2 ? 120 : -120 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, amount: 0.5 }}
              transition={{ type: "spring", stiffness: 120, damping: 18 }}
              className={i % 2 ? "text-right" : ""}
            >
              <p className="comic-title text-[clamp(2.4rem,6.5vw,5.5rem)] leading-[0.9]">
                {claim}
                <sup className="ml-1 align-super font-mono text-xl text-[var(--toxic-orange)] [-webkit-text-stroke:0]">
                  {i + 1}
                </sup>
              </p>
              <p className="mt-2 font-mono text-sm text-[var(--lilac)]">
                {i + 1}. {foot}
              </p>
            </motion.li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function HowItWorks() {
  const steps = [
    { n: "1", verb: "CLICK", body: "Any building on the map. Or search, if you can still read.", sfx: "TAP!", color: "bg-[var(--lilac)]" },
    { n: "2", verb: "READ", body: "The latest code someone swore was real. Tap it to copy.", sfx: "AHA!", color: "bg-[var(--paper)]" },
    { n: "3", verb: "DROP", body: "Know a newer one? Type it in. It goes straight to the top. No questions.", sfx: "KA-CHUNK!", color: "bg-[var(--acid)]" },
  ];
  return (
    <section className="relative bg-[var(--paper)] px-5 py-20 text-[var(--ink)]">
      <div className="halftone-dark pointer-events-none absolute inset-0 opacity-30" />
      <div className="relative mx-auto max-w-6xl">
        <h2 className="comic-title-dark mb-10 text-6xl sm:text-7xl">HOW IT WORKS</h2>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {steps.map((s, i) => (
            <Panel key={s.n} i={i} tilt={i === 1 ? 1.2 : -1} className={`${s.color} p-6 pt-14`}>
              <span className="absolute left-0 top-0 border-b-4 border-r-4 border-[var(--ink)] bg-[var(--grape)] px-3 py-1 font-display text-3xl text-[var(--acid)]">
                {s.n}
              </span>
              <p className="font-display text-6xl leading-none">{s.verb}</p>
              <p className="mt-3">{s.body}</p>
              <motion.div
                initial={{ scale: 0 }}
                whileInView={{ scale: 1, rotate: 12 }}
                viewport={{ once: true }}
                transition={{ type: "spring", stiffness: 500, damping: 10, delay: 0.4 + i * 0.15 }}
                className="absolute -right-3 -top-3"
              >
                <Burst color="var(--toxic-orange)" className="h-24 w-28 text-xl">{s.sfx}</Burst>
              </motion.div>
            </Panel>
          ))}
        </div>
      </div>
    </section>
  );
}

const DONTS = [
  "Verify codes",
  "Moderate anything",
  "Delete old codes",
  "Make you create an account",
  "Answer to anyone",
  "Wash our hands",
];

function WhatWeDont() {
  return (
    <section className="relative overflow-hidden bg-[var(--ink)] px-5 py-24">
      <div className="relative mx-auto max-w-4xl">
        <div className="mb-12 flex flex-wrap items-end justify-between gap-6">
          <h2 className="comic-title text-6xl sm:text-7xl">WHAT WE DON’T DO</h2>
          <Jester
            size={120}
            expression="shock"
            side="left"
            className="ml-auto mt-16"
            quips={["Responsibility?! In THIS economy?", "Moderation is for cowards.", "I don’t even know what ‘verify’ means."]}
          />
        </div>
        <ol className="space-y-5">
          {DONTS.map((d, i) => (
            <li key={d} className="relative flex items-baseline gap-5">
              <span className="font-mono text-lg text-[var(--toxic-orange)]">0{i + 1}</span>
              {/* background strike + box-decoration-break: every wrapped line gets its own stroke */}
              <motion.span
                initial={{ backgroundSize: "0% 0.2em" }}
                whileInView={{ backgroundSize: "100% 0.2em" }}
                viewport={{ once: true, amount: 1 }}
                transition={{ duration: 0.45, delay: 0.3 + i * 0.18, ease: "easeOut" }}
                className="marker-strike font-display text-[clamp(2rem,5vw,3.5rem)] leading-[1.05] text-[var(--paper)]"
              >
                {d}
              </motion.span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function RunawayButton() {
  const zone = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [dodges, setDodges] = useState(0);
  const [sike, setSike] = useState(false);
  const tired = dodges >= 12;
  const x = useSpring(pos.x, { stiffness: 400, damping: 22 });
  const y = useSpring(pos.y, { stiffness: 400, damping: 22 });

  useEffect(() => {
    x.set(pos.x);
    y.set(pos.y);
  }, [pos, x, y]);

  const onMove = (e: React.PointerEvent) => {
    if (tired || sike || e.pointerType !== "mouse" || !zone.current || !btn.current) return;
    const b = btn.current.getBoundingClientRect();
    const cx = b.left + b.width / 2;
    const cy = b.top + b.height / 2;
    const dx = cx - e.clientX;
    const dy = cy - e.clientY;
    const dist = Math.hypot(dx, dy);
    if (dist > 140) return;
    const z = zone.current.getBoundingClientRect();
    const maxX = z.width / 2 - b.width / 2 - 10;
    const maxY = z.height / 2 - b.height / 2 - 10;
    const push = 170;
    let nx = pos.x + (dx / (dist || 1)) * push;
    let ny = pos.y + (dy / (dist || 1)) * push;
    // cornered? teleport to the opposite side
    if (Math.abs(nx) > maxX) nx = -Math.sign(nx) * maxX * 0.6;
    if (Math.abs(ny) > maxY) ny = -Math.sign(ny) * maxY * 0.6;
    setPos({ x: nx, y: ny });
    setDodges((d) => d + 1);
  };

  return (
    <section className="relative bg-[var(--lilac)] px-5 py-20 text-[var(--ink)]">
      <div className="halftone-dark pointer-events-none absolute inset-0 opacity-25" />
      <div className="relative mx-auto max-w-5xl text-center">
        <p className="font-display text-[clamp(2rem,5vw,3.8rem)] leading-none">
          IF, AFTER ALL THIS, YOU STILL WANT US TO VERIFY A CODE —
        </p>
        <div
          ref={zone}
          onPointerMove={onMove}
          className="ink-panel relative mx-auto mt-10 grid h-80 max-w-3xl place-items-center overflow-hidden bg-[var(--paper)]"
        >
          <div className="halftone-dark pointer-events-none absolute inset-0 opacity-30" />
          <motion.button
            ref={btn}
            style={{ x, y }}
            onClick={() => setSike(true)}
            data-sfx="PHAZZAM!"
            className="comic-btn relative z-10 bg-[var(--toxic-orange)] text-3xl"
          >
            {tired ? "FINE. CLICK ME." : "VERIFY A CODE"}
          </motion.button>
          <AnimatePresence>
            {sike && (
              <motion.div
                initial={{ scale: 0, rotate: -40 }}
                animate={{ scale: 1, rotate: -6 }}
                exit={{ scale: 0 }}
                transition={{ type: "spring", stiffness: 300, damping: 11 }}
                className="absolute inset-0 z-20 grid place-items-center bg-[var(--grape)]/90"
                onClick={() => {
                  setSike(false);
                  setDodges(0);
                  setPos({ x: 0, y: 0 });
                }}
              >
                <div className="text-center">
                  <Burst color="var(--acid)" className="mx-auto h-56 w-80 text-7xl">SIKE!</Burst>
                  <p className="mt-4 font-mono text-sm text-[var(--paper)]">
                    We literally don’t do that. (click to reset)
                  </p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
          <p className="pointer-events-none absolute bottom-3 left-0 right-0 font-mono text-[11px] uppercase tracking-widest text-[var(--ink)]/60">
            {dodges === 0 ? "it’s funnier with a mouse" : tired ? "it gave up." : `dodged ${dodges}×`}
          </p>
        </div>
      </div>
    </section>
  );
}

function FreshChaos() {
  const [data, setData] = useState<CodesFile | null>(null);
  useEffect(() => {
    fetch("/api/codes")
      .then((r) => r.json())
      .then(setData)
      .catch(() => {});
  }, []);
  const places = Object.values(data?.places ?? {});
  const recent = places
    .flatMap((p) => p.codes.map((c) => ({ p, c })))
    .sort((a, b) => b.c.at.localeCompare(a.c.at))
    .slice(0, 4);
  const total = places.reduce((n, p) => n + p.codes.length, 0);

  return (
    <section className="sunburst-acid relative overflow-hidden border-y-8 border-[var(--ink)] px-5 py-20">
      <div className="halftone pointer-events-none absolute inset-0 opacity-30" />
      <div className="relative mx-auto grid max-w-6xl gap-8 md:grid-cols-[1fr_1.2fr] md:items-center">
        <Panel className="bg-[var(--grape)] p-8 text-center" tilt={-2}>
          <p className="font-mono text-xs uppercase tracking-widest text-[var(--lilac)]">live from the file</p>
          <p className="comic-title text-[7rem] leading-none">{data ? places.length : "…"}</p>
          <p className="font-display text-3xl text-[var(--paper)]">BUILDINGS CRACKED</p>
          <p className="mt-2 font-mono text-sm text-[var(--lilac)]">{total} codes submitted · 0 verified</p>
        </Panel>
        <Panel className="bg-[var(--paper)] p-6 text-[var(--ink)]" tilt={1} i={1}>
          <h3 className="font-display text-4xl">FRESH CHAOS</h3>
          {recent.length === 0 ? (
            <p className="mt-3">Nothing yet. The map awaits its first agent of chaos.</p>
          ) : (
            <ul className="mt-3 divide-y-2 divide-dashed divide-[var(--ink)]/30">
              {recent.map(({ p, c }) => (
                <li key={p.id + c.at} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="truncate font-semibold">{p.name}</span>
                  <span className="shrink-0 rounded border-2 border-[var(--ink)] bg-[var(--acid)] px-2 font-mono text-lg font-bold">
                    {c.code}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </section>
  );
}

function Finale() {
  return (
    <section className="relative overflow-hidden bg-[var(--ink)] px-5 pb-10 pt-24 text-center">
      <motion.p
        initial={{ opacity: 0, scale: 0.8 }}
        whileInView={{ opacity: 1, scale: 1 }}
        viewport={{ once: true }}
        className="comic-title mx-auto max-w-5xl text-[clamp(2.8rem,8vw,6.5rem)] leading-[0.9]"
      >
        LEAVE YOUR DIGNITY AT THE DOOR.
      </motion.p>
      <p className="mt-4 font-mono text-sm uppercase tracking-widest text-[var(--lilac)]">
        the code’s already on the map. probably.
      </p>
      <div className="mt-16 flex justify-center">
        <Jester
          peek
          size={170}
          expression="grin"
          side="top"
          quips={["See you on the throne.", "Don’t forget to wash your hands. That one we DO check.", "Bring a friend. Bring their codes."]}
        />
      </div>
      <Link href="/map" data-sfx="" className="comic-btn mt-6 inline-block bg-[var(--acid)] text-4xl">
        TAKE ME TO THE MAP →
      </Link>
      <footer className="mx-auto mt-24 flex max-w-6xl flex-col items-center justify-between gap-2 border-t-2 border-dashed border-[var(--lilac)]/30 pt-6 font-mono text-[11px] uppercase tracking-widest text-[var(--lilac)]/70 sm:flex-row">
        <span>© 2026 Bathroom Codes · Minneapolis</span>
        <span>Codes are user-submitted & unverified · Map data © OpenStreetMap contributors</span>
      </footer>
    </section>
  );
}

export default function Landing() {
  return (
    <main className="bg-[var(--ink)] text-[var(--paper)]">
      <Hero />
      <Marquee
        text="NO VERIFICATION ★ NO MODERATION ★ NO REGRETS ★ NO ACCOUNTS"
        className="-rotate-1 bg-[var(--acid)] text-[var(--ink)]"
      />
      <Problem />
      <WeThink />
      <Marquee text="1234# ★ 0000 ★ 4321* ★ ASK FOR KEY ★ 6969" reverse className="rotate-1 bg-[var(--toxic-orange)] text-[var(--ink)]" />
      <HowItWorks />
      <WhatWeDont />
      <RunawayButton />
      <FreshChaos />
      <Finale />
    </main>
  );
}
