"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { lookupAt, searchPlaces, type Candidate } from "@/lib/osm";
import type { CodesFile, Place } from "@/lib/types";
import Link from "next/link";
import Jester from "./Jester";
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

const QUIPS = [
  "Unverified. Unmoderated. Unhinged.",
  "Every code anyone ever typed. None of them checked.",
  "Trust nobody. Especially us.",
];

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
  const [quipIndex, setQuipIndex] = useState(0);
  const quip = QUIPS[quipIndex];

  useEffect(() => {
    const t = setInterval(() => setQuipIndex((i) => (i + 1) % QUIPS.length), 5000);
    return () => clearInterval(t);
  }, []);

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
    setMode({ kind: "place", candidate: c });
    if (fly) setFocus({ lat: c.lat, lng: c.lng, key: Date.now() });
  }, []);

  const onMapClick = useCallback(
    async (lat: number, lng: number) => {
      const signal = fresh();
      setClickPoint([lat, lng]);
      setMode({ kind: "loading", label: "Asking the map goblins what's here…" });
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
      {/* MAP */}
      <div className="relative min-h-0 flex-1">
        <CodeMap
          places={places}
          selected={selected}
          clickPoint={clickPoint}
          focus={focus}
          onMapClick={onMapClick}
          onPlaceClick={(p) => select(placeToCandidate(p))}
        />

        <div className="map-halftone pointer-events-none absolute inset-0 z-[400]" />
        {/* Header floating over the map */}
        <header className="pointer-events-none absolute inset-x-0 top-0 z-[1000] flex flex-col gap-2 p-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="pointer-events-auto w-fit -rotate-1 rounded-xl border-4 border-[var(--ink)] bg-[var(--grape)] px-3 py-1.5 sm:px-4 sm:py-2 shadow-[6px_6px_0_var(--ink)]">
            <Link href="/" data-sfx="" className="block">
              <h1 className="comic-title text-2xl leading-none sm:text-4xl">
                BATHROOM<span className="text-[var(--paper)]"> CODES</span>
              </h1>
            </Link>
            <p className="hidden font-mono text-[11px] uppercase tracking-widest text-[var(--lilac)] sm:block">
              Minneapolis · {quip}
            </p>
          </div>
          <form onSubmit={onSearch} className="pointer-events-auto flex w-full max-w-sm gap-2 sm:mt-1">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search a place… (or just click the map)"
              className="min-w-0 flex-1 rounded-lg border-4 border-[var(--ink)] bg-[var(--paper)] text-[var(--ink)] shadow-[4px_4px_0_var(--ink)] px-3 py-2 text-sm outline-none placeholder:text-[var(--ink)]/50 focus:border-[var(--grape-2)]"
            />
            <button data-sfx="" className="comic-btn bg-[var(--acid)] text-lg">
              FIND
            </button>
          </form>
        </header>
      </div>

      {/* PANEL */}
      <aside className="joker-panel z-[1001] max-h-[42dvh] w-full overflow-y-auto border-t-[6px] border-[var(--ink)] sm:max-h-[45dvh] lg:max-h-none lg:w-[420px] lg:border-l-[6px] lg:border-t-0">
        <div className="p-5">
          {mode.kind === "idle" && (
            <Intro count={places.length} recent={recent} onPick={(p) => select(placeToCandidate(p), true)} />
          )}

          {mode.kind === "loading" && (
            <p className="animate-pulse py-8 text-center font-display text-2xl text-[var(--acid)]">{mode.label}</p>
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
                {mode.options.map((c) => {
                  const known = data?.places[c.id];
                  return (
                    <li key={c.id}>
                      <button
                        onClick={() => select(c, true)}
                        className="w-full rounded-lg border-2 border-[var(--grape-2)] bg-[var(--night)]/50 p-3 text-left transition hover:-rotate-1 hover:border-[var(--acid)]"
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
                    </li>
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
        </div>
      </aside>
    </div>
  );
}

function BackButton({ onClick }: { onClick: () => void }) {
  return (
    <button onClick={onClick} className="font-mono text-sm text-[var(--lilac)] underline-offset-4 hover:text-[var(--acid)] hover:underline">
      ← back to the chaos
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
          quips={["Click a building. Any building.", "I’d trust these codes with my life. Not yours though.", "Fresh codes below! Smell ’em."]}
        />
      </div>
      <div>
        <h2 className="comic-title text-4xl leading-none">HOW THIS WORKS</h2>
        <ol className="mt-3 list-inside list-decimal space-y-1 text-sm">
          <li>Click a building on the map (or search).</li>
          <li>See its bathroom code.</li>
          <li>Know a code? Drop it in. We don’t check. At all.</li>
        </ol>
      </div>

      <div className="flex items-baseline gap-2 rounded-lg border-2 border-dashed border-[var(--acid)]/60 p-3">
        <span className="font-display text-5xl text-[var(--acid)]">{count}</span>
        <span className="text-sm text-[var(--lilac)]">
          {count === 1 ? "building has" : "buildings have"} a code. Probably correct. Probably.
        </span>
      </div>

      <div>
        <h3 className="comic-title mb-2 text-2xl">FRESH CHAOS</h3>
        {recent.length === 0 ? (
          <p className="text-sm text-[var(--lilac)]">Nothing yet. Be the first agent of chaos.</p>
        ) : (
          <ul className="space-y-2">
            {recent.map(({ place, entry }) => (
              <li key={place.id + entry.at}>
                <button
                  onClick={() => onPick(place)}
                  className="flex w-full items-center justify-between gap-3 rounded-lg bg-[var(--night)]/50 p-2.5 text-left hover:bg-[var(--night)]"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">{place.name}</span>
                    <span className="text-xs text-[var(--lilac)]">{ago(entry.at)}</span>
                  </span>
                  <span className="shrink-0 font-mono text-lg text-[var(--acid)]">{entry.code}</span>
                </button>
              </li>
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

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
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
          code,
          note,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Something broke.");
      onSaved(json);
      const r = (e.target as HTMLFormElement).getBoundingClientRect();
      comicSfx(r.left + r.width / 2, r.top, "KA-CHUNK!");
      setCode("");
      setNote("");
      setJustSaved(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <p className="font-mono text-xs uppercase tracking-widest text-[var(--lilac)]">{candidate.kind}</p>
        <h2 className="comic-title text-4xl leading-none text-[var(--paper)]">{place?.name ?? candidate.name}</h2>
        {(candidate.address ?? place?.address) && (
          <p className="mt-1 text-sm text-[var(--lilac)]">{candidate.address ?? place?.address}</p>
        )}
      </div>

      {current ? (
        <button
          data-sfx="YOINK!"
          onClick={() => {
            navigator.clipboard?.writeText(current.code);
            setCopied(true);
            setTimeout(() => setCopied(false), 1200);
          }}
          className={`code-card ink-panel relative block w-full rotate-1 overflow-hidden bg-[var(--acid)] p-5 text-left text-[var(--ink)] transition hover:rotate-0 ${justSaved ? "just-saved" : ""}`}
          title="Click to copy"
        >
          <span className="font-mono text-xs uppercase tracking-widest">
            {copied ? "copied. go." : "the code (allegedly) · tap to copy"}
          </span>
          <span className="comic-title block break-all text-6xl text-[var(--paper)]">{current.code}</span>
          {current.note && <span className="mt-1 block text-sm">“{current.note}”</span>}
          <span className="mt-2 block font-mono text-xs opacity-70">dropped {ago(current.at)} by an anonymous clown</span>
        </button>
      ) : (
        <div className="rounded-2xl border-4 border-dashed border-[var(--lilac)]/60 p-5 text-center">
          <p className="comic-title text-3xl text-[var(--toxic-orange)]">NO CODE YET</p>
          <p className="text-sm text-[var(--lilac)]">Nobody’s cracked this one. You could be the one.</p>
        </div>
      )}

      <form onSubmit={submit} className="ink-panel relative space-y-2 bg-[var(--night)] p-4">
        <h3 className="font-display text-2xl text-[var(--acid)]">{current ? "GOT A NEWER ONE?" : "REPORT THE CODE"}</h3>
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
          placeholder="note (optional): ‘men’s room’, ‘ask for key’…"
          maxLength={140}
          className="w-full rounded-lg border-2 border-[var(--grape-2)] bg-[var(--night)] px-3 py-2 text-sm outline-none focus:border-[var(--acid)]"
        />
        <button disabled={saving} data-sfx="" className="comic-btn relative z-10 w-full bg-[var(--toxic-orange)] text-2xl disabled:opacity-60">
          {saving ? "SAVING…" : "DROP IT ON THE MAP"}
        </button>
        {error && <p className="text-sm text-[var(--toxic-orange)]">{error}</p>}
        <p className="text-center font-mono text-[10px] uppercase tracking-widest text-[var(--lilac)]/70">
          no verification · no takebacks · no regrets
        </p>
      </form>

      {older.length > 0 && (
        <div>
          <h3 className="mb-2 font-display text-xl text-[var(--lilac)]">PREVIOUS CODES (ALSO PROBABLY WRONG)</h3>
          <ul className="space-y-1">
            {older.map((c) => (
              <li key={c.at} className="flex justify-between gap-3 text-sm">
                <span className="font-mono text-[var(--paper)]/80 line-through decoration-[var(--toxic-orange)]">{c.code}</span>
                <span className="text-[var(--lilac)]">{ago(c.at)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <BackButton onClick={onBack} />
    </div>
  );
}
