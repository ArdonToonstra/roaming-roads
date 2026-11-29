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
