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
