"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { lookupAt, searchPlaces, type Candidate } from "@/lib/osm";
import type { CodeEntry, CodesFile, Place } from "@/lib/types";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { haptic } from "@/lib/haptics";
import Jester from "./Jester";
import ToiletSlot from "./ToiletSlot";
import Deck from "./Deck";
import { QuestHud } from "./Quests";
import { useQuest } from "@/lib/quest";
import Buddies from "./Buddies";
import { comicSfx } from "./ComicSfx";

const CodeMap = dynamic(() => import("./CodeMap"), {
  ssr: false,
  loading: () => (
    <div className="grid h-full w-full place-items-center bg-[var(--night)] font-display text-3xl text-[var(--acid)]">
      HA HA HA… loading
    </div>
  ),
});

type Mode =
  | { kind: "idle" }
  | { kind: "loading"; label: string }
  | { kind: "choose"; title: string; options: Candidate[] }
  | { kind: "place"; candidate: Candidate }
  | { kind: "error"; message: string };


function ago(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "just now";
  const units: [number, string][] = [
    [60, "min"],
    [3600, "hr"],
    [86400, "day"],
    [604800, "wk"],
    [2629800, "mo"],
    [31557600, "yr"],
  ];
  let [div, name] = units[0];
  for (const u of units) if (s >= u[0]) [div, name] = u;
  const n = Math.floor(s / div);
  return `${n} ${name}${n === 1 ? "" : "s"} ago`;
}

const placeToCandidate = (p: Place): Candidate => ({
  id: p.id,
  name: p.name,
  kind: "bathroom",
  address: p.address,
  lat: p.lat,
  lng: p.lng,
});

export default function BathroomCodesApp() {
  const [data, setData] = useState<CodesFile | null>(null);
  const [mode, setMode] = useState<Mode>({ kind: "idle" });
  const [clickPoint, setClickPoint] = useState<[number, number] | null>(null);
  const [focus, setFocus] = useState<{ lat: number; lng: number; zoom?: number; key: number } | null>(null);
  const [query, setQuery] = useState("");
  const abortRef = useRef<AbortController | null>(null);
  const mapWrapRef = useRef<HTMLDivElement>(null);
  const [dockOpen, setDockOpen] = useState(false);
  const quest = useQuest();


  useEffect(() => {
    fetch("/api/codes")
      .then((r) => r.json())
      .then(setData)
      .catch(() => setMode({ kind: "error", message: "Couldn't load the codes. The joke's on us." }));
  }, []);

  const places = useMemo(() => Object.values(data?.places ?? {}), [data]);
  const recent = useMemo(
    () =>
      places
        .flatMap((p) => p.codes.map((c) => ({ place: p, entry: c })))
        .sort((a, b) => b.entry.at.localeCompare(a.entry.at))
        .slice(0, 6),
    [places],
  );

  const selected = mode.kind === "place" ? mode.candidate : null;
  const selectedPlace = selected ? data?.places[selected.id] : undefined;

  const fresh = () => {
    abortRef.current?.abort();
    abortRef.current = new AbortController();
    return abortRef.current.signal;
  };

  const select = useCallback((c: Candidate, fly = false) => {
    haptic("select");
    setMode({ kind: "place", candidate: c });
    if (fly) setFocus({ lat: c.lat, lng: c.lng, key: Date.now() });
  }, []);

  const onMapClick = useCallback(
    async (lat: number, lng: number) => {
      const signal = fresh();
      setClickPoint([lat, lng]);
      // Blade lands ~150ms in: buzz + jolt the map.
      setTimeout(() => {
        haptic("select");
        if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
          mapWrapRef.current?.animate(
            [
              { transform: "translate(0,0)" },
              { transform: "translate(-4px,3px)" },
              { transform: "translate(3px,-2px)" },
              { transform: "translate(-2px,1px)" },
              { transform: "translate(0,0)" },
            ],
            { duration: 220, easing: "ease-out" },
          );
        }
      }, 150);
      setMode({ kind: "loading", label: "SNIFFING AROUND…" });
      try {
        const found = await lookupAt(lat, lng, signal);
        // Prefer a spot that already has a code if it's in the results.
        const known = found.find((c) => data?.places[c.id]);
        if (found.length === 0) {
          setMode({ kind: "error", message: "Nothing here but sidewalk. Zoom in and click right on a building." });
        } else if (found.length === 1) {
          select(found[0]);
        } else {
          setMode({
            kind: "choose",
            title: "Which one, clown?",
            options: known ? [known, ...found.filter((c) => c !== known)] : found,
          });
        }
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
        setMode({ kind: "error", message: (e as Error).message });
      }
    },
    [data, select],
  );

  const onSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    const signal = fresh();
    setMode({ kind: "loading", label: `Hunting for “${q}”…` });
    try {
      const results = await searchPlaces(q, signal);
      if (results.length === 0) setMode({ kind: "error", message: `No “${q}” in Minneapolis. Try clicking the map.` });
      else if (results.length === 1) select(results[0], true);
      else setMode({ kind: "choose", title: "Search results", options: results });
    } catch (err) {
      if ((err as Error).name === "AbortError") return;
      setMode({ kind: "error", message: (err as Error).message });
    }
  };

  return (
    <div className="relative flex h-dvh w-full flex-col overflow-hidden bg-[var(--night)] text-[var(--paper)] lg:flex-row">
      {/* MAP + bottom dock */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <div ref={mapWrapRef} className="relative min-h-0 flex-1">
        <CodeMap
          places={places}
          selected={selected}
          clickPoint={clickPoint}
          focus={focus}
          onMapClick={onMapClick}
          onPlaceClick={(p) => select(placeToCandidate(p))}
          route={quest.current && (quest.phase === "enroute" || quest.phase === "arrived") ? quest.route?.path : null}
        />

        <div className="map-halftone pointer-events-none absolute inset-0 z-[400]" />
        <Buddies />
        <QuestHud onSaved={setData} />
        {/* Header floating over the map */}
        <header className="pointer-events-none absolute inset-x-0 top-0 z-[1000] flex flex-col gap-2 p-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="pointer-events-auto w-fit rounded-xl border-4 border-[var(--ink)] bg-[var(--grape)] px-3 py-1.5 sm:px-4 sm:py-2 shadow-[6px_6px_0_var(--ink)]">
            <Link href="/" data-sfx="" className="block">
              <h1 className="comic-title whitespace-nowrap text-2xl sm:text-3xl xl:text-4xl">
                BATHROOM<span className="text-[var(--paper)]"> CODES</span>
              </h1>
            </Link>
          </div>
          <form onSubmit={onSearch} className="pointer-events-auto flex w-full max-w-sm gap-2 sm:mt-1">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search a place…"
              className="min-w-0 flex-1 rounded-lg border-4 border-[var(--ink)] bg-[var(--paper)] text-[var(--ink)] shadow-[4px_4px_0_var(--ink)] px-3 py-2 text-sm outline-none placeholder:text-[var(--ink)]/50 focus:border-[var(--grape-2)]"
            />
            <button data-sfx="" className="comic-btn bg-[var(--acid)] text-lg">
              FIND
            </button>
          </form>
        </header>
      </div>

      <Deck places={places} onGo={(p) => select(placeToCandidate(p), true)} onOpenChange={setDockOpen} />
      </div>

      {/* PANEL */}
      <aside className={`joker-panel z-[1001] max-h-[42dvh] w-full ${dockOpen ? "hidden lg:block" : ""} overflow-y-auto border-t-[6px] border-[var(--ink)] sm:max-h-[45dvh] lg:max-h-none lg:w-[420px] lg:border-l-[6px] lg:border-t-0`}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={mode.kind === "place" ? `place-${mode.candidate.id}` : mode.kind}
            className="p-5"
            initial={{ opacity: 0, x: 40 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -40 }}
            transition={{ type: "spring", stiffness: 380, damping: 32 }}
          >
          {mode.kind === "idle" && (
            <Intro count={places.length} recent={recent} onPick={(p) => select(placeToCandidate(p), true)} />
          )}

          {mode.kind === "loading" && (
            <div className="flex flex-col items-center gap-4 py-8">
              <div className="flex gap-2">
                {[0, 1, 2].map((i) => (
                  <motion.span
                    key={i}
                    className="block h-4 w-4 rounded-full border-2 border-[var(--ink)] bg-[var(--acid)]"
                    animate={{ y: [0, -14, 0] }}
                    transition={{ duration: 0.6, repeat: Infinity, delay: i * 0.12 }}
                  />
                ))}
              </div>
              <p className="text-center font-display text-2xl text-[var(--acid)]">{mode.label}</p>
            </div>
          )}

          {mode.kind === "error" && (
            <div className="space-y-4 py-4">
              <p className="comic-title text-2xl text-[var(--toxic-orange)]">WELL, THAT’S AWKWARD.</p>
              <p>{mode.message}</p>
              <BackButton onClick={() => setMode({ kind: "idle" })} />
            </div>
          )}

          {mode.kind === "choose" && (
            <div className="space-y-3">
              <h2 className="comic-title text-3xl">{mode.title}</h2>
              <ul className="space-y-2">
                {mode.options.map((c, i) => {
                  const known = data?.places[c.id];
                  return (
                    <motion.li
                      key={c.id}
                      initial={{ opacity: 0, y: 14 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.05, type: "spring", stiffness: 300, damping: 22 }}
                    >
                      <button
                        onClick={() => select(c, true)}
                        className="w-full rounded-lg border-2 border-[var(--grape-2)] bg-[var(--night)]/50 p-3 text-left transition hover:-translate-y-0.5 hover:border-[var(--acid)] active:scale-[0.98]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold">{c.name}</span>
                          {known && (
                            <span className="rounded bg-[var(--acid)] px-1.5 font-mono text-xs text-[var(--night)]">
                              HAS CODE
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-[var(--lilac)]">
                          {c.kind}
                          {c.address ? ` · ${c.address}` : ""}
                        </div>
                      </button>
                    </motion.li>
                  );
                })}
              </ul>
              <BackButton onClick={() => setMode({ kind: "idle" })} />
            </div>
          )}

          {mode.kind === "place" && (
            <PlaceView
              key={mode.candidate.id}
              candidate={mode.candidate}
              place={selectedPlace}
              onSaved={setData}
              onBack={() => {
                setMode({ kind: "idle" });
                setClickPoint(null);
              }}
            />
          )}
          </motion.div>
        </AnimatePresence>
      </aside>
    </div>
  );
}

function BackButton({ onClick }: { onClick: () => void }) {
  return (
    <button onClick={onClick} className="font-mono text-sm text-[var(--lilac)] underline-offset-4 hover:text-[var(--acid)] hover:underline">
      ← back
    </button>
  );
}

function Intro({
  count,
  recent,
  onPick,
}: {
  count: number;
  recent: { place: Place; entry: Place["codes"][number] }[];
  onPick: (p: Place) => void;
}) {
  return (
    <div className="space-y-5">
      <div className="hidden justify-start pt-14 sm:flex">
        <Jester
          size={110}
          expression="grin"
          side="right"
          bubbleClassName="max-w-[200px]"
          quips={["Click a building. Any building.", "I’d trust these codes with my life. Not yours though.", "Share bathroom codes!"]}
        />
      </div>

      <ToiletSlot />

      <div className="flex items-baseline gap-2 rounded-lg border-2 border-dashed border-[var(--acid)]/60 p-3">
        <span className="font-display text-5xl text-[var(--acid)]">{count}</span>
        <span className="text-sm text-[var(--lilac)]">
          {count === 1 ? "building" : "buildings"} with a code
        </span>
      </div>

      <div>
        <h3 className="comic-title mb-2 text-2xl">LATEST CODES</h3>
        {recent.length === 0 ? (
          <p className="text-sm text-[var(--lilac)]">Share bathroom codes!</p>
        ) : (
          <ul className="space-y-2">
            {recent.map(({ place, entry }, i) => (
              <motion.li
                key={place.id + entry.at}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.1 + i * 0.06, type: "spring", stiffness: 300, damping: 24 }}
              >
                <button
                  onClick={() => onPick(place)}
                  className="flex w-full items-center justify-between gap-3 rounded-lg bg-[var(--night)]/50 p-2.5 text-left transition hover:-translate-y-0.5 hover:bg-[var(--night)] active:scale-[0.98]"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">{place.name}</span>
                    <span className="text-xs text-[var(--lilac)]">{ago(entry.at)}</span>
                  </span>
                  <span className="shrink-0 font-mono text-lg text-[var(--acid)]">{entry.code}</span>
                </button>
              </motion.li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function PlaceView({
  candidate,
  place,
  onSaved,
  onBack,
}: {
  candidate: Candidate;
  place?: Place;
  onSaved: (d: CodesFile) => void;
  onBack: () => void;
}) {
  const [code, setCode] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [justSaved, setJustSaved] = useState(false);
  const [copied, setCopied] = useState(false);

  const current = place?.codes[0];
  const older = place?.codes.slice(1) ?? [];
  const [reported, setReported] = useState<Set<string>>(() => {
    if (typeof window === "undefined") return new Set();
    try {
      return new Set(JSON.parse(localStorage.getItem("reported-codes") ?? "[]") as string[]);
    } catch {
      return new Set();
    }
  });

  const report = async (c: CodeEntry, ev: React.MouseEvent) => {
    const id = `${candidate.id}|${c.at}`;
    if (reported.has(id)) return;
    haptic("warning");
    comicSfx(ev.clientX, ev.clientY, "BUSTED!");
    const next = new Set(reported).add(id);
    setReported(next);
    localStorage.setItem("reported-codes", JSON.stringify([...next]));
    const res = await fetch("/api/codes/report", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ placeId: candidate.id, at: c.at }),
    });
    if (res.ok) onSaved(await res.json());
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    send("code", e.currentTarget as HTMLFormElement);
  };

  const send = async (kind: "code" | "open", formEl: HTMLElement | null) => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/codes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          placeId: candidate.id,
          name: place?.name ?? candidate.name,
          address: candidate.address ?? place?.address,
          lat: place?.lat ?? candidate.lat,
          lng: place?.lng ?? candidate.lng,
          code: kind === "open" ? "OPEN" : code,
          kind,
          note,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Something broke.");
      haptic("success");
      onSaved(json);
      const r = formEl?.getBoundingClientRect();
      if (r) comicSfx(r.left + r.width / 2, r.top, kind === "open" ? "FREEDOM!" : "KA-CHUNK!");
      setCode("");
      setNote("");
      setJustSaved(true);
    } catch (err) {
      haptic("warning");
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="comic-title text-3xl text-[var(--paper)] sm:text-4xl">{place?.name ?? candidate.name}</h2>
        {(candidate.address ?? place?.address) && (
          <p className="mt-1 text-sm text-[var(--lilac)]">{candidate.address ?? place?.address}</p>
        )}
      </div>

      {current ? (
        <button
          data-sfx="YOINK!"
          onClick={() => {
            haptic("select");
            if (current.kind === "open") return;
            navigator.clipboard?.writeText(current.code);
            setCopied(true);
            setTimeout(() => setCopied(false), 1200);
          }}
          className={`code-card ink-panel relative block w-full overflow-hidden bg-[var(--acid)] p-5 text-left text-[var(--ink)] transition ${justSaved ? "just-saved" : ""}`}
          title="Click to copy"
        >
          {copied && <span className="block font-display text-lg leading-none">COPIED!</span>}
          {current.kind === "open" ? (
            <span key={current.at} className="comic-title block text-5xl text-[var(--paper)] sm:text-6xl">
              FREE TO PEE
            </span>
          ) : (
          <span key={current.at} className="comic-title block break-all text-5xl text-[var(--paper)] sm:text-6xl">
            {current.code.split("").map((ch, i) => (
              <motion.span
                key={i}
                className="inline-block"
                initial={{ y: -40, opacity: 0, scale: 1.6 }}
                animate={{ y: 0, opacity: 1, scale: 1 }}
                transition={{ type: "spring", stiffness: 500, damping: 15, delay: 0.15 + i * 0.06 }}
              >
                {ch === " " ? "\u00a0" : ch}
              </motion.span>
            ))}
          </span>
          )}
          {current.note && <span className="mt-1 block text-sm">“{current.note}”</span>}
          <span className="mt-2 block font-mono text-xs opacity-70">{ago(current.at)}</span>
        </button>
      ) : null}
      {current && (
        <div className="-mt-2 flex items-center justify-between gap-3">
          <span className="font-display text-lg text-[var(--toxic-orange)]">
            {current.reports ? `🚩 ×${current.reports}${current.kind === "open" ? " LOCKED" : ""}` : ""}
          </span>
          <ReportButton
            done={reported.has(`${candidate.id}|${current.at}`)}
            onClick={(e) => report(current, e)}
            label={current.kind === "open" ? "🚩 IT’S LOCKED" : undefined}
          />
        </div>
      )}
      {!current && (
        <div className="rounded-2xl border-4 border-dashed border-[var(--lilac)]/60 p-5 text-center">
          <p className="comic-title text-3xl text-[var(--toxic-orange)]">NO CODE YET</p>
        </div>
      )}

      <form onSubmit={submit} className="ink-panel relative space-y-2 bg-[var(--night)] p-4">
        <h3 className="font-display text-2xl text-[var(--acid)]">{current ? "GOT A NEWER ONE?" : "ADD THE CODE"}</h3>
        <input
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="e.g. 1234#"
          maxLength={40}
          required
          className="w-full rounded-lg border-2 border-[var(--grape-2)] bg-[var(--night)] px-3 py-2 font-mono text-2xl outline-none focus:border-[var(--acid)]"
        />
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="note (optional)"
          maxLength={140}
          className="w-full rounded-lg border-2 border-[var(--grape-2)] bg-[var(--night)] px-3 py-2 text-sm outline-none focus:border-[var(--acid)]"
        />
        <button disabled={saving} data-sfx="" className="comic-btn relative z-10 w-full bg-[var(--toxic-orange)] text-xl disabled:opacity-60">
          {saving ? "SAVING…" : "DROP IT"}
        </button>
        <button
          type="button"
          disabled={saving}
          data-sfx=""
          onClick={(e) => send("open", e.currentTarget.closest("form"))}
          className="comic-btn relative z-10 w-full bg-[var(--acid)] text-xl disabled:opacity-60"
        >
          🚽 IT’S OPEN, NO CODE
        </button>
        {error && <p className="text-sm text-[var(--toxic-orange)]">{error}</p>}
      </form>

      {older.length > 0 && (
        <div>
          <h3 className="mb-2 font-display text-xl text-[var(--lilac)]">PREVIOUS CODES</h3>
          <ul className="space-y-1.5">
            {older.map((c, i) => (
              <motion.li
                key={c.at}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 + i * 0.05 }}
                className="flex items-center justify-between gap-3 text-sm"
              >
                <span className="font-mono text-[var(--paper)]/80 line-through decoration-[var(--toxic-orange)]">{c.code}</span>
                <span className="ml-auto text-[var(--lilac)]">
                  {c.reports ? `🚩${c.reports} · ` : ""}
                  {ago(c.at)}
                </span>
                <ReportButton small done={reported.has(`${candidate.id}|${c.at}`)} onClick={(e) => report(c, e)} />
              </motion.li>
            ))}
          </ul>
        </div>
      )}

      <BackButton onClick={onBack} />
    </div>
  );
}

function ReportButton({
  done,
  onClick,
  small = false,
  label,
}: {
  done: boolean;
  onClick: (e: React.MouseEvent) => void;
  small?: boolean;
  label?: string;
}) {
  return (
    <motion.button
      type="button"
      disabled={done}
      onClick={onClick}
      whileTap={{ scale: 0.85 }}
      title={done ? "You reported this one" : "Report: this code didn't work"}
      className={`shrink-0 rounded-lg border-[3px] border-[var(--ink)] font-display shadow-[3px_3px_0_var(--ink)] transition hover:-translate-y-0.5 disabled:translate-y-0 disabled:opacity-50 disabled:shadow-none ${
        done ? "bg-[var(--lilac)] text-[var(--ink)]" : "bg-[var(--toxic-orange)] text-[var(--ink)]"
      } ${small ? "px-1.5 py-0 text-xs" : "px-2.5 py-1 text-sm"}`}
    >
      {done ? "REPORTED" : small ? "🚩" : (label ?? "🚩 DIDN’T WORK")}
    </motion.button>
  );
}
