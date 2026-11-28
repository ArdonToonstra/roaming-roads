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
