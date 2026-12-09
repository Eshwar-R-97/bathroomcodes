# Bathroom Codes 🃏 (Minneapolis)

A community map of bathroom codes. Click a building, read its code, drop a new one.
**Nothing is verified.** Every submission is kept; the newest shows first.

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
```

## Where the codes live

There is no database. Everything is one JSON file:

- **Locally:** `data/codes.json`. Submissions write straight to it. Edit it by hand whenever.
- **On Netlify:** the server can't write files, so the same JSON lives in **Netlify Blobs**
  (store `bathroom-codes`, key `codes.json`). Netlify wires this up automatically: no setup.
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

## Stack

Next.js (frontend + API in one app) · Leaflet + OpenStreetMap tiles · Overpass/Nominatim for building lookup
· Motion for animations.

## Mascot

"The Code Jester" (`src/components/Jester.tsx`) is an original SVG character. Every placement
accepts a `src` prop to swap in your own transparent PNG art.
