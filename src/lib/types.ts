export type CodeEntry = {
  /** The keypad code, or "OPEN" when kind is "open". */
  code: string;
  /** "open" = no code needed, the bathroom is free to use. */
  kind?: "code" | "open";
  note?: string;
  /** ISO timestamp of when someone submitted it. Nobody checked it. Also used as the code's id. */
  at: string;
  /** How many people flagged this code as not working. */
  reports?: number;
};

export type Place = {
  /** OpenStreetMap id, e.g. "way/123456" or "node/987" */
  id: string;
  name: string;
  address?: string;
  lat: number;
  lng: number;
  /** Newest first. Every submission is kept. */
  codes: CodeEntry[];
  /** Fictional sample data (scripts/demo-data.mjs). */
  demo?: boolean;
};

export type CodesFile = {
  version: 1;
  updatedAt: string;
  places: Record<string, Place>;
};

export type Submission = {
  placeId: string;
  name: string;
  address?: string;
  lat: number;
  lng: number;
  code: string;
  kind?: "code" | "open";
  note?: string;
};

/** Roughly Minneapolis, with a little slack around the edges. */
export const MPLS_BOUNDS = {
  south: 44.86,
  west: -93.35,
  north: 45.07,
  east: -93.17,
};

export const MPLS_CENTER: [number, number] = [44.9778, -93.265];

/* ---------- ranked quiz ---------- */

export type Player = {
  name: string;
  attempts: number;
  correct: number;
  streak: number;
  bestStreak: number;
  updatedAt: string;
};

export type Leaderboard = {
  version: 1;
  /** keyed by an anonymous random id stored in the player's browser */
  players: Record<string, Player>;
};

/** Need at least this many answers to show up on the accuracy leaderboard. */
export const MIN_ATTEMPTS = 10;
