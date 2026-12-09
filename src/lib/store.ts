import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import { getStore } from "@netlify/blobs";
import type { CodesFile, Submission } from "./types";

/**
 * The whole "database" is one JSON file.
 *
 * - Locally it's `data/codes.json` in this repo. Edit it by hand whenever.
 * - On Netlify the filesystem is read-only, so the same JSON lives in Netlify Blobs
 *   (store "bathroom-codes", key "codes.json"). Zero setup: Netlify wires it up.
 *   Force a mode with CODES_STORE=file or CODES_STORE=netlify.
 */

const LOCAL_FILE = path.join(process.cwd(), "data", "codes.json");
const BLOB_PATH = "codes.json";

const empty = (): CodesFile => ({
  version: 1,
  updatedAt: new Date().toISOString(),
  places: {},
});

const onNetlify = () => {
  const forced = process.env.CODES_STORE;
  if (forced) return forced === "netlify";
  return Boolean(
    process.env.NETLIFY ||
      process.env.NETLIFY_BLOBS_CONTEXT ||
      (globalThis as { netlifyBlobsContext?: unknown }).netlifyBlobsContext,
  );
};

export async function readCodes(): Promise<CodesFile> {
  return onNetlify() ? (await readBlob()).data : readLocal();
}

export async function addCode(sub: Submission): Promise<CodesFile> {
  const apply = (data: CodesFile) => {
    const existing = data.places[sub.placeId];
    const entry = {
      code: sub.code,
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
  };
  return onNetlify() ? updateBlob(apply) : updateLocal(apply);
}

// ---------- local file ----------

async function readLocal(): Promise<CodesFile> {
  try {
    return JSON.parse(await fs.readFile(LOCAL_FILE, "utf8")) as CodesFile;
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return empty();
    throw err;
  }
}

// Serialize writes within this process so two submissions don't clobber each other.
let localQueue: Promise<unknown> = Promise.resolve();

function updateLocal(fn: (d: CodesFile) => CodesFile): Promise<CodesFile> {
  const run = localQueue.then(async () => {
    const next = fn(await readLocal());
    await fs.mkdir(path.dirname(LOCAL_FILE), { recursive: true });
    const tmp = `${LOCAL_FILE}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(next, null, 2) + "\n");
    await fs.rename(tmp, LOCAL_FILE);
    return next;
  });
  localQueue = run.catch(() => {});
  return run;
}

// ---------- Netlify Blobs ----------

const blobStore = () => getStore({ name: "bathroom-codes", consistency: "strong" });

async function readBlob(): Promise<{ data: CodesFile; etag?: string }> {
  const res = await blobStore().getWithMetadata(BLOB_PATH, { type: "json" });
  if (!res) return { data: empty() };
  return { data: res.data as CodesFile, etag: res.etag };
}

async function updateBlob(fn: (d: CodesFile) => CodesFile): Promise<CodesFile> {
  // Optimistic concurrency: only overwrite if nobody else wrote since we read.
  for (let attempt = 0; attempt < 5; attempt++) {
    const { data, etag } = await readBlob();
    const next = fn(data);
    const { modified } = await blobStore().setJSON(
      BLOB_PATH,
      next,
      etag ? { onlyIfMatch: etag } : { onlyIfNew: true },
    );
    if (modified) return next;
  }
  throw new Error("Too much chaos at once. Try again.");
}
