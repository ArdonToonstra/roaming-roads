// Server component: a city guide's walk drawn over OSM water, parks and streets (from scripts/fetch-city.ts).
// Same palette and no-client-JS approach as TripSchematicMap; stop markers are plain in-page links.
import { geoMercator, geoPath } from 'd3-geo';
import type { CityGuide, CityMap, GeoPoint } from '@/types/content';
import { EXTRA_META, EXTRA_TYPES } from '@/lib/guideExtras';
import { spread } from './TripSchematicMap';

const W = 800;
const R = 14; // stop marker radius in viewBox units
const STREET_WIDTH: Record<string, number> = { primary: 3, secondary: 2.5, tertiary: 1.75, pedestrian: 3.5 };

export default function CityGuideMap({ guide, map }: { guide: CityGuide; map: CityMap }) {
  const [west, south, east, north] = map.bbox;
  const frame = { type: 'MultiPoint' as const, coordinates: [[west, south], [east, north]] };
  const projection = geoMercator().fitWidth(W, frame);
  const path = geoPath(projection).digits(1);
  const [[x0, y0], [x1, y1]] = path.bounds(frame);
  // Cut shapes to the frame (plus a margin so the cut edge isn't visible); fetch-city only clamped them to a wider box.
  projection.clipExtent([[x0 - 10, y0 - 10], [x1 + 10, y1 + 10]]);
  const xy = (p: GeoPoint) => {
    const [x, y] = projection(p) ?? [NaN, NaN];
    return { x, y };
  };

  const projected = guide.stops.map((s) => xy(s.location));
  const placed = spread(projected, R * 2.2);
  const extras = guide.extras.map((e) => ({ ...e, ...xy(e.location) }));
  const usedTypes = EXTRA_TYPES.filter((t) => guide.extras.some((e) => e.type === t));

  return (
    <>
      <svg viewBox={`${x0} ${y0} ${x1 - x0} ${y1 - y0}`} className="block w-full h-auto" role="img" aria-label={`Walking map of ${guide.title}`}>
        <rect x={x0} y={y0} width={x1 - x0} height={y1 - y0} fill="#F7F5F0" />
        {map.parks.map((ring, i) => (
          <path key={i} d={path({ type: 'Polygon', coordinates: [ring] }) ?? ''} fill="#DCEBD5" />
        ))}
        {map.water.map((ring, i) => (
          <path key={i} data-role="water" d={path({ type: 'Polygon', coordinates: [ring] }) ?? ''} fill="#CFE6E6" stroke="#9CCBCB" />
        ))}
        <g fill="none" stroke="#D6D1C4" strokeLinecap="round" strokeLinejoin="round">
          {map.streets.map((s, i) => (
            <path key={i} d={path({ type: 'LineString', coordinates: s.coords }) ?? ''} strokeWidth={STREET_WIDTH[s.kind] ?? 1.5} />
          ))}
        </g>
        <path
          data-role="walk"
          d={path({ type: 'LineString', coordinates: map.path }) ?? ''}
          fill="none"
          stroke="#F57D50"
          strokeWidth={5}
          strokeDasharray="0 9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {guide.labels.map((l) => {
          const { x, y } = xy(l.location);
          return (
            <text key={l.text} x={x} y={y} textAnchor="middle" fontSize={14} fontStyle="italic" fill="#3A7F86" stroke="#FFFFFF" strokeWidth={3} paintOrder="stroke" pointerEvents="none">
              {l.text}
            </text>
          );
        })}
        {extras.map((e) => {
          const { Icon } = EXTRA_META[e.type];
          return (
            <g key={e.name} data-role="extra">
              <title>{e.name}</title>
              <circle cx={e.x} cy={e.y} r={10} fill="#2A9D8F" stroke="#FFFFFF" strokeWidth={2} />
              <Icon x={e.x - 6} y={e.y - 6} size={12} color="#FFFFFF" strokeWidth={2.5} />
            </g>
          );
        })}
        {guide.stops.map((stop, i) => {
          const p = placed[i];
          const o = projected[i];
          return (
            <a key={i} href={`#stop-${i + 1}`} className="group">
              <title>{stop.name}</title>
              {(p.x !== o.x || p.y !== o.y) && <line x1={o.x} y1={o.y} x2={p.x} y2={p.y} stroke="#4C3A7A" strokeWidth={1} />}
              <circle data-role="stop-marker" cx={p.x} cy={p.y} r={R} fill="#F57D50" stroke="#FFFFFF" strokeWidth={3} className="transition-colors group-hover:fill-[#4C3A7A]" />
              <text x={p.x} y={p.y} dy="0.35em" textAnchor="middle" fontSize={14} fontWeight={700} fill="#FFFFFF" pointerEvents="none">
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
