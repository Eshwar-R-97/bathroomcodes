"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { haptic } from "@/lib/haptics";
import { comicSfx } from "./ComicSfx";
import Quests from "./Quests";
import type { Place } from "@/lib/types";

type Tab = "panic" | "wild" | "shame" | "quiz" | "quests";

const CARDS: { id: Tab; suit: string; rank: string; label: string; color: string }[] = [
  { id: "panic", suit: "♥", rank: "!", label: "PANIC", color: "var(--toxic-orange)" },
  { id: "wild", suit: "🃏", rank: "W", label: "WILD CARD", color: "var(--acid)" },
  { id: "shame", suit: "♠", rank: "☠", label: "SHAME", color: "var(--lilac)" },
  { id: "quiz", suit: "♦", rank: "Q", label: "RANKED", color: "#fff36b" },
  { id: "quests", suit: "♣", rank: "J", label: "QUESTS", color: "#ff5cc8" },
];

/* ---------- helpers ---------- */

function distanceM(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

function since(iso: string) {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  if (days < 1) return "today";
  if (days < 30) return `${days}d old`;
  if (days < 365) return `${Math.floor(days / 30)}mo old`;
  return `${Math.floor(days / 365)}y old`;
}

function Row({ place, right, onGo }: { place: Place; right: React.ReactNode; onGo: (p: Place) => void }) {
  return (
    <button
      onClick={() => onGo(place)}
      data-sfx=""
      className="flex w-full items-center justify-between gap-3 rounded-lg border-[3px] border-[var(--ink)] bg-[var(--paper)] px-3 py-2 text-left text-[var(--ink)] shadow-[3px_3px_0_var(--ink)] transition hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-none"
    >
      <span className="min-w-0">
        <span className="block truncate text-lg leading-tight">{place.name}</span>
        <span className="font-mono text-sm opacity-70">{place.codes[0]?.code}</span>
      </span>
      <span className="shrink-0 font-display text-lg">{right}</span>
    </button>
  );
}

/* ---------- PANIC BUTTON ---------- */

function Panic({ places, onGo }: { places: Place[]; onGo: (p: Place) => void }) {
  const [pos, setPos] = useState<{ lat: number; lng: number } | null>(null);
  const [err, setErr] = useState<string | null>(() =>
    typeof navigator !== "undefined" && !navigator.geolocation ? "no-geo" : null,
  );
  const [held, setHeld] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setHeld((s) => s + 1), 1000);
    if (!navigator.geolocation) return () => clearInterval(t);
    navigator.geolocation.getCurrentPosition(
      (p) => setPos({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => setErr("blocked"),
      { enableHighAccuracy: true, timeout: 10000 },
    );
    return () => clearInterval(t);
  }, []);

  // bladder fills up the longer you hold it, capped at 99%
  const bladder = Math.min(99, 62 + held * 1.3);
  const barColor = bladder > 90 ? "#ff3d5a" : bladder > 75 ? "var(--toxic-orange)" : "var(--acid)";
  const nearest = useMemo(
    () =>
      pos
        ? places
            .map((p) => ({ p, d: distanceM(pos, p) }))
            .sort((a, b) => a.d - b.d)
            .slice(0, 5)
        : [],
    [places, pos],
  );

  return (
    <div className="space-y-4">
      <div>
        <div className="mb-1 flex justify-between font-mono text-xs uppercase tracking-widest">
          <span>bladder</span>
          <span>{Math.round(bladder)}%</span>
        </div>
        <div className="h-6 overflow-hidden rounded-full border-[3px] border-[var(--ink)] bg-[var(--paper)]">
          <motion.div
            className="halftone h-full"
            style={{ backgroundColor: barColor }}
            animate={{ width: `${bladder}%` }}
            transition={{ type: "spring", stiffness: 60, damping: 12 }}
          />
        </div>
        <p className="comic-title mt-2 text-4xl tabular-nums">
          {String(Math.floor(held / 60)).padStart(2, "0")}:{String(held % 60).padStart(2, "0")}
        </p>
      </div>

      {err && <p className="font-display text-2xl text-[var(--toxic-orange)]">NO LOCATION. GOOD LUCK.</p>}
      {!pos && !err && (
        <motion.p
          animate={{ opacity: [1, 0.3, 1] }}
          transition={{ repeat: Infinity, duration: 0.8 }}
          className="font-display text-3xl text-[var(--acid)]"
        >
          FINDING YOU…
        </motion.p>
      )}
      {pos && nearest.length === 0 && <p className="font-display text-2xl text-[var(--lilac)]">NO CODES YET.</p>}
      {nearest.length > 0 && (
        <ul className="space-y-2">
          {nearest.map(({ p, d }, i) => (
            <motion.li
              key={p.id}
              initial={{ opacity: 0, x: 30 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.07 }}
            >
              <Row
                place={p}
                onGo={onGo}
                right={d < 1000 ? `${Math.round(d)}m · ${Math.max(1, Math.round(d / 80))}min` : `${(d / 1000).toFixed(1)}km`}
              />
            </motion.li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ---------- WILD CARD ---------- */

function Wild({ places, onGo }: { places: Place[]; onGo: (p: Place) => void }) {
  const [pick, setPick] = useState<Place | null>(null);
  const [flips, setFlips] = useState(0);

  const deal = () => {
    if (places.length === 0) return;
    haptic("success");
    let next = places[Math.floor(Math.random() * places.length)];
    if (places.length > 1) while (next.id === pick?.id) next = places[Math.floor(Math.random() * places.length)];
    setPick(next);
    setFlips((f) => f + 1);
  };

  if (places.length === 0) return <p className="font-display text-2xl text-[var(--lilac)]">THE DECK IS EMPTY.</p>;

  return (
    <div className="flex flex-col items-center gap-5">
      <div className="[perspective:900px]">
        <motion.div
          className="relative h-64 w-44 [transform-style:preserve-3d]"
          animate={{ rotateY: flips === 0 ? 0 : 180 + (flips - 1) * 360 }}
          transition={{ type: "spring", stiffness: 120, damping: 14 }}
        >
          {/* back */}
          <div
            className="absolute inset-0 grid place-items-center rounded-2xl border-4 border-[var(--ink)] bg-[var(--grape-2)] shadow-[6px_6px_0_var(--ink)] [backface-visibility:hidden]"
            style={{ transform: "rotateY(0deg)" }}
          >
            <div className="haha-pattern absolute inset-2 rounded-xl border-2 border-[var(--acid)]" />
            <span className="relative text-6xl">🃏</span>
          </div>
          {/* face */}
          <div
            className="absolute inset-0 flex flex-col justify-between rounded-2xl border-4 border-[var(--ink)] bg-[var(--paper)] p-3 text-[var(--ink)] shadow-[6px_6px_0_var(--ink)] [backface-visibility:hidden]"
            style={{ transform: "rotateY(180deg)" }}
          >
            <span className="font-sans text-2xl font-bold leading-none text-[var(--grape-2)]">W ♣</span>
            <div className="text-center">
              <p className="line-clamp-3 text-xl leading-tight">{pick?.name}</p>
              <p className="comic-title mt-2 break-all text-4xl text-[var(--acid)]">{pick?.codes[0]?.code}</p>
            </div>
            <span className="self-end rotate-180 font-sans text-2xl font-bold leading-none text-[var(--grape-2)]">W ♣</span>
          </div>
        </motion.div>
      </div>
      <div className="flex flex-wrap justify-center gap-3">
        <button onClick={deal} data-sfx="" className="comic-btn bg-[var(--acid)] text-xl">
          {flips === 0 ? "DEAL ME A BATHROOM" : "DEAL AGAIN"}
        </button>
        {pick && (
          <button onClick={() => onGo(pick)} data-sfx="WHOOSH!" className="comic-btn bg-[var(--toxic-orange)] text-xl">
            TAKE ME THERE
          </button>
        )}
      </div>
    </div>
  );
}

/* ---------- HALL OF SHAME ---------- */

function Shame({ places, onGo }: { places: Place[]; onGo: (p: Place) => void }) {
  const lied = [...places]
    .filter((p) => (p.codes[0]?.reports ?? 0) > 0)
    .sort((a, b) => (b.codes[0].reports ?? 0) - (a.codes[0].reports ?? 0))
    .slice(0, 3);
  const churn = [...places]
    .filter((p) => p.codes.length > 1)
    .sort((a, b) => b.codes.length - a.codes.length)
    .slice(0, 3);
  const relic = [...places].sort((a, b) => a.codes[0].at.localeCompare(b.codes[0].at)).slice(0, 3);

  const section = (title: string, list: Place[], right: (p: Place) => string) => (
    <div>
      <h3 className="comic-title mb-2 text-2xl sm:text-3xl">{title}</h3>
      {list.length === 0 ? (
        <p className="font-display text-xl text-[var(--lilac)]">NONE YET.</p>
      ) : (
        <ul className="space-y-2">
          {list.map((p, i) => (
            <motion.li key={p.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08 }}>
              <Row place={p} onGo={onGo} right={`${["🥇", "🥈", "🥉"][i]} ${right(p)}`} />
            </motion.li>
          ))}
        </ul>
      )}
    </div>
  );

  return (
    <div className="space-y-6">
      {section("BIGGEST LIARS", lied, (p) => `🚩${p.codes[0].reports}`)}
      {section("CODE WARS", churn, (p) => `${p.codes.length} codes`)}
      {section("ANCIENT RELICS", relic, (p) => since(p.codes[0].at))}
    </div>
  );
}

/* ---------- RANKED QUIZ ---------- */

const RANKS: [number, string][] = [
  [0, "PEE-WEE"],
  [5, "SQUIRT"],
  [15, "FLUSHER"],
  [30, "PLUNGER"],
  [60, "THRONE KEEPER"],
  [100, "PORCELAIN GOD"],
];

type QuizStats = {
  score: number;
  best: number;
  /** placeId -> current run of correct answers (2+ = mastered) */
  runs: Record<string, number>;
  /** placeId -> times missed (missed places come up more often) */
  misses: Record<string, number>;
};

const STATS_KEY = "quiz-stats";
const emptyStats = (): QuizStats => ({ score: 0, best: 0, runs: {}, misses: {} });

function pickWeighted(places: Place[], stats: QuizStats, avoid?: string) {
  const pool = places.length > 1 ? places.filter((p) => p.id !== avoid) : places;
  // unmastered and often-missed bathrooms are much more likely to come up
  const weights = pool.map((p) => 1 + (stats.misses[p.id] ?? 0) * 2 + ((stats.runs[p.id] ?? 0) >= 2 ? 0 : 3));
  let r = Math.random() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < pool.length; i++) if ((r -= weights[i]) <= 0) return pool[i];
  return pool[pool.length - 1];
}

type Row = { id: string; name: string; attempts: number; correct: number; bestStreak: number; accuracy: number };

/** Anonymous player identity, kept in this browser. */
function usePlayer() {
  const [player, setPlayer] = useState<{ id: string; name: string } | null>(() => {
    if (typeof window === "undefined") return null;
    let id = localStorage.getItem("quiz-player-id");
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem("quiz-player-id", id);
    }
    let name = localStorage.getItem("quiz-player-name");
    if (!name) {
      name = `CLOWN #${Math.floor(1000 + Math.random() * 9000)}`;
      localStorage.setItem("quiz-player-name", name);
    }
    return { id, name };
  });
  const rename = (name: string) => {
    const clean = name.trim().slice(0, 24) || "ANONYMOUS CLOWN";
    localStorage.setItem("quiz-player-name", clean);
    setPlayer((p) => (p ? { ...p, name: clean } : p));
  };
  return { player, rename };
}

function LeaderboardView({ me }: { me?: string }) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [min, setMin] = useState(10);
  useEffect(() => {
    fetch("/api/quiz/leaderboard")
      .then((r) => r.json())
      .then((d) => {
        setRows(d.rows);
        setMin(d.minAttempts);
      })
      .catch(() => setRows([]));
  }, []);

  if (!rows) return <p className="font-display text-2xl text-[var(--acid)]">LOADING…</p>;
  if (rows.length === 0)
    return <p className="font-display text-2xl text-[var(--lilac)]">NOBODY QUALIFIES YET. ANSWER {min} TO GET ON THE BOARD.</p>;

  return (
    <ol className="space-y-2">
      {rows.map((r, i) => (
        <motion.li
          key={r.id}
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: i * 0.04 }}
          className={`flex items-center gap-3 rounded-lg border-[3px] border-[var(--ink)] px-3 py-2 shadow-[3px_3px_0_var(--ink)] ${
            r.id === me ? "bg-[var(--acid)] text-[var(--ink)]" : "bg-[var(--paper)] text-[var(--ink)]"
          }`}
        >
          <span className="w-8 shrink-0 text-center font-display text-xl">{["🥇", "🥈", "🥉"][i] ?? i + 1}</span>
          <span className="min-w-0 flex-1 truncate font-display text-lg">{r.name}</span>
          <span className="shrink-0 font-display text-2xl tabular-nums">{Math.round(r.accuracy * 100)}%</span>
          <span className="w-14 shrink-0 text-right font-mono text-sm tabular-nums opacity-70">
            {r.correct}
            <span className="font-sans">/</span>
            {r.attempts}
          </span>
        </motion.li>
      ))}
    </ol>
  );
}

function Quiz({ places, onGo }: { places: Place[]; onGo: (p: Place) => void }) {
  const { player, rename } = usePlayer();
  const [view, setView] = useState<"play" | "board">("play");
  const [editing, setEditing] = useState(false);
  const [checking, setChecking] = useState(false);
  const [revealed, setRevealed] = useState<string | null>(null);
  const [stats, setStats] = useState<QuizStats>(() => {
    if (typeof window === "undefined") return emptyStats();
    try {
      return { ...emptyStats(), ...JSON.parse(localStorage.getItem(STATS_KEY) ?? "{}") };
    } catch {
      return emptyStats();
    }
  });
  const [streak, setStreak] = useState(0);
  const [q, setQ] = useState<Place | null>(() => (places.length ? pickWeighted(places, stats) : null));
  const [guess, setGuess] = useState("");
  const [result, setResult] = useState<null | "right" | "wrong">(null);

  const save = (next: QuizStats) => {
    setStats(next);
    localStorage.setItem(STATS_KEY, JSON.stringify(next));
  };

  if (!q) return <p className="font-display text-2xl text-[var(--lilac)]">NO BATHROOMS TO QUIZ YET.</p>;

  const rank = [...RANKS].reverse().find(([min]) => stats.score >= min)![1];
  const mastered = places.filter((p) => (stats.runs[p.id] ?? 0) >= 2).length;

  const check = async (e: React.FormEvent) => {
    e.preventDefault();
    if (result || checking || !guess.trim() || !player) return;
    const formEl = e.currentTarget as HTMLElement;
    setChecking(true);
    let ok = false;
    try {
      const res = await fetch("/api/quiz/answer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ playerId: player.id, name: player.name, placeId: q.id, guess }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      ok = data.correct;
      setRevealed(data.answer);
    } catch {
      setChecking(false);
      return;
    }
    setChecking(false);
    const runs = { ...stats.runs, [q.id]: ok ? (stats.runs[q.id] ?? 0) + 1 : 0 };
    const misses = ok ? stats.misses : { ...stats.misses, [q.id]: (stats.misses[q.id] ?? 0) + 1 };
    const nextStreak = ok ? streak + 1 : 0;
    const score = ok ? stats.score + 1 + Math.min(nextStreak - 1, 4) : stats.score; // streak bonus
    save({ score, best: Math.max(stats.best, nextStreak), runs, misses });
    setStreak(nextStreak);
    setResult(ok ? "right" : "wrong");
    haptic(ok ? "success" : "warning");
    const r = formEl.getBoundingClientRect();
    comicSfx(r.left + r.width / 2, r.top, ok ? (nextStreak >= 3 ? "ON FIRE!" : "CORRECT!") : "WRONG!");
  };

  const next = () => {
    setQ(pickWeighted(places, stats, q.id));
    setGuess("");
    setResult(null);
    setRevealed(null);
  };

  const tabs = (
    <div className="flex flex-wrap items-center gap-2">
      {(["play", "board"] as const).map((v) => (
        <button
          key={v}
          onClick={() => setView(v)}
          data-sfx=""
          aria-pressed={view === v}
          className={`rounded-lg border-[3px] border-[var(--ink)] px-3 py-1 font-display text-lg shadow-[3px_3px_0_var(--ink)] ${
            view === v ? "bg-[var(--acid)] text-[var(--ink)]" : "bg-[var(--grape)] text-[var(--paper)]"
          }`}
        >
          {v === "play" ? "PLAY" : "🏆 LEADERBOARD"}
        </button>
      ))}
      {player &&
        (editing ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              rename(String(new FormData(e.currentTarget).get("name") ?? ""));
              setEditing(false);
            }}
            className="ml-auto flex gap-1"
          >
            <input
              name="name"
              defaultValue={player.name}
              maxLength={24}
              autoFocus
              className="w-36 rounded-lg border-[3px] border-[var(--ink)] bg-[var(--paper)] px-2 py-1 font-display text-base text-[var(--ink)]"
            />
            <button className="rounded-lg border-[3px] border-[var(--ink)] bg-[var(--acid)] px-2 font-display text-[var(--ink)]">OK</button>
          </form>
        ) : (
          <button onClick={() => setEditing(true)} className="ml-auto font-display text-lg text-[var(--lilac)] hover:text-[var(--acid)]">
            {player.name} ✎
          </button>
        ))}
    </div>
  );

  if (view === "board")
    return (
      <div className="space-y-4">
        {tabs}
        <LeaderboardView me={player?.id} />
      </div>
    );

  return (
    <div className="space-y-4">
      {tabs}
      {/* scoreboard: big numbers only */}
      <div className="grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
        {[
          ["RANK", rank],
          ["SCORE", stats.score],
          ["STREAK", streak],
          ["MASTERED", <>{mastered}<span className="font-sans">/</span>{places.length}</>],
        ].map(([k, v]) => (
          <div key={String(k)} className="rounded-lg border-[3px] border-[var(--ink)] bg-[var(--grape)] px-1 py-2 shadow-[3px_3px_0_var(--ink)]">
            <p className="font-mono text-[10px] tracking-widest text-[var(--lilac)]">{k}</p>
            <p className={`font-display leading-tight text-[var(--acid)] ${k === "RANK" ? "text-sm sm:text-base" : "text-2xl"}`}>{v}</p>
          </div>
        ))}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={q.id + String(result)}
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          transition={{ type: "spring", stiffness: 380, damping: 24 }}
          className={`rounded-xl border-4 border-[var(--ink)] p-4 shadow-[5px_5px_0_var(--ink)] ${
            result === "right" ? "bg-[var(--acid)] text-[var(--ink)]" : result === "wrong" ? "bg-[#ff3d5a] text-[var(--paper)]" : "bg-[var(--paper)] text-[var(--ink)]"
          }`}
        >
          <p className="font-display text-2xl leading-tight sm:text-3xl">{q.name}</p>
          {q.address && <p className="text-base opacity-70">{q.address}</p>}
          {result && (
            <p className="mt-2 font-display text-3xl">
              {result === "right" ? "CORRECT!" : `IT’S ${revealed}`}
            </p>
          )}
        </motion.div>
      </AnimatePresence>

      {!result ? (
        <form onSubmit={check} className="flex gap-2">
          <input
            value={guess}
            onChange={(e) => setGuess(e.target.value)}
            placeholder="CODE…"
            autoFocus
            maxLength={40}
            className="min-w-0 flex-1 rounded-lg border-[3px] border-[var(--ink)] bg-[var(--paper)] px-3 py-2 font-mono text-xl text-[var(--ink)] shadow-[3px_3px_0_var(--ink)] outline-none focus:border-[var(--grape-2)]"
          />
          <button data-sfx="" disabled={checking} className="comic-btn bg-[var(--acid)] text-lg disabled:opacity-60">
            {checking ? "…" : "GUESS"}
          </button>
        </form>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button onClick={next} data-sfx="" className="comic-btn bg-[var(--acid)] text-lg">NEXT</button>
          <button onClick={() => onGo(q)} data-sfx="WHOOSH!" className="comic-btn bg-[var(--toxic-orange)] text-lg">SHOW ON MAP</button>
        </div>
      )}
      {!result && (
        <button onClick={next} className="font-display text-lg text-[var(--lilac)] hover:text-[var(--acid)]">SKIP →</button>
      )}
      {stats.best > 0 && <p className="font-display text-lg text-[var(--lilac)]">BEST STREAK: {stats.best}</p>}
    </div>
  );
}

/* ---------- the deck + modal ---------- */

const TITLES: Record<Tab, { title: string; quip: string[]; expression: "grin" | "laugh" | "wink" | "shock" }> = {
  panic: { title: "PANIC BUTTON", quip: ["HOLD IT! HOLD IT!", "Clench and run, baby.", "Every second counts!"], expression: "shock" },
  wild: { title: "WILD CARD", quip: ["Pick a card. Any toilet.", "Feeling lucky, punk?", "The house always wins."], expression: "wink" },
  quests: { title: "EVIL QUESTS", quip: ["MWAHAHA."], expression: "wink" },
  quiz: { title: "RANKED", quip: ["Prove it.", "What’s the code, genius?", "No cheating."], expression: "grin" },
  shame: { title: "HALL OF SHAME", quip: ["Look at these clowns.", "Liars, all of them!", "I’m so proud."], expression: "laugh" },
};

/**
 * Bottom dock: a strip of card tabs under the map. Opening one slides a drawer
 * up from the bottom; the map above shrinks to make room.
 */
export default function Deck({
  places,
  onGo,
  onOpenChange,
}: {
  places: Place[];
  onGo: (p: Place) => void;
  onOpenChange?: (open: boolean) => void;
}) {
  const [open, setOpen] = useState<Tab | null>(null);

  const set = (t: Tab | null) => {
    setOpen(t);
    onOpenChange?.(t !== null);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(null);
        onOpenChange?.(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onOpenChange]);

  const go = (p: Place) => {
    set(null);
    onGo(p);
  };

  return (
    <section className="relative z-[1001] flex shrink-0 flex-col border-t-[6px] border-[var(--ink)] bg-[var(--night)]">
      <div className="haha-pattern pointer-events-none absolute inset-0 opacity-40" />

      {/* drawer */}
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="drawer"
            initial={{ height: 0 }}
            animate={{ height: "auto" }}
            exit={{ height: 0 }}
            transition={{ type: "spring", stiffness: 260, damping: 30 }}
            className="relative overflow-hidden"
          >
            <div className="flex max-h-[52dvh] flex-col border-b-4 border-dashed border-[var(--grape-2)] lg:max-h-[46dvh]">
              {/* pinned header: never scrolls away */}
              <div className="flex shrink-0 items-center justify-between gap-3 px-4 pb-2 pt-4 sm:px-6">
                <h2 className="comic-title text-3xl sm:text-4xl">{TITLES[open].title}</h2>
                <button
                  onClick={() => set(null)}
                  aria-label="Close"
                  data-sfx="BYE!"
                  className="grid h-10 w-10 shrink-0 place-items-center rounded-full border-[3px] border-[var(--ink)] bg-[var(--toxic-orange)] font-sans text-lg font-bold text-[var(--ink)] shadow-[3px_3px_0_var(--ink)] transition hover:scale-110"
                >
                  ✕
                </button>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-5 [overflow-anchor:none] sm:px-6">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={open}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.18 }}
                    className="mx-auto max-w-3xl pt-1"
                  >
                    {open === "panic" && <Panic places={places} onGo={go} />}
                    {open === "wild" && <Wild places={places} onGo={go} />}
                    {open === "shame" && <Shame places={places} onGo={go} />}
                    {open === "quiz" && <Quiz places={places} onGo={go} />}
                    {open === "quests" && <Quests places={places} onStarted={() => set(null)} />}
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* tab strip: three big playing cards filling the width */}
      <div className="relative grid grid-cols-6 gap-2 p-2 sm:grid-cols-5 sm:gap-3 sm:p-4 xl:gap-4">
        {CARDS.map((c, i) => {
          const active = open === c.id;
          return (
            <motion.button
              key={c.id}
              data-sfx=""
              onClick={() => {
                haptic("select");
                set(active ? null : c.id);
              }}
              initial={{ y: 60, opacity: 0 }}
              animate={{ y: active ? -6 : 0, opacity: 1 }}
              transition={{ type: "spring", stiffness: 300, damping: 18, delay: open ? 0 : 0.3 + i * 0.08 }}
              whileHover={{ y: -6 }}
              whileTap={{ scale: 0.95 }}
              aria-pressed={active}
              aria-label={c.label}
              className={`${i < 3 ? "col-span-2" : "col-span-3"} relative flex h-[64px] min-w-0 sm:col-span-1 flex-col items-center justify-center gap-1.5 rounded-xl border-[3px] border-[var(--ink)] bg-[var(--paper)] px-2 text-[var(--ink)] shadow-[4px_4px_0_var(--ink)] sm:h-[116px] sm:gap-2 xl:flex-row xl:gap-4 ${
                active ? "outline outline-[4px] outline-offset-2 outline-[var(--acid)]" : ""
              }`}
            >
              {/* card corners */}
              <span className="absolute left-1.5 top-1 font-sans text-sm font-bold leading-none text-[var(--grape-2)] sm:left-2.5 sm:top-2 sm:text-base">
                {c.rank}
              </span>
              <span className="absolute bottom-1 right-1.5 rotate-180 font-sans text-sm font-bold leading-none text-[var(--grape-2)] sm:bottom-2 sm:right-2.5 sm:text-base">
                {c.rank}
              </span>
              <span className="font-sans text-3xl leading-none sm:text-4xl xl:text-5xl">{c.suit}</span>
              <span
                className="whitespace-nowrap rounded-md border-2 border-[var(--ink)] px-1.5 py-0.5 font-display text-[13px] leading-tight sm:px-2 sm:text-lg"
                style={{ background: c.color }}
              >
                {c.label}
              </span>
            </motion.button>
          );
        })}
      </div>
    </section>
  );
}
