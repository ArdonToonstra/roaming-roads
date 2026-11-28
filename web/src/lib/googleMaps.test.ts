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
