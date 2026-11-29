// Server component: a city guide's walk drawn over OSM water, parks and streets (from scripts/fetch-city.ts).
// Same palette and no-client-JS approach as TripSchematicMap; stop markers are plain in-page links.
import { geoMercator, geoPath } from 'd3-geo';
import type { CityGuide, CityMap, GeoPoint } from '@/types/content';
import { EXTRA_META, EXTRA_TYPES } from '@/lib/guideExtras';
import { spread } from './TripSchematicMap';

// Design width: every size below is in px at this width. A phone shows the map ~0.7×, a desktop column ~1.2×,
// so markers stay a 24 px tap target on a 343 px phone map (CityGuideMap.test.tsx pins this).
const W = 480;
const R = 16; // stop marker radius
const XR = 11; // extra marker radius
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
  const k = (x1 - x0) / W; // keeps markers the same on-screen size however wide the frame got
  // Cut shapes to the frame (plus a margin so the cut edge isn't visible); fetch-city only clamped them to a wider box.
  projection.clipExtent([[x0 - 10 * k, y0 - 10 * k], [x1 + 10 * k, y1 + 10 * k]]);
  const xy = (p: GeoPoint) => {
    const [x, y] = projection(p) ?? [NaN, NaN];
    return { x, y };
  };

  // Stops and extras are pushed apart together, so a tip next to a stop isn't hidden under its marker.
  const projected = [...guide.stops, ...guide.extras].map((s) => xy(s.location));
  const placed = spread(projected, R * 2.2 * k);
  const n = guide.stops.length;
  const usedTypes = EXTRA_TYPES.filter((t) => guide.extras.some((e) => e.type === t));
  const leader = (i: number) => {
    const [p, o] = [placed[i], projected[i]];
    return (p.x !== o.x || p.y !== o.y) && <line x1={o.x} y1={o.y} x2={p.x} y2={p.y} stroke="#4C3A7A" strokeWidth={k} />;
  };

  return (
    <>
      <svg
        viewBox={`${x0} ${y0} ${x1 - x0} ${y1 - y0}`}
        className="block w-full h-auto lg:max-h-[calc(100vh-21rem)]" // sticky top, legend and the Maps buttons take the other 21rem
        role="group"
        aria-label={`Walking map of ${guide.title}`}
      >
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
            <text key={l.text} x={x} y={y} textAnchor="middle" fontSize={12 * k} fontStyle="italic" fill="#3A7F86" stroke="#FFFFFF" strokeWidth={3 * k} paintOrder="stroke" pointerEvents="none">
              {l.text}
            </text>
          );
        })}
        {guide.extras.map((e, j) => {
          const { Icon } = EXTRA_META[e.type];
          const p = placed[n + j];
          return (
            <g key={e.name} data-role="extra">
              <title>{e.name}</title>
              {leader(n + j)}
              <circle data-role="extra-marker" cx={p.x} cy={p.y} r={XR * k} fill="#2A9D8F" stroke="#FFFFFF" strokeWidth={2 * k} />
              <Icon x={p.x - 6.5 * k} y={p.y - 6.5 * k} size={13 * k} color="#FFFFFF" strokeWidth={2.5} />
            </g>
          );
        })}
        {guide.stops.map((stop, i) => {
          const p = placed[i];
          return (
            <a key={i} href={`#stop-${i + 1}`} className="group">
              <title>{stop.name}</title>
              {leader(i)}
              <circle data-role="stop-marker" cx={p.x} cy={p.y} r={R * k} fill="#F57D50" stroke="#FFFFFF" strokeWidth={3 * k} className="transition-colors group-hover:fill-[#4C3A7A]" />
              <text x={p.x} y={p.y} dy="0.35em" textAnchor="middle" fontSize={15 * k} fontWeight={700} fill="#FFFFFF" pointerEvents="none">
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
