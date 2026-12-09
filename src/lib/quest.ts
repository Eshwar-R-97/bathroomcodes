"use client";

import { useSyncExternalStore } from "react";
import type { LatLng } from "./route";

/** Shared quest state (deck panel, map route, on-map HUD), persisted in localStorage. */

export type Target = { id: string; name: string; lat: number; lng: number; address?: string };

export type Quest = {
  text: string;
  points: number;
  target: Target;
  startedAt: string;
};

export type QuestState = {
  points: number;
  done: { text: string; at: string }[];
  current: Quest | null;
  /** accepted: navigating there */
  phase: "offered" | "routing" | "enroute" | "arrived";
  route: { path: LatLng[]; meters: number } | null;
  error?: string;
};

const KEY = "quest-state-v2";
const initial: QuestState = { points: 0, done: [], current: null, phase: "offered", route: null };

let state: QuestState = initial;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null");
    // a route in progress survives reloads; "routing" can't (the request died)
    if (saved) state = { ...initial, ...saved, phase: saved.phase === "routing" ? "offered" : saved.phase };
  } catch {}
}

export function setQuest(next: Partial<QuestState> | ((s: QuestState) => Partial<QuestState>)) {
  load();
  state = { ...state, ...(typeof next === "function" ? next(state) : next) };
  localStorage.setItem(KEY, JSON.stringify(state));
  listeners.forEach((l) => l());
}

export function getQuest() {
  load();
  return state;
}

export function useQuest() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    getQuest,
    () => initial,
  );
}

export const QUEST_RANKS: [number, string][] = [
  [0, "HENCHCLOWN"],
  [50, "MENACE"],
  [150, "AGENT OF CHAOS"],
  [300, "SUPERVILLAIN"],
  [600, "ARCH-NEMESIS OF PLUMBING"],
];
export const questRank = (points: number) => [...QUEST_RANKS].reverse().find(([min]) => points >= min)![1];
