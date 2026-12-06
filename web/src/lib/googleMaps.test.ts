import { expect, test } from 'vitest'
import type { GeoPoint } from '@/types/content'
import { MAX_WAYPOINTS, walkLinks } from './googleMaps'

const pts = (n: number): GeoPoint[] => Array.from({ length: n }, (_, i) => [4.4 + i / 1000, 51.2])
const params = (url: string) => new URL(url).searchParams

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
  const step = MAX_WAYPOINTS + 1
  const stops = pts(2 * step + 2)
  const links = walkLinks(stops)
  expect(links.map(({ from, to }) => [from, to])).toEqual([[1, step + 1], [step + 1, 2 * step + 1], [2 * step + 1, 2 * step + 2]])
  expect(params(links[1].url).get('origin')).toBe(params(links[0].url).get('destination'))
  expect(params(links[2].url).get('destination')).toBe(`${stops.at(-1)![1]},${stops.at(-1)![0]}`)
})

test('fewer than two stops: no walk links', () => {
  expect(walkLinks(pts(1))).toEqual([])
  expect(walkLinks([])).toEqual([])
})
