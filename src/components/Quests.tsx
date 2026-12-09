"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { haptic } from "@/lib/haptics";
import { lookupAt } from "@/lib/osm";
import { getQuest, questRank, setQuest, useQuest, type Quest, type Target } from "@/lib/quest";
import { haversine, walkRoute, type LatLng } from "@/lib/route";
import { MPLS_BOUNDS, MPLS_CENTER, type CodesFile, type Place } from "@/lib/types";
import { comicSfx } from "./ComicSfx";
import Jester from "./Jester";

/**
 * The jester hands out evil quests. Every quest has a destination:
 * accept it, Dijkstra walks you there, and on arrival the jester
 * demands the bathroom code, which goes straight into the codes file.
 */

const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const up = (s: string) => s.toUpperCase();

const UNCODED: ((p: string) => string)[] = [
  (p) => `CRACK THE BATHROOM CODE AT ${p}.`,
  (p) => `NOBODY KNOWS THE CODE AT ${p}. YET.`,
  (p) => `INFILTRATE ${p}. STEAL THE CODE. TELL EVERYONE.`,
  (p) => `CLOG THE TOILET AT ${p}. BUT FIRST, GET THE CODE.`,
];
const KNOWN: ((p: string) => string)[] = [
  (p) => `CLOG THE TOILET AT ${p}.`,
  (p) => `THE CODE AT ${p} IS A LIE. GO PROVE IT.`,
  (p) => `GO TO ${p} AND LOUDLY COMPLIMENT THE THRONE.`,
  (p) => `RATE THE TOILET PAPER AT ${p}. TELL NO ONE THE SCORE.`,
  (p) => `FLUSH WITH YOUR FOOT AT ${p}.`,
  (p) => `HAUNT THE BATHROOM AT ${p}.`,
  (p) => `LEAVE ${p} CLEANER THAN YOU FOUND IT. THEY’LL NEVER SUSPECT.`,
];
const MWAHA = ["MWAHAHA.", "DO IT. DO IT NOW.", "NO WITNESSES.", "HEE HEE HEE."];

const inMpls = ([lat, lng]: LatLng) =>
  lat > MPLS_BOUNDS.south && lat < MPLS_BOUNDS.north && lng > MPLS_BOUNDS.west && lng < MPLS_BOUNDS.east;

function myLocation(): Promise<LatLng | null> {
  return new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(null);
    navigator.geolocation.getCurrentPosition(
      (p) => resolve([p.coords.latitude, p.coords.longitude]),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 30000 },
    );
  });
}

/** A real named building near a random spot that has no code yet. */
async function uncodedBuilding(known: Record<string, Place>, near?: LatLng): Promise<Target | null> {
  for (let tries = 0; tries < 3; tries++) {
    const [lat, lng] = near
      ? [near[0] + (Math.random() - 0.5) * 0.012, near[1] + (Math.random() - 0.5) * 0.016]
      : [44.95 + Math.random() * 0.05, -93.29 + Math.random() * 0.07];
    try {
      const found = await lookupAt(lat, lng);
      const fresh = found.filter((c) => !known[c.id] && c.name !== "Mystery Building");
      if (fresh.length) {
        const c = pick(fresh);
        return { id: c.id, name: c.name, lat: c.lat, lng: c.lng, address: c.address };
      }
    } catch {}
  }
  return null;
}

async function makeQuest(places: Place[]): Promise<Quest | null> {
  const byId = Object.fromEntries(places.map((p) => [p.id, p]));
  const startedAt = new Date().toISOString();
  if (Math.random() < 0.5 || !places.length) {
    const t = await uncodedBuilding(byId);
    if (t) return { text: pick(UNCODED)(up(t.name)), points: 40, target: t, startedAt };
  }
  if (!places.length) return null;
  const p = pick(places);
  return {
    text: pick(KNOWN)(up(p.name)),
    points: 20,
    target: { id: p.id, name: p.name, lat: p.lat, lng: p.lng, address: p.address },
    startedAt,
  };
}

async function startRoute(onStarted: () => void) {
  const q = getQuest().current;
  if (!q) return;
  setQuest({ phase: "routing", error: undefined });
  haptic("select");
  const here = await myLocation();
  // not in Minneapolis (or location blocked)? start from downtown
  const from: LatLng = here && inMpls(here) ? here : MPLS_CENTER;
  try {
    const route = await walkRoute(from, [q.target.lat, q.target.lng]);
    setQuest({ phase: "enroute", route: { path: route.path, meters: route.meters } });
    onStarted();
  } catch (e) {
    setQuest({ phase: "offered", error: (e as Error).message });
  }
}

function finish(points: number, sfx: string) {
  const q = getQuest().current;
  if (!q) return;
  haptic("success");
  comicSfx(window.innerWidth / 2, window.innerHeight / 2, sfx);
  setQuest((s) => ({
    points: s.points + points,
    done: [{ text: q.text, at: new Date().toISOString() }, ...s.done].slice(0, 30),
    current: null,
    phase: "offered",
    route: null,
  }));
}

/* ---------- deck panel: the jester offers quests ---------- */

export default function Quests({ places, onStarted }: { places: Place[]; onStarted: () => void }) {
  const s = useQuest();
  const [rolling, setRolling] = useState(false);
  const q = s.current;

  const deal = async () => {
    setRolling(true);
    haptic("select");
    const next = await makeQuest(places);
    setQuest({ current: next, phase: "offered", route: null, error: next ? undefined : "MAP SERVERS ARE BUSY. TRY AGAIN." });
    setRolling(false);
  };

  const refuse = () => {
    haptic("warning");
    setQuest((st) => ({ points: Math.max(0, st.points - 5), current: null, route: null, phase: "offered" }));
    deal();
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 text-center">
        <Stat k="EVIL POINTS" v={s.points} />
        <Stat k="RANK" v={questRank(s.points)} small />
      </div>

      <div className="flex items-start gap-3">
        <div className="shrink-0 pt-8">
          <Jester size={72} expression={q ? "wink" : "grin"} side="right" quips={MWAHA} bubbleClassName="hidden max-w-[120px] text-sm sm:block" />
        </div>
        <AnimatePresence mode="wait">
          <motion.div
            key={rolling ? "roll" : (q?.startedAt ?? "none")}
            initial={{ opacity: 0, scale: 0.9, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ type: "spring", stiffness: 380, damping: 24 }}
            className="min-w-0 flex-1 rounded-xl border-4 border-[var(--ink)] bg-[var(--paper)] p-4 text-[var(--ink)] shadow-[5px_5px_0_var(--ink)]"
          >
            {rolling ? (
              <motion.p animate={{ opacity: [1, 0.3, 1] }} transition={{ repeat: Infinity, duration: 0.7 }} className="font-display text-2xl">
                SCHEMING…
              </motion.p>
            ) : q ? (
              <>
                <p className="font-display text-xl leading-snug sm:text-2xl">{q.text}</p>
                <p className="mt-2 font-display text-lg text-[var(--grape-2)]">+{q.points} EVIL POINTS</p>
              </>
            ) : (
              <p className="font-display text-2xl">READY FOR A QUEST?</p>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {s.error && <p className="font-display text-lg text-[var(--toxic-orange)]">{s.error}</p>}

      <div className="flex flex-wrap gap-2">
        {!q ? (
          <button onClick={deal} disabled={rolling} data-sfx="" className="comic-btn bg-[var(--acid)] text-lg disabled:opacity-60">
            GIVE ME A QUEST
          </button>
        ) : s.phase === "enroute" || s.phase === "arrived" ? (
          <button onClick={onStarted} data-sfx="WHOOSH!" className="comic-btn bg-[var(--acid)] text-lg">
            BACK TO THE MAP
          </button>
        ) : (
          <>
            <button
              onClick={() => startRoute(onStarted)}
              disabled={s.phase === "routing"}
              data-sfx="ONWARD!"
              className="comic-btn bg-[var(--acid)] text-lg disabled:opacity-60"
            >
              {s.phase === "routing" ? "PLOTTING…" : "ACCEPT"}
            </button>
            <button onClick={refuse} disabled={rolling || s.phase === "routing"} data-sfx="COWARD!" className="comic-btn bg-[var(--lilac)] text-lg">
              I REFUSE (−5)
            </button>
          </>
        )}
      </div>

      {s.done.length > 0 && (
        <div>
          <h3 className="comic-title mb-2 text-2xl">CRIMES COMMITTED: {s.done.length}</h3>
          <ul className="space-y-1.5">
            {s.done.slice(0, 5).map((d) => (
              <li key={d.at} className="truncate font-display text-base text-[var(--lilac)]">
                ✓ {d.text}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function Stat({ k, v, small }: { k: string; v: React.ReactNode; small?: boolean }) {
  return (
    <div className="rounded-lg border-[3px] border-[var(--ink)] bg-[var(--grape)] px-1 py-2 shadow-[3px_3px_0_var(--ink)]">
      <p className="font-mono text-[10px] tracking-widest text-[var(--lilac)]">{k}</p>
      <p className={`font-display leading-tight text-[var(--acid)] ${small ? "text-base sm:text-lg" : "text-2xl"}`}>{v}</p>
    </div>
  );
}

/* ---------- on-map HUD while you walk, then the code interrogation ---------- */

const ARRIVE_M = 40;

export function QuestHud({ onSaved }: { onSaved: (d: CodesFile) => void }) {
  const s = useQuest();
  const q = s.current;
  const [left, setLeft] = useState<number | null>(null);
  const [code, setCode] = useState("");
  const [sending, setSending] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const watchRef = useRef<number | null>(null);

  // follow the player; arrive automatically when close enough
  useEffect(() => {
    if (s.phase !== "enroute" || !q || !navigator.geolocation) return;
    watchRef.current = navigator.geolocation.watchPosition(
      (p) => {
        const d = haversine([p.coords.latitude, p.coords.longitude], [q.target.lat, q.target.lng]);
        setLeft(d);
        if (d < ARRIVE_M) {
          haptic("success");
          setQuest({ phase: "arrived" });
        }
      },
      () => {},
      { enableHighAccuracy: true, maximumAge: 5000 },
    );
    return () => {
      if (watchRef.current != null) navigator.geolocation.clearWatch(watchRef.current);
    };
  }, [s.phase, q]);

  if (!q || (s.phase !== "enroute" && s.phase !== "arrived")) return null;

  const meters = left ?? s.route?.meters ?? 0;
  const mins = Math.max(1, Math.round(meters / 80));

  const submit = async (kind: "code" | "open") => {
    if (kind === "code" && !code.trim()) return;
    setSending(true);
    setErr(null);
    try {
      const res = await fetch("/api/codes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          placeId: q.target.id,
          name: q.target.name,
          address: q.target.address,
          lat: q.target.lat,
          lng: q.target.lng,
          code: kind === "open" ? "OPEN" : code.trim(),
          kind,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      onSaved(data);
      setCode("");
      finish(q.points, kind === "open" ? "FREEDOM!" : "QUEST DONE!");
    } catch (e) {
      setErr((e as Error).message || "Something broke.");
    } finally {
      setSending(false);
    }
  };

  const quit = () => {
    haptic("warning");
    setQuest({ current: null, route: null, phase: "offered" });
  };

  const arrived = s.phase === "arrived";
  const ui = (
    <AnimatePresence>
      {arrived && (
        <motion.div
          key="backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="fixed inset-0 z-[2000] bg-[var(--night)]/80"
        />
      )}
      <motion.div
        key={s.phase}
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 40, opacity: 0 }}
        transition={{ type: "spring", stiffness: 320, damping: 26 }}
        className={`pointer-events-auto mx-auto max-w-md overflow-y-auto ${
          arrived ? "fixed inset-x-3 top-1/2 z-[2001] max-h-[90dvh] -translate-y-1/2" : "absolute inset-x-2 bottom-2 z-[1100] max-h-[calc(100%-1rem)] sm:bottom-4"
        } rounded-xl border-4 border-[var(--ink)] bg-[var(--grape)] p-3 shadow-[6px_6px_0_var(--ink)]`}
      >
        {s.phase === "enroute" ? (
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="truncate font-display text-base leading-tight text-[var(--paper)] sm:text-lg">{q.target.name}</p>
              <p className="whitespace-nowrap font-display text-lg leading-none text-[var(--acid)] sm:text-3xl">
                {meters >= 1000 ? `${(meters / 1000).toFixed(1)}KM` : `${Math.round(meters)}M`}
                <span className="text-[var(--lilac)]"> · </span>
                {mins} MIN
              </p>
            </div>
            <button onClick={() => setQuest({ phase: "arrived" })} data-sfx="" className="comic-btn shrink-0 bg-[var(--acid)] text-base">
              HERE
            </button>
            <button onClick={quit} aria-label="Quit quest" data-sfx="COWARD!" className="grid h-10 w-10 shrink-0 place-items-center rounded-full border-[3px] border-[var(--ink)] bg-[var(--toxic-orange)] font-sans font-bold text-[var(--ink)]">
              ✕
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <div className="shrink-0">
                <Jester size={72} expression="shock" quips={["SPILL IT."]} side="right" bubbleClassName="hidden" />
              </div>
              <p className="font-display text-3xl leading-tight text-[var(--acid)]">WHAT’S THE CODE, MINION?</p>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                submit("code");
              }}
              className="flex gap-2"
            >
              <input
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="CODE…"
                autoFocus
                maxLength={40}
                className="min-w-0 flex-1 rounded-lg border-[3px] border-[var(--ink)] bg-[var(--paper)] px-3 py-2 font-mono text-xl text-[var(--ink)] outline-none"
              />
              <button disabled={sending} className="comic-btn bg-[var(--acid)] text-lg disabled:opacity-60">
                TELL
              </button>
            </form>
            <div className="flex flex-wrap gap-2">
              <button onClick={() => submit("open")} disabled={sending} className="comic-btn bg-[var(--toxic-orange)] text-base">
                🚽 IT’S OPEN
              </button>
              <button onClick={() => finish(5, "PATHETIC!")} disabled={sending} className="comic-btn bg-[var(--lilac)] text-base">
                NO IDEA (+5)
              </button>
            </div>
            {err && <p className="font-display text-lg text-[var(--toxic-orange)]">{err}</p>}
          </div>
        )}
      </motion.div>
    </AnimatePresence>
  );
  // the interrogation escapes the map (whose shake animation traps fixed children)
  return arrived ? createPortal(ui, document.body) : ui;
}
