import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import CityGuideMap from './CityGuideMap';
import type { CityGuide, CityMap, GeoPoint } from '@/types/content';

const guide = (stops: GeoPoint[], extras: CityGuide['extras'] = []) =>
  ({
    title: 'Testville',
    slug: 'testville',
    stops: stops.map((location, i) => ({ name: `Stop ${i + 1}`, description: `About stop ${i + 1}`, location, gallery: [] })),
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

const markers = (html: string) =>
  [...html.matchAll(/data-role="stop-marker"[^>]*style="left:([\d.]+)%;top:([\d.]+)%"/g)].map((m) => [Number(m[1]), Number(m[2])]);
const viewBox = (html: string) => html.match(/viewBox="([^"]+)"/)![1].split(' ').map(Number); // values may be like 2.9e-11

test('one clickable marker per stop in walking order, showing its name and description, plus walk, water and label', () => {
  const stops: GeoPoint[] = [[4.395, 51.218], [4.4, 51.222], [4.405, 51.227]];
  const html = renderToStaticMarkup(<CityGuideMap guide={guide(stops)} map={map(stops)} />);
  expect(html).toContain('aria-label="Walking map of Testville"');
  expect(html.match(/aria-label="\d\. Stop \d"/g)).toEqual(['aria-label="1. Stop 1"', 'aria-label="2. Stop 2"', 'aria-label="3. Stop 3"']);
  expect(html.match(/name="stop"/g)).toHaveLength(3); // the browser keeps one card open at a time
  expect(html).toContain('About stop 2');
  expect(html).toContain('data-role="walk"');
  expect(html).toContain('data-role="water"');
  expect(html).toContain('>Scheldt</text>');
  expect(html).not.toContain('NaN');
});

test('extras are not drawn: the map only shows the walk stops', () => {
  const stops: GeoPoint[] = [[4.395, 51.218], [4.405, 51.227]];
  const html = renderToStaticMarkup(<CityGuideMap guide={guide(stops, [{ name: 'Bar', type: 'drink', location: [4.402, 51.22] }])} map={map(stops)} />);
  expect(html).not.toContain('Bar');
  expect(markers(html)).toHaveLength(2);
});

test('stops a few metres apart get markers that do not cover each other on a 343 px phone map', () => {
  const stops: GeoPoint[] = [[4.4, 51.22], [4.4001, 51.22]]; // ~7 m apart
  const html = renderToStaticMarkup(<CityGuideMap guide={guide(stops)} map={map(stops)} />);
  const [, , w, h] = viewBox(html);
  const [p, q] = markers(html).map(([l, t]) => [(l / 100) * 343, (t / 100) * 343 * (h / w)]);
  expect(Math.hypot(p[0] - q[0], p[1] - q[1])).toBeGreaterThanOrEqual(28); // marker diameter
});

test('a long north-south walk is framed no taller than square', () => {
  const stops: GeoPoint[] = [[4.4, 51.2], [4.4, 51.24]];
  const html = renderToStaticMarkup(<CityGuideMap guide={guide(stops)} map={{ ...map(stops), bbox: [4.395, 51.2, 4.405, 51.24] }} />);
  const [, , w, h] = viewBox(html);
  expect(h / w).toBeLessThanOrEqual(1.001);
});
