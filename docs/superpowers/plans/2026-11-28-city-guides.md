# City Guides Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a city guide for Antwerp at `/guides/antwerpen`: a stylised SVG city map with one walking route, numbered stops, nearby tips, and Google Maps links. Add an overview page at `/guides`.

**Architecture:** Each guide is one YAML file in `web/content/cities/`, loaded and validated by `web/src/lib/data.ts`. A one-shot script (`web/scripts/fetch-city.ts`) pulls OpenStreetMap water, parks and streets (Overpass) plus a walking route (OSRM foot profile) into a committed JSON file. A server component draws that JSON as SVG with no client JS. The pages are static (`output: 'export'`).

**Tech Stack:** Next.js 16 (App Router, static export), React 19, TypeScript, d3-geo, lucide-react, js-yaml, Tailwind 4, vitest (jsdom), Playwright. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-11-28-city-guides-design.md`

## Global Constraints

- **No new dependencies.** d3-geo, lucide-react and js-yaml are already installed.
- Run every command from `web/` (`cd web` first). The package manager is pnpm.
- **Next.js 16 differs from older versions.** Read the relevant guide in `web/node_modules/next/dist/docs/` before writing page code. Route `params` is a `Promise`.
- **Static export:** `generateStaticParams` must return at least one param. An empty array breaks `pnpm build`.
- **Coordinates** are always `[lng, lat]` in YAML, types and JSON, the same as trips.
- **Site text** is English.
- **No client JS for the guide feature.** No `'use client'` in any new file, and no map tiles or API keys.
- **Palette** (from the existing pages and `TripSchematicMap`):
  - purple `#4C3A7A`, orange `#F57D50`, teal `#2A9D8F`
  - page background `#F4F1ED`
  - map land `#F7F5F0`, water `#CFE6E6` with stroke `#9CCBCB`, outlines `#D6D1C4`
- **Commits:** every commit message ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Deviations from the spec (small, decided while planning)

- `coverImage` is **optional**. No Antwerp photo exists yet, so the hero falls back to a purple background.
- New optional `labels: [{ text, location }]` per guide places map labels by hand, such as "Scheldt" or "Eilandje". A computed position for the river label lands off-frame for a river that runs far beyond the map.
- Water and parks are stored as **plain outer rings** (`GeoPoint[][]`), not GeoJSON features. Holes are dropped.
- Coordinates are rounded to **5 decimals (~1 m)**, not ~10 m. At 800 px across ~3 km, 10 m is 2–3 px of visible jitter on streets.
- The map uses the fixed light palette of `TripSchematicMap`. That component has no dark variant either.

## Review Focus

1. **Two stops a few metres apart** (for example Grote Markt and the cathedral): the markers must not cover each other. Pinned by a test in Task 5.
2. **Production build while every guide is `draft`:** `pnpm build` must pass and no draft content may appear in `out/`. Pinned by the build step in Task 6.
3. **A stop moved or added in YAML without re-running the script:** CI must fail with a message that names the command to run. Pinned by a test in Task 3.
4. **Broken YAML** (missing `location`, a typo in an extra's `type`, a walk with fewer than 2 stops): the build must fail and name the file and the stop. Pinned by a test in Task 1.
5. **A walk with more stops than Google Maps accepts as waypoints:** the walk becomes several chained links, each starting where the previous one ended. Pinned by a test in Task 4.

---

### Task 1: Content model, Antwerp content, loader with validation

**Files:**
- Modify: `web/src/types/content.ts` (append at end)
- Create: `web/src/lib/guideExtras.ts`
- Modify: `web/src/lib/data.ts`
- Create: `web/content/countries/belgium.yml`
- Create: `web/content/cities/antwerpen.yml`
- Test: `web/src/lib/data.test.ts`

**Interfaces:**
- Produces (types, `@/types/content`): `GuideExtraType`, `GuideStop`, `GuideExtra`, `MapLabel`, `CityGuide`, `CityMap`, all exactly as in Step 3.
- Produces (`@/lib/guideExtras`): `EXTRA_META: Record<GuideExtraType, { label: string; Icon: LucideIcon }>` and `EXTRA_TYPES: GuideExtraType[]` (order: eat, drink, shop, see).
- Produces (`@/lib/data`):
  - `data.getGuides(): Promise<CityGuide[]>`
  - `data.getGuide(slug: string): Promise<CityGuide | null>`
  - `data.getGuideSlugs(): Promise<string[]>`
  - `data.getCityMap(slug: string): Promise<CityMap | null>`
  - `checkGuide(raw: any, slug: string): void` (throws)

- [ ] **Step 1: Write the failing test**

Create `web/src/lib/data.test.ts`:

```ts
import { expect, test } from 'vitest'
import { checkGuide, data } from './data'

const stop = (name: string) => ({ name, location: [4.4, 51.2] })

test('antwerpen loads with its country resolved and galleries as arrays', async () => {
  const g = await data.getGuide('antwerpen')
  expect(g?.country?.name).toBe('Belgium')
  expect(g!.stops.length).toBeGreaterThanOrEqual(2)
  expect(g!.stops.every((s) => Array.isArray(s.gallery))).toBe(true)
  expect(Array.isArray(g!.extras)).toBe(true)
  expect(Array.isArray(g!.labels)).toBe(true)
})

test('unknown guide is null', async () => {
  expect(await data.getGuide('nope')).toBeNull()
})

test('checkGuide names the file and the stop on bad content', () => {
  expect(() => checkGuide({ stops: [stop('A')] }, 'x')).toThrow('content/cities/x.yml: a walk needs at least 2 stops')
  expect(() => checkGuide({ stops: [stop('A'), { name: 'B', location: [4.4] }] }, 'x')).toThrow(
    'content/cities/x.yml: stop 2 needs a name and location: [lng, lat]',
  )
  expect(() =>
    checkGuide({ stops: [stop('A'), stop('B')], extras: [{ name: 'C', location: [4.4, 51.2], type: 'bar' }] }, 'x'),
  ).toThrow('content/cities/x.yml: extra 1 needs a name, location: [lng, lat] and type: eat | drink | shop | see')
  expect(() => checkGuide({ stops: [stop('A'), stop('B')] }, 'x')).not.toThrow()
})
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm exec vitest run src/lib/data.test.ts`
Expected: FAIL. `checkGuide` is not exported, or `getGuide` is not a function.

- [ ] **Step 3: Add the types**

Append to `web/src/types/content.ts`:

```ts
export type GuideExtraType = 'eat' | 'drink' | 'shop' | 'see'

/** One stop on a city guide's walk, in walking order. */
export interface GuideStop {
  name: string
  location: GeoPoint
  description?: string
  tips?: string // markdown
  gallery: MediaItem[]
}

/** A loose tip near the walk: drawn as an icon, not part of the route line. */
export interface GuideExtra {
  name: string
  type: GuideExtraType
  location: GeoPoint
  description?: string
}

/** Hand-placed text on the city map ("Scheldt", "Eilandje"). */
export interface MapLabel {
  text: string
  location: GeoPoint
}

export interface CityGuide {
  id: string
  slug: string
  title: string
  status: 'draft' | 'coming_soon' | 'published'
  country?: Country
  coverImage?: MediaItem
  description?: string
  walk: { distance?: string; duration?: string }
  stops: GuideStop[]
  extras: GuideExtra[]
  labels: MapLabel[]
}

/** Generated by scripts/fetch-city.ts into src/data/cities/<slug>.json. */
export interface CityMap {
  bbox: [number, number, number, number] // [west, south, east, north]
  stops: GeoPoint[] // the stop locations this file was generated from
  water: GeoPoint[][] // one closed outer ring per shape, holes dropped
  parks: GeoPoint[][]
  streets: { kind: string; coords: GeoPoint[] }[] // kind: primary | secondary | tertiary | pedestrian
  path: GeoPoint[] // the walking route through all stops
  distanceM: number
}
```

- [ ] **Step 4: Add the extra-type metadata**

Create `web/src/lib/guideExtras.ts`:

```ts
import { Beer, Landmark, ShoppingBag, Utensils, type LucideIcon } from 'lucide-react'
import type { GuideExtraType } from '@/types/content'

/** Label and icon per kind of loose tip; shared by the map, its legend and the "Also nearby" list. */
export const EXTRA_META: Record<GuideExtraType, { label: string; Icon: LucideIcon }> = {
  eat: { label: 'Eat', Icon: Utensils },
  drink: { label: 'Drink', Icon: Beer },
  shop: { label: 'Shop', Icon: ShoppingBag },
  see: { label: 'See', Icon: Landmark },
}

export const EXTRA_TYPES = Object.keys(EXTRA_META) as GuideExtraType[]
```

- [ ] **Step 5: Extend the loader**

In `web/src/lib/data.ts`:

1. Change the first two import lines to:

```ts
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import yaml from 'js-yaml'
import type { Trip, Country, Accommodation, MediaItem, CityGuide, CityMap } from '@/types/content'
import { EXTRA_TYPES } from '@/lib/guideExtras'
```

2. Directly after the `const trips = new Map(...)` block, add:

```ts
const isPoint = (p: unknown) =>
  Array.isArray(p) && p.length === 2 && p.every((n) => typeof n === 'number' && Number.isFinite(n))

/** Content mistakes fail the build with the file and stop named, instead of rendering a map with a hole in it. */
export function checkGuide(raw: any, slug: string): void {
  const where = `content/cities/${slug}.yml`
  if (!Array.isArray(raw?.stops) || raw.stops.length < 2) throw new Error(`${where}: a walk needs at least 2 stops`)
  raw.stops.forEach((s: any, i: number) => {
    if (!s?.name || !isPoint(s.location)) throw new Error(`${where}: stop ${i + 1} needs a name and location: [lng, lat]`)
  })
  ;(raw.extras ?? []).forEach((e: any, i: number) => {
    if (!e?.name || !isPoint(e.location) || !EXTRA_TYPES.includes(e.type))
      throw new Error(`${where}: extra ${i + 1} needs a name, location: [lng, lat] and type: ${EXTRA_TYPES.join(' | ')}`)
  })
}

function hydrateGuide(raw: any, slug: string): CityGuide {
  checkGuide(raw, slug)
  return {
    ...raw,
    id: slug,
    slug,
    country: raw.country ? countries.get(raw.country) : undefined,
    coverImage: media(raw.coverImage),
    walk: raw.walk ?? {},
    stops: raw.stops.map((s: any) => ({
      ...s,
      gallery: (s.gallery ?? []).map((f: string) => media(f)).filter(Boolean),
    })),
    extras: raw.extras ?? [],
    labels: raw.labels ?? [],
  }
}

const guides = new Map([...loadDir<any>('cities')].map(([slug, g]) => [slug, hydrateGuide(g, slug)] as const))
```

3. Change the `visible` helper so it works for guides as well:

```ts
const visible = (t: { status: Trip['status'] }) => !IS_PROD || t.status === 'published' || t.status === 'coming_soon'
```

4. Add these members to the `data` object, after `getTripSlugs`:

```ts
  getGuides: async (): Promise<CityGuide[]> => [...guides.values()].filter(visible),

  getGuide: async (slug: string): Promise<CityGuide | null> => {
    const guide = guides.get(slug)
    if (!guide) return null
    return IS_PROD && guide.status !== 'published' ? null : guide
  },

  /** Slugs of the guides that get their own page in a production build. */
  getGuideSlugs: async (): Promise<string[]> => [...guides.values()].filter(visible).map((g) => g.slug),

  /** The OSM map data for a guide, or null if scripts/fetch-city.ts hasn't been run for it yet. */
  getCityMap: async (slug: string): Promise<CityMap | null> => {
    const file = join(process.cwd(), 'src', 'data', 'cities', `${slug}.json`)
    return existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as CityMap) : null
  },
```

- [ ] **Step 6: Add Belgium and the Antwerp draft**

Create `web/content/countries/belgium.yml`:

```yaml
name: Belgium
countryCode: BEL
capital: Brussels
capitalLocation:
  - 4.3517
  - 50.8503
currency: EUR
currencyName: Euro
officialLanguages:
  - language: Dutch
  - language: French
  - language: German
visaRequirements: "From EU: no visa requirements"
safetyLevel: very_safe
bestTimeToVisit:
  - april
  - may
  - june
  - september
```

Create `web/content/cities/antwerpen.yml`. This is a starting proposal: the site owner checks every coordinate and rewrites the text.

```yaml
# Draft proposal: check each location (Google Maps → right-click → copy "lat, lng", then swap to [lng, lat])
# and rewrite the texts. After moving or adding a stop, re-run: pnpm tsx scripts/fetch-city.ts antwerpen
title: Antwerp
status: draft
country: belgium
description: "One walking day through Antwerp, from the railway cathedral through the old town to the docks."
walk:
  distance: 4 km
  duration: 3–4 hours (without stops)
stops:
  - name: Antwerpen-Centraal
    location: [4.4211, 51.2172]
    description: "Start under the dome of what is often called the most beautiful station in the world."
  - name: Meir
    location: [4.4090, 51.2182]
    description: "Antwerp's main shopping street, lined with grand 18th and 19th century buildings."
  - name: Rubenshuis
    location: [4.4105, 51.2174]
    description: "The home and studio of Peter Paul Rubens, with a baroque garden."
  - name: Groenplaats
    location: [4.4013, 51.2193]
    description: "Square with a statue of Rubens and the best view of the cathedral tower."
  - name: Cathedral of Our Lady
    location: [4.4005, 51.2203]
    description: "Gothic cathedral holding four Rubens paintings."
  - name: Grote Markt
    location: [4.3996, 51.2213]
    description: "The guild houses, the city hall and the Brabo fountain."
  - name: Vleeshuis
    location: [4.3990, 51.2228]
    description: "The old butchers' guild hall, now a museum of music and sound."
  - name: Het Steen
    location: [4.3972, 51.2227]
    description: "The medieval castle on the Scheldt, with a walk along the river quays."
  - name: Sint-Pauluskerk
    location: [4.4012, 51.2240]
    description: "Church with a baroque interior and a calvary garden."
  - name: MAS
    location: [4.4048, 51.2289]
    description: "Museum aan de Stroom. The rooftop is free and looks out over the city and the port."
  - name: Red Star Line Museum
    location: [4.4030, 51.2331]
    description: "The story of the emigrants who left Europe for America from this quay."
extras:
  - name: Frituur No. 1
    type: eat
    location: [4.3986, 51.2198]
    description: "Belgian fries done properly."
  - name: Café Kulminator
    type: drink
    location: [4.4005, 51.2155]
    description: "Beer bar with a cellar of aged bottles."
  - name: Het Elfde Gebod
    type: drink
    location: [4.4008, 51.2206]
    description: "Bar full of religious statues at the foot of the cathedral."
  - name: Kloosterstraat
    type: shop
    location: [4.3940, 51.2173]
    description: "Street of antique, vintage and design shops."
  - name: Plantin-Moretus Museum
    type: see
    location: [4.3976, 51.2183]
    description: "Printing house and UNESCO world heritage site, with the oldest printing presses in the world."
labels:
  - text: Scheldt
    location: [4.3935, 51.2235]
  - text: Eilandje
    location: [4.4065, 51.2315]
```

- [ ] **Step 7: Run the tests to verify they pass**

Run: `pnpm exec vitest run src/lib/data.test.ts`
Expected: PASS (3 tests).

- [ ] **Step 8: Typecheck, lint, full unit suite**

Run: `pnpm run typecheck && pnpm run lint && pnpm run test:int`
Expected: all pass. Fix any lint error the new `any` usages raise in the same style `data.ts` already uses for trips.

- [ ] **Step 9: Commit**

```bash
git add src/types/content.ts src/lib/guideExtras.ts src/lib/data.ts src/lib/data.test.ts content/countries/belgium.yml content/cities/antwerpen.yml
git commit -m "Add city guide content model and Antwerp draft

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: OSM geometry helpers

**Files:**
- Create: `web/scripts/osm.ts`
- Test: `web/scripts/osm.test.ts`
- Modify: `web/vitest.config.mts` (the `include` line)

**Interfaces:**
- Produces (`./osm`, used only by `scripts/fetch-city.ts`):
  - `type P = [number, number]`
  - `isClosed(ring: P[]): boolean`
  - `stitch(lines: P[][]): P[][]`
  - `tidy(line: P[]): P[]`
  - `clamp(line: P[], box: [number, number, number, number]): P[]`
  - `fixWinding(ring: P[]): P[]`

- [ ] **Step 1: Let vitest pick up script tests**

In `web/vitest.config.mts`, change:

```ts
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
```

to:

```ts
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx', 'scripts/**/*.test.ts'],
```

- [ ] **Step 2: Write the failing test**

Create `web/scripts/osm.test.ts`:

```ts
import { expect, test } from 'vitest'
import { clamp, fixWinding, isClosed, stitch, tidy, type P } from './osm'

test('stitch joins fragments end to end, reversing where needed, and drops ones that never close', () => {
  const a: P[] = [[0, 0], [1, 0], [1, 1]]
  const b: P[] = [[0, 0], [0, 1], [1, 1]] // runs the other way round
  const dangling: P[] = [[5, 5], [6, 6]]
  const rings = stitch([a, dangling, b])
  expect(rings).toEqual([[[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]]])
  expect(isClosed(rings[0])).toBe(true)
})

test('stitch passes already-closed ways through', () => {
  const ring: P[] = [[0, 0], [1, 0], [1, 1], [0, 0]]
  expect(stitch([ring])).toEqual([ring])
})

test('clamp pulls outside points onto the box edge', () => {
  expect(clamp([[-5, 0.5], [0.5, 0.5], [9, 9]], [0, 0, 1, 1])).toEqual([[0, 0.5], [0.5, 0.5], [1, 1]])
})

test('tidy rounds to 5 decimals and drops repeated points', () => {
  expect(tidy([[4.123456, 51.000001], [4.123459, 51.000004], [4.2, 51.1]])).toEqual([[4.12346, 51], [4.2, 51.1]])
})

test('fixWinding flips rings d3 would read as "the whole globe except this"', () => {
  const ccw: P[] = [[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]]
  const cw = [...ccw].reverse()
  expect(fixWinding(ccw)).toEqual(cw)
  expect(fixWinding(cw)).toBe(cw)
})
```

- [ ] **Step 3: Run the test to verify it fails**

Run: `pnpm exec vitest run scripts/osm.test.ts`
Expected: FAIL. Cannot find module `./osm`.

- [ ] **Step 4: Implement**

Create `web/scripts/osm.ts`:

```ts
// Geometry helpers for scripts/fetch-city.ts: turn Overpass ways and multipolygon members into rings CityGuideMap can fill.
import { geoArea } from 'd3-geo'

export type P = [number, number] // [lng, lat]

const same = (a: P, b: P) => a[0] === b[0] && a[1] === b[1]

export const isClosed = (ring: P[]) => ring.length >= 4 && same(ring[0], ring[ring.length - 1])

/** Joins way fragments that share end points into closed rings (OSM splits big outlines over many ways). Fragments that never close are dropped. */
export function stitch(lines: P[][]): P[][] {
  const pool = lines.map((l) => [...l])
  const rings: P[][] = []
  while (pool.length) {
    let ring = pool.shift()!
    let grew = true
    while (!same(ring[0], ring[ring.length - 1]) && grew) {
      grew = false
      const end = ring[ring.length - 1]
      for (let i = 0; i < pool.length; i++) {
        const l = pool[i]
        if (same(l[0], end)) ring = ring.concat(l.slice(1))
        else if (same(l[l.length - 1], end)) ring = ring.concat([...l].reverse().slice(1))
        else continue
        pool.splice(i, 1)
        grew = true
        break
      }
    }
    if (isClosed(ring)) rings.push(ring)
  }
  return rings
}

/** ~1 m precision, no repeated points. */
export const tidy = (line: P[]): P[] =>
  line
    .map(([x, y]) => [Math.round(x * 1e5) / 1e5, Math.round(y * 1e5) / 1e5] as P)
    .filter((p, i, a) => i === 0 || !same(p, a[i - 1]))

// ponytail: clamping, not real clipping. Anything outside `box` collapses onto its edge, which is invisible as long as
// the box is wider than the drawn frame (CityGuideMap clips the rest). Swap for d3 clipping if a city needs exact cuts.
export const clamp = (line: P[], [w, s, e, n]: [number, number, number, number]): P[] =>
  line.map(([x, y]) => [Math.min(e, Math.max(w, x)), Math.min(n, Math.max(s, y))])

/** d3-geo reads a counter-clockwise ring as "the whole globe except this" and paints over everything; flip those. */
export const fixWinding = (ring: P[]): P[] =>
  geoArea({ type: 'Polygon', coordinates: [ring] }) > 2 * Math.PI ? [...ring].reverse() : ring
```

- [ ] **Step 5: Run the tests to verify they pass**

Run: `pnpm exec vitest run scripts/osm.test.ts`
Expected: PASS (5 tests).

- [ ] **Step 6: Commit**

```bash
git add scripts/osm.ts scripts/osm.test.ts vitest.config.mts
git commit -m "Add OSM ring helpers for city maps

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: `fetch-city` script, Antwerp map data, consistency check

**Files:**
- Create: `web/scripts/fetch-city.ts`
- Create (generated): `web/src/data/cities/antwerpen.json`
- Modify: `web/src/lib/data.test.ts` (append a test)
- Modify: `web/content/cities/antwerpen.yml` (`walk.distance` only)
- Modify: `web/content/README.md` (append a section)

**Interfaces:**
- Consumes: `clamp`, `fixWinding`, `isClosed`, `stitch`, `tidy`, `P` from `./osm` (Task 2); `data.getGuide`, `data.getCityMap` (Task 1).
- Produces: `src/data/cities/<slug>.json` matching `CityMap` (Task 1).

- [ ] **Step 1: Write the failing consistency test**

Append to `web/src/lib/data.test.ts`:

```ts
import { readdirSync } from 'node:fs'
import { join } from 'node:path'

test('every city guide has map data generated from its current stops', async () => {
  const slugs = readdirSync(join(process.cwd(), 'content', 'cities'))
    .filter((f) => f.endsWith('.yml'))
    .map((f) => f.slice(0, -4))
  for (const slug of slugs) {
    const rerun = `run: pnpm tsx scripts/fetch-city.ts ${slug}`
    const guide = await data.getGuide(slug)
    const map = await data.getCityMap(slug)
    expect(map, `no map data for ${slug}; ${rerun}`).not.toBeNull()
    expect(map!.stops, `stops in ${slug}.yml changed since the map was generated; ${rerun}`).toEqual(
      guide!.stops.map((s) => s.location),
    )
  }
})
```

Move the two new `import` lines to the top of the file next to the existing imports.

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm exec vitest run src/lib/data.test.ts`
Expected: FAIL with `no map data for antwerpen; run: pnpm tsx scripts/fetch-city.ts antwerpen`.

- [ ] **Step 3: Write the script**

Create `web/scripts/fetch-city.ts`:

```ts
/**
 * One-shot: OSM water, parks and streets plus a walking route through the stops of one
 * city guide, into src/data/cities/<slug>.json for CityGuideMap. Re-run whenever a stop
 * moves or is added (src/lib/data.test.ts fails until you do):
 *   pnpm tsx scripts/fetch-city.ts antwerpen
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import yaml from 'js-yaml'
import { clamp, fixWinding, isClosed, stitch, tidy, type P } from './osm'

const slug = process.argv[2]
if (!slug) throw new Error('Usage: pnpm tsx scripts/fetch-city.ts <slug>')
const ROOT = join(import.meta.dirname, '..')
const OUT = join(ROOT, 'src', 'data', 'cities', `${slug}.json`)
const guide = yaml.load(readFileSync(join(ROOT, 'content', 'cities', `${slug}.yml`), 'utf8')) as {
  stops: { location: P }[]
  extras?: { location: P }[]
}

const stops = guide.stops.map((s) => s.location)
const all = [...stops, ...(guide.extras ?? []).map((e) => e.location)]
const lngs = all.map((p) => p[0])
const lats = all.map((p) => p[1])
// Pad by metres, not degrees, so the margin looks the same at any latitude.
const pad = (m: number): [number, number, number, number] => {
  const dLat = m / 111_320
  const dLng = dLat / Math.cos((((Math.min(...lats) + Math.max(...lats)) / 2) * Math.PI) / 180)
  return [Math.min(...lngs) - dLng, Math.min(...lats) - dLat, Math.max(...lngs) + dLng, Math.max(...lats) + dLat]
}
const bbox = pad(400).map((n) => Math.round(n * 1e5) / 1e5) as [number, number, number, number]
const reach = pad(2000) // shapes are clamped to this wider box; CityGuideMap clips them to bbox

const HEADERS = { 'User-Agent': 'roaming-roads-city-guide-script' }

type Node = { lat: number; lon: number }
type Element = {
  type: 'way' | 'relation'
  tags?: Record<string, string>
  geometry?: Node[]
  members?: { type: string; role: string; geometry?: Node[] }[]
}

const box = `${bbox[1]},${bbox[0]},${bbox[3]},${bbox[2]}` // Overpass wants south,west,north,east
const query = `[out:json][timeout:120];
(
  way["natural"="water"](${box});
  relation["natural"="water"](${box});
  way["leisure"="park"](${box});
  relation["leisure"="park"](${box});
  way["highway"~"^(primary|secondary|tertiary|pedestrian)$"](${box});
);
out geom;`
const overpass = await fetch('https://overpass-api.de/api/interpreter', {
  method: 'POST',
  headers: { ...HEADERS, 'Content-Type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({ data: query }),
})
if (!overpass.ok) throw new Error(`Overpass: ${overpass.status} ${await overpass.text()}`)
const { elements } = (await overpass.json()) as { elements: Element[] }

const pts = (g: Node[]): P[] => g.map(({ lat, lon }) => [lon, lat])
// ponytail: outer rings only. Holes (islands in the river, ponds in a park) are dropped; add inner rings if a city looks wrong without them.
const outlines = (el: Element): P[][] =>
  el.type === 'way'
    ? [pts(el.geometry ?? [])]
    : stitch((el.members ?? []).filter((m) => m.type === 'way' && m.role === 'outer' && m.geometry).map((m) => pts(m.geometry!)))
const polygons = (match: (tags: Record<string, string>) => boolean) =>
  elements
    .filter((el) => el.tags && match(el.tags))
    .flatMap(outlines)
    .filter(isClosed)
    .map((ring) => fixWinding(tidy(clamp(ring, reach))))
    .filter(isClosed)

const water = polygons((t) => t.natural === 'water')
const parks = polygons((t) => t.leisure === 'park')
const streets = elements
  .filter((el) => el.type === 'way' && el.tags?.highway)
  .map((el) => ({ kind: el.tags!.highway, coords: tidy(clamp(pts(el.geometry ?? []), reach)) }))
  .filter((s) => s.coords.length >= 2)

// FOSSGIS's public OSRM with the foot profile ("driving" in the path is a fixed OSRM API segment, not the profile).
const coords = stops.map(([lng, lat]) => `${lng},${lat}`).join(';')
const osrm = await fetch(`https://routing.openstreetmap.de/routed-foot/route/v1/driving/${coords}?overview=full&geometries=geojson`, {
  headers: HEADERS,
})
if (!osrm.ok) throw new Error(`OSRM: ${osrm.status} ${await osrm.text()}`)
const { routes } = (await osrm.json()) as { routes?: { distance: number; geometry: { coordinates: P[] } }[] }
if (!routes?.length) throw new Error('OSRM found no walking route through these stops')

const out = { bbox, stops, water, parks, streets, path: tidy(routes[0].geometry.coordinates), distanceM: Math.round(routes[0].distance) }
const json = JSON.stringify(out)
mkdirSync(join(OUT, '..'), { recursive: true })
writeFileSync(OUT, json)
console.log(
  `${water.length} water, ${parks.length} parks, ${streets.length} streets, walk ${(out.distanceM / 1000).toFixed(1)} km, ` +
    `${(json.length / 1024).toFixed(0)} KB -> ${OUT}`,
)
```

- [ ] **Step 4: Run it for Antwerp**

Run: `pnpm tsx scripts/fetch-city.ts antwerpen`
Expected: one summary line, roughly `≥2 water, ≥3 parks, >100 streets, walk 3.5–6 km, <600 KB`.
- If water is 0, the Scheldt multipolygon did not stitch. Print the relation's member roles to see why, fix it in `stitch` or the `outlines` filter, and add a test in `scripts/osm.test.ts` that reproduces it.
- If Overpass answers 429 or 504, wait a minute and run again.

- [ ] **Step 5: Correct the walk distance**

Set `walk.distance` in `web/content/cities/antwerpen.yml` to the routed distance from the summary, rounded to the nearest 0.5 km (for example `4.5 km`).

- [ ] **Step 6: Run the tests to verify they pass**

Run: `pnpm run test:int`
Expected: PASS, including `every city guide has map data generated from its current stops`.

- [ ] **Step 7: Document the workflow**

Append to `web/content/README.md`:

```markdown
## Adding or editing a city guide

1. Create or edit `cities/<slug>.yml` (copy `antwerpen.yml`). Stops are the walk
   in order; `extras` are loose tips (`type`: eat, drink, shop or see); `labels`
   put text such as a river name on the map. All locations are `[lng, lat]`.
2. After adding or moving a stop or extra, regenerate the map data:
   `pnpm tsx scripts/fetch-city.ts <slug>`. It fetches OpenStreetMap water,
   parks and streets plus a walking route, writes `src/data/cities/<slug>.json`,
   and prints the walking distance for `walk.distance`. Commit the JSON; the
   unit tests fail while it is out of date.
```

- [ ] **Step 8: Commit**

```bash
git add scripts/fetch-city.ts src/data/cities/antwerpen.json src/lib/data.test.ts content/cities/antwerpen.yml content/README.md
git commit -m "Add fetch-city script and Antwerp map data

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: Google Maps link helper

**Files:**
- Create: `web/src/lib/googleMaps.ts`
- Test: `web/src/lib/googleMaps.test.ts`

**Interfaces:**
- Consumes: `GeoPoint` from `@/types/content`.
- Produces:
  - `directionsTo(p: GeoPoint): string`
  - `walkLinks(stops: GeoPoint[]): WalkLink[]`
  - `interface WalkLink { url: string; from: number; to: number }` (1-based stop numbers, inclusive)
  - `MAX_WAYPOINTS: number`

- [ ] **Step 1: Confirm the waypoint limit**

Open https://developers.google.com/maps/documentation/urls/get-started#directions-action and read the `waypoints` parameter. At the time of planning it says mobile browsers accept up to 3 waypoints and other platforms up to 9. If the page now says otherwise, use the strictest number it gives for `MAX_WAYPOINTS` in Step 4. The tests below derive from the constant, apart from the `[1,5],[5,9],[9,10]` expectation, which assumes 3. Recompute that one if the number changes.

- [ ] **Step 2: Write the failing test**

Create `web/src/lib/googleMaps.test.ts`:

```ts
import { expect, test } from 'vitest'
import type { GeoPoint } from '@/types/content'
import { MAX_WAYPOINTS, directionsTo, walkLinks } from './googleMaps'

const pts = (n: number): GeoPoint[] => Array.from({ length: n }, (_, i) => [4.4 + i / 1000, 51.2])
const params = (url: string) => new URL(url).searchParams

test('directionsTo: walking, destination as lat,lng, from wherever you are', () => {
  const p = params(directionsTo([4.4211, 51.2172]))
  expect(p.get('api')).toBe('1')
  expect(p.get('travelmode')).toBe('walking')
  expect(p.get('destination')).toBe('51.2172,4.4211')
  expect(p.get('origin')).toBeNull()
})

test('a walk that fits the limit is one link with every middle stop as waypoint', () => {
  const links = walkLinks(pts(MAX_WAYPOINTS + 2))
  expect(links).toHaveLength(1)
  expect(links[0]).toMatchObject({ from: 1, to: MAX_WAYPOINTS + 2 })
  expect(params(links[0].url).get('waypoints')!.split('|')).toHaveLength(MAX_WAYPOINTS)
})

test('two stops: origin and destination only', () => {
  const [link] = walkLinks(pts(2))
  expect(params(link.url).get('waypoints')).toBeNull()
  expect(params(link.url).get('origin')).toBe('51.2,4.4')
})

test('a longer walk is split into parts that each start where the previous ended', () => {
  const stops = pts(10)
  const links = walkLinks(stops)
  expect(links.map(({ from, to }) => [from, to])).toEqual([[1, 5], [5, 9], [9, 10]])
  expect(params(links[1].url).get('origin')).toBe(params(links[0].url).get('destination'))
  expect(params(links[2].url).get('destination')).toBe(`${stops[9][1]},${stops[9][0]}`)
})

test('fewer than two stops: no walk links', () => {
  expect(walkLinks(pts(1))).toEqual([])
  expect(walkLinks([])).toEqual([])
})
```

- [ ] **Step 3: Run the test to verify it fails**

Run: `pnpm exec vitest run src/lib/googleMaps.test.ts`
Expected: FAIL. Cannot find module `./googleMaps`.

- [ ] **Step 4: Implement**

Create `web/src/lib/googleMaps.ts`:

```ts
import type { GeoPoint } from '@/types/content'

const BASE = 'https://www.google.com/maps/dir/?api=1&travelmode=walking'
const ll = ([lng, lat]: GeoPoint) => `${lat},${lng}`
const q = (s: string) => encodeURIComponent(s)

// Maps URLs accept at most 3 waypoints in mobile browsers and 9 elsewhere:
// https://developers.google.com/maps/documentation/urls/get-started#directions-action
// ponytail: sized for the strictest platform, so a 10-stop walk becomes 3 links; raise it if phones turn out to accept more.
export const MAX_WAYPOINTS = 3

/** Walking directions to one point, from wherever the visitor is now. */
export const directionsTo = (p: GeoPoint) => `${BASE}&destination=${q(ll(p))}`

export interface WalkLink {
  url: string
  from: number // 1-based stop number this part starts at
  to: number // 1-based stop number this part ends at (inclusive)
}

/** The whole walk in as few Maps links as the waypoint limit allows; each part starts where the previous one ended. */
export function walkLinks(stops: GeoPoint[]): WalkLink[] {
  const step = MAX_WAYPOINTS + 1
  const links: WalkLink[] = []
  for (let i = 0; i < stops.length - 1; i += step) {
    const part = stops.slice(i, i + step + 1)
    const middle = part.slice(1, -1)
    links.push({
      url:
        `${BASE}&origin=${q(ll(part[0]))}&destination=${q(ll(part[part.length - 1]))}` +
        (middle.length ? `&waypoints=${q(middle.map(ll).join('|'))}` : ''),
      from: i + 1,
      to: i + part.length,
    })
  }
  return links
}
```

- [ ] **Step 5: Run the tests to verify they pass**

Run: `pnpm exec vitest run src/lib/googleMaps.test.ts`
Expected: PASS (5 tests).

- [ ] **Step 6: Commit**

```bash
git add src/lib/googleMaps.ts src/lib/googleMaps.test.ts
git commit -m "Add Google Maps walking link helper

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 5: `CityGuideMap` component

**Files:**
- Modify: `web/src/components/TripSchematicMap.tsx` (export `spread`; one word)
- Create: `web/src/components/CityGuideMap.tsx`
- Test: `web/src/components/CityGuideMap.test.tsx`

**Interfaces:**
- Consumes:
  - `CityGuide`, `CityMap`, `GeoPoint` (Task 1)
  - `EXTRA_META`, `EXTRA_TYPES` (Task 1)
  - `spread(points: { x: number; y: number }[], gap: number): { x: number; y: number }[]` from `./TripSchematicMap`
- Produces: `export default function CityGuideMap({ guide, map }: { guide: CityGuide; map: CityMap })`. It renders an `<svg aria-label="Walking map of {title}">` followed by an HTML `<ul data-role="legend">`.

- [ ] **Step 1: Export `spread`**

In `web/src/components/TripSchematicMap.tsx`, change `function spread(` to `export function spread(`. The function is unchanged.

- [ ] **Step 2: Write the failing test**

Create `web/src/components/CityGuideMap.test.tsx`:

```tsx
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import CityGuideMap from './CityGuideMap';
import type { CityGuide, CityMap, GeoPoint } from '@/types/content';

const guide = (stops: GeoPoint[], extras: CityGuide['extras'] = []) =>
  ({
    title: 'Testville',
    slug: 'testville',
    stops: stops.map((location, i) => ({ name: `Stop ${i + 1}`, location, gallery: [] })),
    extras,
    labels: [{ text: 'Scheldt', location: [4.395, 51.222] }],
  }) as unknown as CityGuide;

const map = (stops: GeoPoint[]): CityMap => ({
  bbox: [4.39, 51.215, 4.41, 51.23],
  stops,
  // clockwise, as fetch-city's fixWinding leaves it
  water: [[[4.391, 51.216], [4.391, 51.229], [4.394, 51.229], [4.394, 51.216], [4.391, 51.216]]],
  parks: [],
  streets: [{ kind: 'pedestrian', coords: [[4.4, 51.218], [4.405, 51.218]] }],
  path: stops,
  distanceM: 1000,
});

test('one numbered in-page link per stop in walking order, plus walk, water, label, extras and legend', () => {
  const stops: GeoPoint[] = [[4.395, 51.218], [4.4, 51.222], [4.405, 51.227]];
  const html = renderToStaticMarkup(
    <CityGuideMap guide={guide(stops, [{ name: 'Bar', type: 'drink', location: [4.402, 51.22] }])} map={map(stops)} />
  );
  expect(html).toContain('aria-label="Walking map of Testville"');
  expect(html.match(/href="#stop-\d+"/g)).toEqual(['href="#stop-1"', 'href="#stop-2"', 'href="#stop-3"']);
  expect(html).toContain('data-role="walk"');
  expect(html).toContain('data-role="water"');
  expect(html).toContain('>Scheldt</text>');
  expect(html).toContain('<title>Bar</title>');
  expect(html).toContain('data-role="legend"');
  expect(html).toContain('Drink');
  expect(html).not.toContain('NaN');
});

test('stops a few metres apart get markers that do not cover each other', () => {
  const stops: GeoPoint[] = [[4.4, 51.22], [4.4001, 51.22]]; // ~7 m apart
  const html = renderToStaticMarkup(<CityGuideMap guide={guide(stops)} map={map(stops)} />);
  const [p, q] = [...html.matchAll(/data-role="stop-marker" cx="([\d.-]+)" cy="([\d.-]+)"/g)].map((m) => [Number(m[1]), Number(m[2])]);
  expect(Math.hypot(p[0] - q[0], p[1] - q[1])).toBeGreaterThanOrEqual(28); // 2 × marker radius
});

test('no extras: no extra icons and the legend only explains the walk', () => {
  const stops: GeoPoint[] = [[4.395, 51.218], [4.405, 51.227]];
  const html = renderToStaticMarkup(<CityGuideMap guide={guide(stops)} map={map(stops)} />);
  expect(html).not.toContain('data-role="extra"');
  expect(html).toContain('Walk');
  expect(html).not.toContain('Drink');
});
```

- [ ] **Step 3: Run the test to verify it fails**

Run: `pnpm exec vitest run src/components/CityGuideMap.test.tsx`
Expected: FAIL. Cannot find module `./CityGuideMap`.

- [ ] **Step 4: Implement**

Create `web/src/components/CityGuideMap.tsx`:

```tsx
// Server component: a city guide's walk drawn over OSM water, parks and streets (from scripts/fetch-city.ts).
// Same palette and no-client-JS approach as TripSchematicMap; stop markers are plain in-page links.
import { geoMercator, geoPath } from 'd3-geo';
import type { CityGuide, CityMap, GeoPoint } from '@/types/content';
import { EXTRA_META, EXTRA_TYPES } from '@/lib/guideExtras';
import { spread } from './TripSchematicMap';

const W = 800;
const R = 14; // stop marker radius in viewBox units
const STREET_WIDTH: Record<string, number> = { primary: 3, secondary: 2.5, tertiary: 1.75, pedestrian: 3.5 };

export default function CityGuideMap({ guide, map }: { guide: CityGuide; map: CityMap }) {
  const [west, south, east, north] = map.bbox;
  const frame = { type: 'MultiPoint' as const, coordinates: [[west, south], [east, north]] };
  const projection = geoMercator().fitWidth(W, frame);
  const path = geoPath(projection).digits(1);
  const [[x0, y0], [x1, y1]] = path.bounds(frame);
  // Cut shapes to the frame (plus a margin so the cut edge isn't visible); fetch-city only clamped them to a wider box.
  projection.clipExtent([[x0 - 10, y0 - 10], [x1 + 10, y1 + 10]]);
  const xy = (p: GeoPoint) => {
    const [x, y] = projection(p) ?? [NaN, NaN];
    return { x, y };
  };

  const projected = guide.stops.map((s) => xy(s.location));
  const placed = spread(projected, R * 2.2);
  const extras = guide.extras.map((e) => ({ ...e, ...xy(e.location) }));
  const usedTypes = EXTRA_TYPES.filter((t) => guide.extras.some((e) => e.type === t));

  return (
    <>
      <svg viewBox={`${x0} ${y0} ${x1 - x0} ${y1 - y0}`} className="block w-full h-auto" role="img" aria-label={`Walking map of ${guide.title}`}>
        <rect x={x0} y={y0} width={x1 - x0} height={y1 - y0} fill="#F7F5F0" />
        {map.parks.map((ring, i) => (
          <path key={i} d={path({ type: 'Polygon', coordinates: [ring] }) ?? ''} fill="#DCEBD5" />
        ))}
        {map.water.map((ring, i) => (
          <path key={i} data-role="water" d={path({ type: 'Polygon', coordinates: [ring] }) ?? ''} fill="#CFE6E6" stroke="#9CCBCB" />
        ))}
        <g fill="none" stroke="#D6D1C4" strokeLinecap="round" strokeLinejoin="round">
          {map.streets.map((s, i) => (
            <path key={i} d={path({ type: 'LineString', coordinates: s.coords }) ?? ''} strokeWidth={STREET_WIDTH[s.kind] ?? 1.5} />
          ))}
        </g>
        <path
          data-role="walk"
          d={path({ type: 'LineString', coordinates: map.path }) ?? ''}
          fill="none"
          stroke="#F57D50"
          strokeWidth={5}
          strokeDasharray="0 9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {guide.labels.map((l) => {
          const { x, y } = xy(l.location);
          return (
            <text key={l.text} x={x} y={y} textAnchor="middle" fontSize={14} fontStyle="italic" fill="#3A7F86" stroke="#FFFFFF" strokeWidth={3} paintOrder="stroke" pointerEvents="none">
              {l.text}
            </text>
          );
        })}
        {extras.map((e) => {
          const { Icon } = EXTRA_META[e.type];
          return (
            <g key={e.name} data-role="extra">
              <title>{e.name}</title>
              <circle cx={e.x} cy={e.y} r={10} fill="#2A9D8F" stroke="#FFFFFF" strokeWidth={2} />
              <Icon x={e.x - 6} y={e.y - 6} size={12} color="#FFFFFF" strokeWidth={2.5} />
            </g>
          );
        })}
        {guide.stops.map((stop, i) => {
          const p = placed[i];
          const o = projected[i];
          return (
            <a key={i} href={`#stop-${i + 1}`} className="group">
              <title>{stop.name}</title>
              {(p.x !== o.x || p.y !== o.y) && <line x1={o.x} y1={o.y} x2={p.x} y2={p.y} stroke="#4C3A7A" strokeWidth={1} />}
              <circle data-role="stop-marker" cx={p.x} cy={p.y} r={R} fill="#F57D50" stroke="#FFFFFF" strokeWidth={3} className="transition-colors group-hover:fill-[#4C3A7A]" />
              <text x={p.x} y={p.y} dy="0.35em" textAnchor="middle" fontSize={14} fontWeight={700} fill="#FFFFFF" pointerEvents="none">
                {i + 1}
              </text>
            </a>
          );
        })}
      </svg>
      <ul data-role="legend" className="flex flex-wrap gap-x-5 gap-y-2 px-4 py-3 text-sm text-gray-600 bg-white">
        <li className="flex items-center gap-2">
          <span className="w-7 border-t-4 border-dotted border-[#F57D50]" />
          Walk
        </li>
        {usedTypes.map((t) => {
          const { label, Icon } = EXTRA_META[t];
          return (
            <li key={t} className="flex items-center gap-2">
              <span className="inline-flex w-5 h-5 items-center justify-center rounded-full bg-[#2A9D8F] text-white">
                <Icon size={12} />
              </span>
              {label}
            </li>
          );
        })}
      </ul>
    </>
  );
}
```

- [ ] **Step 5: Run the tests to verify they pass**

Run: `pnpm exec vitest run src/components/CityGuideMap.test.tsx src/components/TripSchematicMap.test.tsx`
Expected: PASS. The 3 new tests pass, and the existing TripSchematicMap tests still pass.

If the marker regex finds nothing, React has rendered the attributes in another order. Keep `data-role`, `cx`, `cy` as the first three props on the stop `<circle>`.

- [ ] **Step 6: Typecheck and lint**

Run: `pnpm run typecheck && pnpm run lint`
Expected: pass.

- [ ] **Step 7: Commit**

```bash
git add src/components/CityGuideMap.tsx src/components/CityGuideMap.test.tsx src/components/TripSchematicMap.tsx
git commit -m "Add CityGuideMap SVG component

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 6: Guide pages, navigation, e2e, production build

**Files:**
- Create: `web/src/app/(frontend)/guides/[slug]/page.tsx`
- Create: `web/src/app/(frontend)/guides/page.tsx`
- Modify: `web/src/components/Navigation.tsx` (desktop left links and mobile menu)
- Test: `web/tests/e2e/frontend.e2e.spec.ts` (append tests)

**Interfaces:**
- Consumes:
  - `data.getGuides`, `data.getGuide`, `data.getGuideSlugs`, `data.getCityMap` (Task 1)
  - `EXTRA_META`, `EXTRA_TYPES` (Task 1)
  - `directionsTo`, `walkLinks` (Task 4)
  - `CityGuideMap` (Task 5)
  - `RichText` (existing; props `content`, `className`, `style`)
- Produces: routes `/guides/` and `/guides/<slug>/`, with stop anchors `#stop-N`.

- [ ] **Step 1: Read the Next 16 docs for this**

Read `node_modules/next/dist/docs/01-app/03-api-reference/04-functions/generate-static-params.md`, and the section around line 245 of `node_modules/next/dist/docs/01-app/02-guides/building.md` (an empty `generateStaticParams` is a build error). Compare with `src/app/(frontend)/trips/[slug]/page.tsx`, which is the pattern to follow.

- [ ] **Step 2: Write the failing e2e tests**

Append inside the `test.describe('Frontend', ...)` block of `web/tests/e2e/frontend.e2e.spec.ts`:

```ts
  test('Antwerp city guide: map, numbered stops, Maps links', async ({ page }) => {
    await page.goto('http://localhost:3000/guides/antwerpen')

    await expect(page.locator('h1')).toHaveText(/Antwerp/)
    await expect(page.locator('svg[aria-label="Walking map of Antwerp"]')).toBeVisible()

    const markers = page.locator('svg a[href^="#stop-"]')
    const stops = page.locator('li[id^="stop-"]')
    const count = await stops.count()
    expect(count).toBeGreaterThan(1)
    await expect(markers).toHaveCount(count)

    await expect(page.getByRole('link', { name: /Google Maps/ }).first()).toHaveAttribute('href', /google\.com\/maps\/dir\/\?api=1/)
    await expect(stops.first().getByRole('link', { name: /Directions/ })).toHaveAttribute('href', /destination=/)
  })

  test('Guides is in the navigation and lists Antwerp', async ({ page }) => {
    await page.goto('http://localhost:3000')
    await page.getByRole('link', { name: 'Guides', exact: true }).first().click()
    await expect(page).toHaveURL(/\/guides\/?$/)
    await page.getByRole('link', { name: /Antwerp/ }).click()
    await expect(page).toHaveURL(/\/guides\/antwerpen\/?$/)
  })
```

- [ ] **Step 3: Run them to verify they fail**

Run: `pnpm exec playwright test -g "Guides|Antwerp"` (starts `pnpm dev` itself; Antwerp is a draft but drafts are visible in dev).
Expected: FAIL. `/guides/antwerpen` is a 404 and there is no "Guides" link.

- [ ] **Step 4: Guide page**

Create `web/src/app/(frontend)/guides/[slug]/page.tsx`:

```tsx
import Image from 'next/image';
import { notFound } from 'next/navigation';
import { Clock, ExternalLink, Footprints, MapPin, Navigation } from 'lucide-react';
import { data } from '@/lib/data';
import { directionsTo, walkLinks } from '@/lib/googleMaps';
import { EXTRA_META, EXTRA_TYPES } from '@/lib/guideExtras';
import CityGuideMap from '@/components/CityGuideMap';
import RichText from '@/components/RichText';

export async function generateStaticParams() {
  const slugs = await data.getGuideSlugs();
  // output: 'export' refuses an empty list. While every guide is still a draft, build one 404 page instead.
  return (slugs.length ? slugs : ['_none']).map((slug) => ({ slug }));
}

export default async function GuidePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const guide = await data.getGuide(slug);
  if (!guide) notFound();

  const map = await data.getCityMap(slug);
  const walk = walkLinks(guide.stops.map((s) => s.location));
  const chips = [
    guide.walk.distance && { Icon: Footprints, text: guide.walk.distance },
    guide.walk.duration && { Icon: Clock, text: guide.walk.duration },
    { Icon: MapPin, text: `${guide.stops.length} stops` },
  ].filter((c): c is { Icon: typeof MapPin; text: string } => Boolean(c));
  const nearby = EXTRA_TYPES.map((type) => ({ type, items: guide.extras.filter((e) => e.type === type) })).filter((g) => g.items.length);

  return (
    <div className="min-h-screen" style={{ backgroundColor: '#F4F1ED' }}>
      <section className="relative h-[60vh] min-h-[420px] flex items-end text-white -mt-16" style={{ backgroundColor: '#4C3A7A' }}>
        {guide.coverImage && (
          <Image src={guide.coverImage.url} alt={guide.coverImage.alt || guide.title} fill className="object-cover" priority unoptimized />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-black/10" />
        <div className="relative z-10 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pb-12">
          <p className="uppercase tracking-widest text-sm mb-2">City guide{guide.country ? ` · ${guide.country.name}` : ''}</p>
          <h1 className="text-4xl md:text-6xl font-heading font-bold mb-4">{guide.title}</h1>
          {guide.description && (
            <p className="text-lg md:text-xl max-w-2xl mb-6" style={{ fontFamily: 'Lato, sans-serif' }}>
              {guide.description}
            </p>
          )}
          <ul className="flex flex-wrap gap-3">
            {chips.map(({ Icon, text }) => (
              <li key={text} className="flex items-center gap-2 bg-white/15 backdrop-blur px-3 py-1.5 rounded-full text-sm">
                <Icon size={16} />
                {text}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 lg:grid-cols-2 gap-10">
        <div className="lg:sticky lg:top-28 self-start space-y-4">
          {map && (
            <div className="rounded-2xl overflow-hidden shadow-lg bg-white">
              <CityGuideMap guide={guide} map={map} />
            </div>
          )}
          <div className="flex flex-wrap gap-3">
            {walk.map((part, i) => (
              <a
                key={part.url}
                href={part.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-white font-heading font-bold hover:opacity-90 transition-opacity"
                style={{ backgroundColor: '#2A9D8F' }}
              >
                <Navigation size={18} />
                {walk.length === 1 ? 'Open walk in Google Maps' : `Google Maps: part ${i + 1} (stops ${part.from}–${part.to})`}
              </a>
            ))}
          </div>
        </div>

        <ol className="space-y-6">
          {guide.stops.map((stop, i) => (
            <li key={i} id={`stop-${i + 1}`} className="scroll-mt-32 bg-white rounded-2xl p-6 shadow-sm">
              <div className="flex items-start gap-4">
                <span className="shrink-0 inline-flex items-center justify-center w-9 h-9 rounded-full text-white font-bold" style={{ backgroundColor: '#F57D50' }}>
                  {i + 1}
                </span>
                <div className="flex-1 min-w-0 space-y-3">
                  <h2 className="text-xl font-heading font-bold" style={{ color: '#4C3A7A' }}>
                    {stop.name}
                  </h2>
                  {stop.description && (
                    <p className="text-gray-700" style={{ fontFamily: 'Lato, sans-serif' }}>
                      {stop.description}
                    </p>
                  )}
                  {stop.tips && <RichText content={stop.tips} className="prose prose-sm max-w-none text-gray-700" style={{ fontFamily: 'Lato, sans-serif' }} />}
                  {stop.gallery.length > 0 && (
                    <div className="grid grid-cols-2 gap-2">
                      {stop.gallery.map((m) => (
                        <div key={m.url} className="relative aspect-[4/3] rounded-lg overflow-hidden">
                          <Image src={m.url} alt={m.alt || stop.name} fill className="object-cover" unoptimized />
                        </div>
                      ))}
                    </div>
                  )}
                  <a
                    href={directionsTo(stop.location)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#2A9D8F] hover:text-[#F57D50] transition-colors"
                  >
                    <ExternalLink size={14} />
                    Directions
                  </a>
                </div>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {nearby.length > 0 && (
        <section className="bg-white py-12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <h2 className="text-3xl font-heading font-bold mb-8" style={{ color: '#4C3A7A' }}>
              Also nearby
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
              {nearby.map(({ type, items }) => {
                const { label, Icon } = EXTRA_META[type];
                return (
                  <div key={type}>
                    <h3 className="flex items-center gap-2 text-lg font-heading font-bold mb-4" style={{ color: '#2A9D8F' }}>
                      <Icon size={20} />
                      {label}
                    </h3>
                    <ul className="space-y-4">
                      {items.map((x) => (
                        <li key={x.name}>
                          <a href={directionsTo(x.location)} target="_blank" rel="noreferrer" className="font-semibold text-gray-900 hover:text-[#F57D50] transition-colors">
                            {x.name}
                          </a>
                          {x.description && <p className="text-sm text-gray-600 mt-1">{x.description}</p>}
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
```

- [ ] **Step 5: Overview page**

Create `web/src/app/(frontend)/guides/page.tsx`:

```tsx
import Image from 'next/image';
import Link from 'next/link';
import { Clock, Footprints, MapPin } from 'lucide-react';
import { data } from '@/lib/data';

export default async function GuidesPage() {
  const guides = await data.getGuides();

  return (
    <div className="min-h-screen bg-background">
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <h1 className="text-4xl font-heading font-bold mb-2" style={{ color: '#4C3A7A' }}>
          City guides
        </h1>
        <p className="text-muted-foreground mb-10">One walk through the city, plus the places worth a detour.</p>
        {guides.length === 0 ? (
          <p className="text-muted-foreground italic">The first city guide is on its way.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
            {guides.map((g) => {
              const soon = g.status === 'coming_soon';
              const card = (
                <article className={`bg-card rounded-lg border border-border overflow-hidden shadow-sm h-full transition-all duration-300 ${soon ? 'opacity-60' : 'hover:shadow-lg hover:-translate-y-1'}`}>
                  <div className="aspect-[4/3] relative" style={{ backgroundColor: '#4C3A7A' }}>
                    {g.coverImage && <Image src={g.coverImage.url} alt={g.coverImage.alt || g.title} fill className="object-cover" unoptimized />}
                    {soon && (
                      <span className="absolute top-4 right-4 bg-orange-500 text-white px-3 py-1 rounded-full text-xs font-semibold flex items-center gap-1">
                        <Clock size={12} />
                        Coming Soon
                      </span>
                    )}
                  </div>
                  <div className="p-6 space-y-2">
                    <h2 className="font-heading font-bold text-xl text-card-foreground">{g.title}</h2>
                    {g.country && (
                      <p className="flex items-center gap-2 text-sm text-muted-foreground">
                        <MapPin className="w-4 h-4" />
                        {g.country.name}
                      </p>
                    )}
                    <p className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Footprints className="w-4 h-4" />
                      {[g.walk.distance, `${g.stops.length} stops`].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                </article>
              );
              return soon ? (
                <div key={g.slug}>{card}</div>
              ) : (
                <Link key={g.slug} href={`/guides/${g.slug}`}>
                  {card}
                </Link>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
```

- [ ] **Step 6: Navigation**

In `web/src/components/Navigation.tsx`:

1. In the desktop left links block, after the `href="/globe"` `<Link>`, add:

```tsx
              <Link
                href="/guides"
                className="font-medium text-gray-700 hover:text-orange-500 transition-colors"
              >
                Guides
              </Link>
```

2. In the mobile menu, after the `href="/globe"` `<Link>`, add:

```tsx
                <Link
                  href="/guides"
                  className="block px-3 py-2 text-gray-700 hover:text-orange-500 hover:bg-gray-50 rounded-md transition-colors text-center"
                  onClick={closeMenu}
                >
                  Guides
                </Link>
```

- [ ] **Step 7: Run the e2e tests to verify they pass**

Run: `pnpm exec playwright test`
Expected: PASS, both the new tests and the existing homepage test.

- [ ] **Step 8: Look at it**

With `pnpm dev` running, open `http://localhost:3000/guides/antwerpen` at desktop width and at phone width (375 px). Check:
- The Scheldt is drawn as water along the left edge, with the "Scheldt" label on or next to it.
- The dotted walk follows streets, not straight lines through blocks.
- Markers 5 (cathedral) and 6 (Grote Markt) are both readable.
- Clicking a marker scrolls its stop into view below the fixed navigation.
- On a phone there is no horizontal scroll.

If a label sits off the water, adjust its `location` in `antwerpen.yml`. Labels are not part of the generated JSON, so no re-run is needed.

- [ ] **Step 9: Production build with Antwerp still a draft**

Run: `pnpm build`
Expected: the build succeeds.
- `out/guides/index.html` exists and contains "The first city guide is on its way."
- `out/guides/antwerpen/` does **not** exist.
- Check that no draft content leaked: `grep -rl "Red Star Line" out/` prints nothing.

If the build fails on `/guides/_none`, stop and report the exact error. Do not work around it.

- [ ] **Step 10: Full checks**

Run: `pnpm run typecheck && pnpm run lint && pnpm run test:int`
Expected: all pass.

- [ ] **Step 11: Commit**

```bash
git add "src/app/(frontend)/guides" src/components/Navigation.tsx tests/e2e/frontend.e2e.spec.ts
git commit -m "Add city guide pages and Guides navigation

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

## Publishing Antwerp (not part of this plan)

When the texts and photos are done, the site owner adds `coverImage` and stop `gallery` entries (filenames registered in `media.yml`, the same as for trips) and sets `status: published`.
