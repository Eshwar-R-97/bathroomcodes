import { MPLS_BOUNDS } from "./types";

/** Something on the map you can pin a bathroom code to. */
export type Candidate = {
  id: string; // "way/123"
  name: string;
  kind: string; // "cafe", "building", ...
  address?: string;
  lat: number;
  lng: number;
  /** Building outline, if we have one */
  outline?: [number, number][];
};

export type OsmElement = {
  type: "node" | "way" | "relation";
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  geometry?: { lat: number; lon: number }[];
  tags?: Record<string, string>;
  nodes?: number[];
};

// Free public Overpass servers. The main one gets overloaded, so fall back to mirrors.
const OVERPASS_SERVERS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
];

export async function overpass(query: string, signal?: AbortSignal, timeoutMs = 6000): Promise<OsmElement[] | null> {
  for (const server of OVERPASS_SERVERS) {
    if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
    try {
      // Give each server 6s, then move on to the next one.
      const perServer = AbortSignal.any([AbortSignal.timeout(timeoutMs), ...(signal ? [signal] : [])]);
      const res = await fetch(server, { method: "POST", body: new URLSearchParams({ data: query }), signal: perServer });
      if (!res.ok) continue;
      // some servers answer 200 with an HTML page or {"error": ...}: only accept real results
      const json = (await res.json().catch(() => null)) as { elements?: OsmElement[] } | null;
      if (Array.isArray(json?.elements)) return json.elements;
    } catch (err) {
      if (signal?.aborted) throw err;
    }
  }
  return null;
}

/** Last resort when every Overpass server is down: ask Nominatim what's at this point. */
async function reverseLookup(lat: number, lng: number, signal?: AbortSignal): Promise<Candidate[]> {
  const url = new URL("https://nominatim.openstreetmap.org/reverse");
  url.search = new URLSearchParams({
    lat: String(lat),
    lon: String(lng),
    format: "jsonv2",
    zoom: "18",
    addressdetails: "1",
    polygon_geojson: "1",
  }).toString();
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error("The map servers are laughing at us. Try again in a sec.");
  const r = (await res.json()) as NominatimResult & {
    error?: string;
    geojson?: { type: string; coordinates: number[][][] };
  };
  if (r.error || !r.osm_type) return [];
  const a = r.address ?? {};
  const address = a.house_number && a.road ? `${a.house_number} ${a.road}` : a.road;
  const outline =
    r.geojson?.type === "Polygon"
      ? r.geojson.coordinates[0].map(([x, y]) => [y, x] as [number, number])
      : undefined;
  return [
    {
      id: `${r.osm_type}/${r.osm_id}`,
      name: r.name || address || "Mystery Building",
      kind: (r.type ?? "building").replace(/_/g, " "),
      address,
      lat: Number(r.lat),
      lng: Number(r.lon),
      outline,
    },
  ];
}

function addressOf(tags: Record<string, string> = {}) {
  const num = tags["addr:housenumber"];
  const street = tags["addr:street"];
  return num && street ? `${num} ${street}` : street || undefined;
}

function kindOf(tags: Record<string, string> = {}) {
  const k = tags.amenity || tags.shop || tags.tourism || tags.leisure || tags.office;
  if (k) return k.replace(/_/g, " ");
  return tags.building && tags.building !== "yes" ? `${tags.building} building` : "building";
}

function pointInPolygon(lat: number, lng: number, poly: [number, number][]) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [yi, xi] = poly[i];
    const [yj, xj] = poly[j];
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** What's at this spot? Buildings under the click + named places right around it. */
export async function lookupAt(lat: number, lng: number, signal?: AbortSignal): Promise<Candidate[]> {
  const q = `[out:json][timeout:15];
way(around:25,${lat},${lng})["building"];
out tags geom;
nwr(around:40,${lat},${lng})["name"](if: is_tag("amenity")||is_tag("shop")||is_tag("tourism")||is_tag("leisure")||is_tag("office"));
out tags center;`;

  const elements = await overpass(q, signal);
  if (!elements) return reverseLookup(lat, lng, signal);

  const buildings: Candidate[] = [];
  const pois: Candidate[] = [];

  for (const el of elements) {
    const tags = el.tags ?? {};
    if (el.type === "way" && el.geometry && tags.building) {
      const outline = el.geometry.map((p) => [p.lat, p.lon] as [number, number]);
      const c = outline.reduce((a, p) => [a[0] + p[0] / outline.length, a[1] + p[1] / outline.length], [0, 0]);
      buildings.push({
        id: `way/${el.id}`,
        name: tags.name || addressOf(tags) || "Mystery Building",
        kind: kindOf(tags),
        address: addressOf(tags),
        lat: c[0],
        lng: c[1],
        outline,
      });
    } else if (tags.name) {
      const la = el.lat ?? el.center?.lat;
      const lo = el.lon ?? el.center?.lon;
      if (la == null || lo == null) continue;
      pois.push({
        id: `${el.type}/${el.id}`,
        name: tags.name,
        kind: kindOf(tags),
        address: addressOf(tags),
        lat: la,
        lng: lo,
      });
    }
  }

  const dist = (c: Candidate) => (c.lat - lat) ** 2 + (c.lng - lng) ** 2;
  // The building you actually clicked inside goes first.
  buildings.sort((a, b) => {
    const ia = a.outline && pointInPolygon(lat, lng, a.outline) ? 0 : 1;
    const ib = b.outline && pointInPolygon(lat, lng, b.outline) ? 0 : 1;
    return ia - ib || dist(a) - dist(b);
  });
  pois.sort((a, b) => dist(a) - dist(b));

  const hit = buildings[0];
  const inHit = hit?.outline ? pois.filter((p) => pointInPolygon(p.lat, p.lng, hit.outline!)) : [];
  const nearby = pois.filter((p) => !inHit.includes(p));

  // Places inside the clicked building, then the building itself, then nearby stuff.
  return [...inHit, ...(hit ? [hit] : []), ...nearby, ...buildings.slice(1, 3)].slice(0, 8);
}

type NominatimResult = {
  osm_type: "node" | "way" | "relation";
  osm_id: number;
  lat: string;
  lon: string;
  name?: string;
  display_name: string;
  type?: string;
  address?: Record<string, string>;
};

/** Search by name. Only run on submit (Nominatim's rules say no autocomplete). */
export async function searchPlaces(query: string, signal?: AbortSignal): Promise<Candidate[]> {
  const b = MPLS_BOUNDS;
  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.search = new URLSearchParams({
    q: query,
    format: "jsonv2",
    addressdetails: "1",
    limit: "8",
    bounded: "1",
    viewbox: `${b.west},${b.north},${b.east},${b.south}`,
  }).toString();
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error("Search is down. Just click the map.");
  const results = (await res.json()) as NominatimResult[];
  return results.map((r) => {
    const a = r.address ?? {};
    const address = a.house_number && a.road ? `${a.house_number} ${a.road}` : a.road;
    return {
      id: `${r.osm_type}/${r.osm_id}`,
      name: r.name || r.display_name.split(",")[0],
      kind: (r.type ?? "place").replace(/_/g, " "),
      address,
      lat: Number(r.lat),
      lng: Number(r.lon),
    };
  });
}
