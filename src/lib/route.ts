"use client";

import { overpass } from "./osm";

/**
 * Walking directions with Dijkstra's algorithm.
 *
 * 1. Download every walkable way (streets, sidewalks, paths, stairs…) in a box
 *    around start + destination from OpenStreetMap.
 * 2. Build a graph: OSM nodes are vertices, consecutive nodes on a way are
 *    edges weighted by real-world distance in meters.
 * 3. Snap start/end to the nearest graph vertices and run Dijkstra with a
 *    binary min-heap, stopping as soon as the destination is settled.
 */

export type LatLng = [number, number];
export type Route = { path: LatLng[]; meters: number; snapped: boolean };

export function haversine(a: LatLng, b: LatLng) {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b[0] - a[0]);
  const dLng = toRad(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Binary min-heap keyed by distance. */
class MinHeap {
  private ids: number[] = [];
  private keys: number[] = [];
  get size() {
    return this.ids.length;
  }
  push(id: number, key: number) {
    this.ids.push(id);
    this.keys.push(key);
    let i = this.ids.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (this.keys[parent] <= this.keys[i]) break;
      this.swap(i, parent);
      i = parent;
    }
  }
  pop(): [number, number] {
    const top: [number, number] = [this.ids[0], this.keys[0]];
    const lastId = this.ids.pop()!;
    const lastKey = this.keys.pop()!;
    if (this.ids.length) {
      this.ids[0] = lastId;
      this.keys[0] = lastKey;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < this.ids.length && this.keys[l] < this.keys[m]) m = l;
        if (r < this.ids.length && this.keys[r] < this.keys[m]) m = r;
        if (m === i) break;
        this.swap(i, m);
        i = m;
      }
    }
    return top;
  }
  private swap(a: number, b: number) {
    [this.ids[a], this.ids[b]] = [this.ids[b], this.ids[a]];
    [this.keys[a], this.keys[b]] = [this.keys[b], this.keys[a]];
  }
}

const WALKABLE =
  "^(footway|path|pedestrian|steps|living_street|residential|service|unclassified|tertiary|tertiary_link|secondary|secondary_link|primary|primary_link|cycleway|track|corridor|crossing)$";

export async function walkRoute(from: LatLng, to: LatLng, signal?: AbortSignal): Promise<Route> {
  const pad = 0.004; // ~400 m of slack around the trip
  const s = Math.min(from[0], to[0]) - pad;
  const n = Math.max(from[0], to[0]) + pad;
  const w = Math.min(from[1], to[1]) - pad * 1.4;
  const e = Math.max(from[1], to[1]) + pad * 1.4;

  const query = `[out:json][timeout:25];
way["highway"~"${WALKABLE}"]["foot"!="no"]["access"!~"^(private|no)$"](${s},${w},${n},${e});
out skel geom qt;`;
  const elements = await overpass(query, signal, 20000);
  // every map server down: as the crow flies
  if (!elements?.length) return { path: [from, to], meters: haversine(from, to), snapped: false };

  // vertices: each way carries its node ids plus their coordinates (out geom)
  const index = new Map<number, number>(); // osm node id -> vertex index
  const coords: LatLng[] = [];
  for (const el of elements) {
    if (el.type !== "way" || !el.nodes || !el.geometry) continue;
    el.nodes.forEach((id, i) => {
      if (index.has(id) || !el.geometry![i]) return;
      index.set(id, coords.length);
      coords.push([el.geometry![i].lat, el.geometry![i].lon]);
    });
  }
  // edges (undirected, weighted by meters)
  const adj: { to: number; w: number }[][] = coords.map(() => []);
  for (const el of elements) {
    if (el.type !== "way" || !el.nodes) continue;
    for (let i = 1; i < el.nodes.length; i++) {
      const a = index.get(el.nodes[i - 1]);
      const b = index.get(el.nodes[i]);
      if (a == null || b == null) continue;
      const d = haversine(coords[a], coords[b]);
      adj[a].push({ to: b, w: d });
      adj[b].push({ to: a, w: d });
    }
  }

  const nearest = (p: LatLng) => {
    let best = -1;
    let bestD = Infinity;
    for (let i = 0; i < coords.length; i++) {
      if (!adj[i].length) continue;
      const d = haversine(p, coords[i]);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  };
  const src = nearest(from);
  const dst = nearest(to);
  if (src < 0 || dst < 0) return { path: [from, to], meters: haversine(from, to), snapped: false };

  // Dijkstra
  const dist = new Float64Array(coords.length).fill(Infinity);
  const prev = new Int32Array(coords.length).fill(-1);
  const done = new Uint8Array(coords.length);
  const heap = new MinHeap();
  dist[src] = 0;
  heap.push(src, 0);
  while (heap.size) {
    const [u, d] = heap.pop();
    if (done[u]) continue;
    done[u] = 1;
    if (u === dst) break;
    for (const { to: v, w: weight } of adj[u]) {
      const nd = d + weight;
      if (nd < dist[v]) {
        dist[v] = nd;
        prev[v] = u;
        heap.push(v, nd);
      }
    }
  }

  if (!Number.isFinite(dist[dst])) {
    // disconnected graph (rare): straight line as a fallback
    return { path: [from, to], meters: haversine(from, to), snapped: false };
  }

  const path: LatLng[] = [];
  for (let v = dst; v !== -1; v = prev[v]) path.push(coords[v]);
  path.reverse();
  // stitch on the off-graph bits from your real position / the building itself
  return {
    path: [from, ...path, to],
    meters: dist[dst] + haversine(from, coords[src]) + haversine(coords[dst], to),
    snapped: true,
  };
}
