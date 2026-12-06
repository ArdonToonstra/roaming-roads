// Server component: a city guide's walk drawn over OSM water, parks and streets (from scripts/fetch-city.ts).
// No client JS: each stop marker is a <details> laid over the map; clicking it shows the stop's name and description,
// and name="stop" lets the browser keep only one open at a time.
import { geoMercator, geoPath } from 'd3-geo';
import type { CityGuide, CityMap, GeoPoint } from '@/types/content';
import { spread } from './TripSchematicMap';

// Design width: shapes below are sized in px at this width and scale with the map.
const W = 480;
const MARKER = 28; // stop marker diameter in on-screen px; markers don't scale with the map
const PHONE = 343; // narrowest map: markers are pushed apart enough not to overlap there (CityGuideMap.test.tsx pins this)
const STREET_WIDTH: Record<string, number> = { primary: 2, secondary: 1.6, tertiary: 1.1, pedestrian: 2.2 };

export default function CityGuideMap({ guide, map }: { guide: CityGuide; map: CityMap }) {
  const [west, south, east, north] = map.bbox;
  const frame = { type: 'MultiPoint' as const, coordinates: [[west, south], [east, north]] };
  const projection = geoMercator().fitWidth(W, frame);
  const path = geoPath(projection).digits(1);
  let [[x0, y0], [x1, y1]] = path.bounds(frame);
  // Keep the frame between 5:3 landscape and square by adding context, so a north-south walk can't make the map taller than the screen.
  // ponytail: the added context comes from fetch-city's 2 km clamp box; a walk ~5 km long in one direction would show its edges.
  const [w, h] = [x1 - x0, y1 - y0];
  if (h > w) [x0, x1] = [x0 - (h - w) / 2, x1 + (h - w) / 2];
  else if (h < w * 0.6) [y0, y1] = [y0 - (w * 0.6 - h) / 2, y1 + (w * 0.6 - h) / 2];
  const k = (x1 - x0) / W; // keeps strokes and labels the same on-screen size however wide the frame got
  // Cut shapes to the frame (plus a margin so the cut edge isn't visible); fetch-city only clamped them to a wider box.
  projection.clipExtent([[x0 - 10 * k, y0 - 10 * k], [x1 + 10 * k, y1 + 10 * k]]);
  const xy = (p: GeoPoint) => {
    const [x, y] = projection(p) ?? [NaN, NaN];
    return { x, y };
  };

  const projected = guide.stops.map((s) => xy(s.location));
  // ponytail: spaced for a phone-width map, so on a wide desktop map close stops sit a bit further apart than needed.
  const placed = spread(projected, MARKER * 1.1 * (W / PHONE) * k);
  const pct = (v: number, from: number, to: number) => (((v - from) / (to - from)) * 100).toFixed(2);

  return (
    <div className="relative" role="group" aria-label={`Walking map of ${guide.title}`}>
      <svg viewBox={`${x0} ${y0} ${x1 - x0} ${y1 - y0}`} className="block w-full h-auto rounded-2xl" aria-hidden="true">
        <rect x={x0} y={y0} width={x1 - x0} height={y1 - y0} fill="#F7F5F0" />
        {map.parks.map((ring, i) => (
          <path key={i} d={path({ type: 'Polygon', coordinates: [ring] }) ?? ''} fill="#DCEBD5" />
        ))}
        {map.water.map((ring, i) => (
          <path key={i} data-role="water" d={path({ type: 'Polygon', coordinates: [ring] }) ?? ''} fill="#CFE6E6" stroke="#9CCBCB" strokeWidth={k} />
        ))}
        <g fill="none" stroke="#D6D1C4" strokeLinecap="round" strokeLinejoin="round">
          {map.streets.map((s, i) => (
            <path key={i} d={path({ type: 'LineString', coordinates: s.coords }) ?? ''} strokeWidth={(STREET_WIDTH[s.kind] ?? 1) * k} />
          ))}
        </g>
        <path
          data-role="walk"
          d={path({ type: 'LineString', coordinates: map.path }) ?? ''}
          fill="none"
          stroke="#F57D50"
          strokeWidth={4 * k}
          strokeDasharray={`0 ${7 * k}`}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {guide.labels.map((l) => {
          const { x, y } = xy(l.location);
          return (
            <text key={l.text} x={x} y={y} textAnchor="middle" fontSize={12 * k} fontStyle="italic" fill="#3A7F86" stroke="#FFFFFF" strokeWidth={3 * k} paintOrder="stroke">
              {l.text}
            </text>
          );
        })}
        {/* A marker pushed off its spot gets a thin line back to where the stop really is. */}
        {placed.map((p, i) => {
          const o = projected[i];
          return (p.x !== o.x || p.y !== o.y) && <line key={i} x1={o.x} y1={o.y} x2={p.x} y2={p.y} stroke="#6B7280" strokeWidth={k} />;
        })}
      </svg>
      {guide.stops.map((stop, i) => {
        const [left, top] = [pct(placed[i].x, x0, x1), pct(placed[i].y, y0, y1)];
        // Open the card away from the map's nearest edges so it stays on the map.
        const side = +left < 100 / 3 ? 'left-0' : +left > 200 / 3 ? 'right-0' : 'left-1/2 -translate-x-1/2';
        return (
          <details
            key={i}
            name="stop"
            data-role="stop-marker"
            className="group absolute -translate-x-1/2 -translate-y-1/2 open:z-10"
            style={{ left: `${left}%`, top: `${top}%` }}
          >
            <summary
              aria-label={`${i + 1}. ${stop.name}`}
              className="list-none [&::-webkit-details-marker]:hidden flex items-center justify-center w-7 h-7 rounded-full border-2 border-white shadow bg-[#F57D50] text-white text-sm font-bold cursor-pointer transition-colors hover:bg-[#2A9D8F] group-open:bg-[#2A9D8F]"
            >
              {i + 1}
            </summary>
            <div className={`absolute ${side} ${+top > 55 ? 'bottom-9' : 'top-9'} w-56 bg-white rounded-xl shadow-lg p-3`}>
              <p className="font-heading font-bold text-gray-900">{stop.name}</p>
              {stop.description && <p className="text-sm text-gray-600 mt-1">{stop.description}</p>}
            </div>
          </details>
        );
      })}
    </div>
  );
}
