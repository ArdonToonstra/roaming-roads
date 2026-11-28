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
