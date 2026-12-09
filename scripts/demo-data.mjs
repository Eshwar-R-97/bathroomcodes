// Adds (or removes) obviously-fictional demo bathrooms in data/codes.json.
//   node scripts/demo-data.mjs          -> add demo places
//   node scripts/demo-data.mjs --remove -> remove them all
// Demo places use node ids starting at 990000000000 (far beyond real OSM ids)
// and carry demo: true, so they never collide with real buildings.
import { readFileSync, writeFileSync } from "node:fs";

const FILE = new URL("../data/codes.json", import.meta.url);
const data = JSON.parse(readFileSync(FILE, "utf8"));
const BASE = 990000000000;

for (const id of Object.keys(data.places)) if (data.places[id].demo) delete data.places[id];

if (!process.argv.includes("--remove")) {
  const NAMES = [
    "The Clown Car Café", "Jester's Pawn & Pizza", "Big Top Burrito Barn", "Honk Honk Hot Dogs",
    "The Rubber Chicken Library", "Squeaky Shoe Outlet", "Pie-in-the-Face Bakery", "Balloon Animal Hospital",
    "Seltzer Bottle Brewery", "Unicycle Repair Co.", "The Whoopee Cushion Lounge", "Juggler's Gym",
    "Confetti Cannon Arcade", "Tiny Bicycle Bistro", "Greasepaint Gas & Go", "The Laughing Gargoyle Pub",
    "Trapdoor Thrift", "Fun House Mirror Museum", "Calliope Coffee", "Hall of Mirrors Hostel",
    "Cotton Candy Coworking", "Knife Thrower's Diner", "Banana Peel Bowling", "Spinning Plate Sushi",
    "Mime Time Laundromat",
  ];
  const DIGITS = () => String(Math.floor(1000 + Math.random() * 9000));
  const code = () => DIGITS() + (Math.random() < 0.4 ? "#" : Math.random() < 0.2 ? "*" : "");
  const daysAgo = (d) => new Date(Date.now() - d * 86400000 - Math.random() * 86400000).toISOString();
  const NOTES = ["ask for key", "men’s room", "women’s room", "back hallway", "buy something first", undefined, undefined, undefined];
  const rnd = (a, b) => a + Math.random() * (b - a);

  NAMES.forEach((name, i) => {
    const id = `node/${BASE + i + 1}`;
    const versions = 1 + Math.floor(Math.random() * (i % 4 === 0 ? 5 : 2));
    const codes = [];
    let age = rnd(0, 20);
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
      age += rnd(5, 120);
    }
    data.places[id] = {
      id,
      name,
      lat: +rnd(44.90, 45.03).toFixed(5),
      lng: +rnd(-93.32, -93.20).toFixed(5),
      codes, // newest first
      demo: true,
    };
  });
}

data.updatedAt = new Date().toISOString();
writeFileSync(FILE, JSON.stringify(data, null, 2) + "\n");
const demo = Object.values(data.places).filter((p) => p.demo).length;
console.log(`demo places: ${demo} · total places: ${Object.keys(data.places).length}`);
