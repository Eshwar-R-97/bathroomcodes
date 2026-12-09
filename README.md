# Bathroom Codes 🃏 (Minneapolis)

A community map of bathroom codes. Click a building, read its code, drop a new one.
**Nothing is verified.** Every submission is kept; the newest shows first.

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
```

## Where the codes live

There is no database. Everything is JSON files (`codes.json`, plus `leaderboard.json` for the ranked quiz):

- **Locally:** `data/codes.json`. Submissions write straight to it. Edit it by hand whenever.
- **On Netlify:** the server can't write files, so the same JSON lives in **Netlify Blobs**
  (store `bathroom-codes`, key `codes.json`). Netlify wires this up automatically: no setup.
  The first time the live site runs, the blob starts as a copy of the deployed `data/codes.json`;
  after that the blob is the source of truth (redeploying doesn't overwrite it).
  Grab the live file anytime from `/api/codes`.
- **Simultaneous submissions:** locally, writes go through a queue in the server process.
  On Netlify, each write is compare-and-swap: it only lands if nobody else wrote since it read,
  otherwise it re-reads and retries (up to 5×). Two people submitting at once never overwrite each other.
- Force either mode with `CODES_STORE=file` or `CODES_STORE=netlify`.

Shape:

```json
{ "version": 1, "updatedAt": "...", "places": {
    "way/123": { "id": "way/123", "name": "Some Cafe", "lat": 44.97, "lng": -93.27,
                 "codes": [{ "code": "1234#", "note": "ask for key", "at": "..." }] } } }
```

## Demo data

`data/codes.json` ships with ~30 **real Minneapolis places (from OpenStreetMap) with made-up codes**,
just so the map and cards have something to show. They're tagged `"demo": true`.
Remove them before sharing the site widely, so nobody tries a fake code at a real business.

```bash
node scripts/demo-data.mjs           # replace demo places with a fresh random set
node scripts/demo-data.mjs --remove  # remove all demo places
```

## Deploy (free) on Netlify

1. Push this repo to GitHub.
2. Netlify → **Add new site → Import from Git** → pick the repo. Defaults are fine (Next.js is detected).
3. Done. Codes submitted on the live site are stored in Netlify Blobs.

## Quests

The jester hands out quests from the **QUESTS** card. Accept one and the app downloads the
walkable street network around you from OpenStreetMap and runs **Dijkstra's algorithm**
(`src/lib/route.ts`) to draw the walking route. When you arrive (GPS within 40 m, or tap HERE),
the jester demands the bathroom code, and it goes straight into the codes file.

## Stack

Next.js (frontend + API in one app) · Leaflet + OpenStreetMap tiles · Overpass/Nominatim for building lookup
· Motion for animations.

## Mascot

"The Code Jester" (`src/components/Jester.tsx`) is an original SVG character. Every placement
accepts a `src` prop to swap in your own transparent PNG art.
