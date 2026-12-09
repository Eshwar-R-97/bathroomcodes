import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import { getStore } from "@netlify/blobs";
import type { CodesFile, Leaderboard, Player, Submission } from "./types";
// Bundled into the build: the starting point for a fresh Netlify blob store.
import seedCodes from "../../data/codes.json";

/**
 * No database: just JSON files.
 *
 * - Locally they live in `data/` in this repo (codes.json, leaderboard.json). Edit by hand whenever.
 * - On Netlify the filesystem is read-only, so the same JSON lives in Netlify Blobs
 *   (store "bathroom-codes", same file names as keys). Zero setup: Netlify wires it up.
 *   The first time, the blob starts as a copy of the data/codes.json that was deployed.
 *   Force a mode with CODES_STORE=file or CODES_STORE=netlify.
 */

const onNetlify = () => {
  const forced = process.env.CODES_STORE;
  if (forced) return forced === "netlify";
  return Boolean(
    process.env.NETLIFY ||
      process.env.NETLIFY_BLOBS_CONTEXT ||
      (globalThis as { netlifyBlobsContext?: unknown }).netlifyBlobsContext,
  );
};

/* ---------- generic JSON file (local file or Netlify blob) ---------- */

const blobStore = () => getStore({ name: "bathroom-codes", consistency: "strong" });

// Serialize local writes within this process so two requests don't clobber each other.
let localQueue: Promise<unknown> = Promise.resolve();

function jsonFile<T>(name: string, empty: () => T) {
  const localPath = path.join(process.cwd(), "data", name);

  async function readLocal(): Promise<T> {
    try {
      return JSON.parse(await fs.readFile(localPath, "utf8")) as T;
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") return empty();
      throw err;
    }
  }

  async function readBlob(): Promise<{ data: T; etag?: string }> {
    const res = await blobStore().getWithMetadata(name, { type: "json" });
    if (!res) return { data: empty() };
    return { data: res.data as T, etag: res.etag };
  }

  return {
    async read(): Promise<T> {
      return onNetlify() ? (await readBlob()).data : readLocal();
    },

    async update(fn: (d: T) => T): Promise<T> {
      if (!onNetlify()) {
        const run = localQueue.then(async () => {
          const next = fn(await readLocal());
          await fs.mkdir(path.dirname(localPath), { recursive: true });
          const tmp = `${localPath}.tmp`;
          await fs.writeFile(tmp, JSON.stringify(next, null, 2) + "\n");
          await fs.rename(tmp, localPath);
          return next;
        });
        localQueue = run.catch(() => {});
        return run;
      }
      // Optimistic concurrency: only overwrite if nobody else wrote since we read.
      for (let attempt = 0; attempt < 5; attempt++) {
        const { data, etag } = await readBlob();
        const next = fn(data);
        const { modified } = await blobStore().setJSON(name, next, etag ? { onlyIfMatch: etag } : { onlyIfNew: true });
        if (modified) return next;
      }
      throw new Error("Too much chaos at once. Try again.");
    },
  };
}

/* ---------- bathroom codes ---------- */

const codesFile = jsonFile<CodesFile>("codes.json", () => structuredClone(seedCodes) as CodesFile);

export const readCodes = () => codesFile.read();

export function addCode(sub: Submission): Promise<CodesFile> {
  return codesFile.update((data) => {
    const existing = data.places[sub.placeId];
    const entry = {
      code: sub.code,
      ...(sub.kind === "open" ? { kind: "open" as const } : {}),
      ...(sub.note ? { note: sub.note } : {}),
      at: new Date().toISOString(),
    };
    data.places[sub.placeId] = {
      id: sub.placeId,
      name: sub.name,
      address: sub.address ?? existing?.address,
      lat: sub.lat,
      lng: sub.lng,
      codes: [entry, ...(existing?.codes ?? [])],
    };
    data.updatedAt = entry.at;
    return data;
  });
}

/** Someone says this code didn't work. Nothing is deleted; it just gets a strike. */
export async function reportCode(placeId: string, at: string): Promise<CodesFile | null> {
  let found = false;
  const data = await codesFile.update((d) => {
    const entry = d.places[placeId]?.codes.find((c) => c.at === at);
    if (entry) {
      entry.reports = (entry.reports ?? 0) + 1;
      found = true;
    }
    return d;
  });
  return found ? data : null;
}

/* ---------- ranked quiz leaderboard ---------- */

const boardFile = jsonFile<Leaderboard>("leaderboard.json", () => ({ version: 1, players: {} }));

export const readLeaderboard = () => boardFile.read();

const norm = (v: string) => v.toUpperCase().replace(/\s+/g, "");

/**
 * Grade a quiz answer on the server (so the leaderboard can't just be typed in)
 * and record it against the player.
 */
export async function gradeAnswer(
  playerId: string,
  name: string,
  placeId: string,
  guess: string,
): Promise<{ correct: boolean; answer: string; player: Player } | null> {
  const codes = await readCodes();
  const current = codes.places[placeId]?.codes[0];
  if (!current) return null;
  const correct = norm(guess) === norm(current.code);

  let player!: Player;
  await boardFile.update((board) => {
    const prev = board.players[playerId] ?? { name, attempts: 0, correct: 0, streak: 0, bestStreak: 0, updatedAt: "" };
    const streak = correct ? prev.streak + 1 : 0;
    player = {
      name,
      attempts: prev.attempts + 1,
      correct: prev.correct + (correct ? 1 : 0),
      streak,
      bestStreak: Math.max(prev.bestStreak, streak),
      updatedAt: new Date().toISOString(),
    };
    board.players[playerId] = player;
    return board;
  });
  return { correct, answer: current.code, player };
}
