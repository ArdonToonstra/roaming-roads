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
