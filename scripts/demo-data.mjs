// Gives real Minneapolis places (from OpenStreetMap) FAKE bathroom codes, for demo/fun.
//   node scripts/demo-data.mjs          -> replace demo places with a fresh random set
//   node scripts/demo-data.mjs --remove -> remove all demo places
// Every demo place is tagged demo: true. Real user submissions are never touched.
import { readFileSync, writeFileSync } from "node:fs";

const FILE = new URL("../data/codes.json", import.meta.url);
const COUNT = 30;
const data = JSON.parse(readFileSync(FILE, "utf8"));

for (const id of Object.keys(data.places)) if (data.places[id].demo) delete data.places[id];

if (!process.argv.includes("--remove")) {
  const query = `[out:json][timeout:60];
nwr["name"]["amenity"~"^(cafe|restaurant|fast_food|bar|pub|library|ice_cream)$"](44.93,-93.31,45.00,-93.21);
out center tags;`;
  const servers = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
    "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
    "https://overpass.private.coffee/api/interpreter",
  ];
  let elements = null;
  for (const s of servers) {
    try {
      const res = await fetch(s, {
        method: "POST",
        body: new URLSearchParams({ data: query }),
        headers: { "User-Agent": "bathroomcodes-demo-seed/1.0" },
      });
      // some mirrors answer 200 with an XML/HTML error page, so insist on JSON
      if (res.ok && (res.headers.get("content-type") ?? "").includes("json")) {
        elements = (await res.json()).elements;
        console.log(`got ${elements.length} places from ${new URL(s).host}`);
        break;
      }
    } catch {}
  }
  if (!elements) throw new Error("All Overpass servers failed, try again in a minute.");

  const pool = elements
    .map((e) => ({
      id: `${e.type}/${e.id}`,
      name: e.tags.name,
      lat: e.lat ?? e.center?.lat,
      lng: e.lon ?? e.center?.lon,
      address: e.tags["addr:housenumber"] && e.tags["addr:street"] ? `${e.tags["addr:housenumber"]} ${e.tags["addr:street"]}` : undefined,
    }))
    .filter((p) => p.lat && p.lng && !data.places[p.id]);

  // spread picks around the city: shuffle, then skip anything within ~300m of a pick
  pool.sort(() => Math.random() - 0.5);
  const picks = [];
  for (const p of pool) {
    if (picks.every((q) => Math.hypot(p.lat - q.lat, (p.lng - q.lng) * 0.7) > 0.003)) picks.push(p);
    if (picks.length === COUNT) break;
  }

  const code = () => String(Math.floor(1000 + Math.random() * 9000)) + (Math.random() < 0.4 ? "#" : Math.random() < 0.2 ? "*" : "");
  const daysAgo = (d) => new Date(Date.now() - d * 86400000 - Math.random() * 86400000).toISOString();
  const NOTES = ["ask for key", "men’s room", "women’s room", "back hallway", "buy something first", undefined, undefined, undefined];

  picks.forEach((p, i) => {
    const versions = 1 + Math.floor(Math.random() * (i % 4 === 0 ? 5 : 2));
    const codes = [];
    let age = Math.random() * 20;
    for (let v = 0; v < versions; v++) {
      const open = Math.random() < 0.15;
      const note = NOTES[Math.floor(Math.random() * NOTES.length)];
      codes.push({
        code: open ? "OPEN" : code(),
        ...(open ? { kind: "open" } : {}),
        ...(note && !open ? { note } : {}),
        at: daysAgo(age),
        ...(Math.random() < 0.3 ? { reports: 1 + Math.floor(Math.random() * 6) } : {}),
      });
      age += 5 + Math.random() * 115;
    }
    data.places[p.id] = { id: p.id, name: p.name, ...(p.address ? { address: p.address } : {}), lat: p.lat, lng: p.lng, codes, demo: true };
  });
}

data.updatedAt = new Date().toISOString();
writeFileSync(FILE, JSON.stringify(data, null, 2) + "\n");
const demo = Object.values(data.places).filter((p) => p.demo);
console.log(`demo places: ${demo.length} · total places: ${Object.keys(data.places).length}`);
console.log(demo.slice(0, 8).map((p) => `${p.name} -> ${p.codes[0].code}`).join("\n"));
