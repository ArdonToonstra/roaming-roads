# City guides — design

Date: 2026-11-28
Status: approved in brainstorming, awaiting spec review

## Goal

Add city guides to Roaming Roads, starting with Antwerp only. A guide is one
walking route through the city plus a handful of loose tips nearby. It must
work for both:

- **Inspiration at home:** a good-looking page with a stylised city map in the
  site's own style.
- **Use on the street:** on a phone in the city, with one tap to Google Maps
  for walking directions, per stop or for the whole walk.

Success: `/guides/antwerpen` shows a stylised map of Antwerp with the walk drawn
through real streets, numbered stops linked to a list below/beside it,
nearby tips as icons, and working Google Maps links. No client-side map JS, no
API key, fully static.

## Decisions taken

| Question | Decision |
|---|---|
| Purpose | Both inspiration and on-the-go use. |
| Route structure | One main walking route (~8–12 stops) plus loose "extras" without a line. |
| Map rendering | Server-rendered SVG built from OpenStreetMap data (approach A), in the style of `TripSchematicMap`. |
| On-the-go | Google Maps links (per stop + whole walk). No interactive Leaflet map. |
| Language | English, like the rest of the site. |

Out of scope (add when a second city needs it): multiple routes per city,
opening hours/prices per stop, zoom/pan, street names on the map, sharing code
with `TripSchematicMap`, reviving the unused `TripDetailMap` (Leaflet).

## 1. Content model

One file per city: `web/content/cities/<slug>.yml`; the filename is the slug.
Country is referenced by slug, so this adds `web/content/countries/belgium.yml`.
Media fields are filenames resolved through `media.yml`, as for trips.

```yaml
title: Antwerp
status: draft                 # draft | coming_soon | published — same behaviour as trips
country: belgium
coverImage: antwerpen-kathedraal.jpg
description: "One walking day through Antwerp, from the station to the docks."
walk:
  distance: 7 km              # display string, hand-written
  duration: 3–4 hours (without stops)
stops:                        # the route, in order; numbered on the map
  - name: Antwerpen-Centraal
    location: [4.4211, 51.2172]   # [lng, lat], same as trips
    description: "Start under the dome of the railway cathedral."
    tips: |-                  # optional, markdown
      - Grab coffee at ...
    gallery: [centraal-1.jpg] # optional
extras:                       # loose tips: marker, no line
  - name: Café Kulminator
    type: drink               # eat | drink | shop | see
    location: [4.40, 51.21]
    description: "Belgian beer bar with a cellar of aged bottles."
```

Types in `web/src/types/content.ts`:

```ts
export type GuideExtraType = 'eat' | 'drink' | 'shop' | 'see'

export interface GuideStop {
  name: string
  location: GeoPoint
  description?: string
  tips?: string // markdown
  gallery: MediaItem[]
}

export interface GuideExtra {
  name: string
  type: GuideExtraType
  location: GeoPoint
  description?: string
}

export interface CityGuide {
  id: string
  slug: string
  title: string
  status: 'draft' | 'coming_soon' | 'published'
  country: Country
  coverImage: MediaItem
  description?: string
  walk: { distance?: string; duration?: string }
  stops: GuideStop[]
  extras: GuideExtra[]
}
```

Loading goes through `web/src/lib/data.ts` the same way trips are loaded
(country and media resolved at build time; `draft` excluded in production).

## 2. Map data and the map component

### `web/scripts/fetch-city.ts <slug>` (one-shot, like `fetch-geo.ts`)

1. Read `content/cities/<slug>.yml`. Bounding box = all stops and extras,
   padded by ~400 m.
2. **Overpass API (OSM)** within that box:
   - water: the Scheldt and the docks (`natural=water`, `waterway=riverbank`
     / river areas)
   - parks: `leisure=park`
   - streets: `highway` in `primary`, `secondary`, `tertiary`, `pedestrian`
   - no buildings (too heavy, too busy)
3. **OSRM, foot profile**: one route through all stops in order. Store the path
   geometry and the routed distance in metres.
4. Round coordinates to ~10 m precision (4 decimals), drop consecutive
   duplicate points.
5. Write `web/src/data/cities/<slug>.json`, committed so the build runs
   offline:

```json
{
  "bbox": [minLng, minLat, maxLng, maxLat],
  "stops": [[lng, lat], ...],
  "water": [/* GeoJSON features */],
  "parks": [/* GeoJSON features */],
  "streets": [{ "kind": "primary|secondary|tertiary|pedestrian", "coords": [[lng, lat], ...] }],
  "path": [[lng, lat], ...],
  "distanceM": 6840
}
```

`stops` records the coordinates the file was generated from, for the
consistency check below. The script prints the routed distance so the
hand-written `walk.distance` can be corrected.

### `web/src/components/CityGuideMap.tsx` (server component, SVG, no client JS)

Projection: `geoMercator().fitExtent(...)` on the bbox. Layers, bottom to top:

1. Water (Scheldt + docks) in blue, with a "Scheldt" label.
2. Parks in soft green.
3. Streets as thin lines; pedestrian streets slightly thicker.
4. The walking path as a thick dashed line in the site's accent colour.
5. Extras as small icons per type (eat/drink/shop/see).
6. Numbered stop markers (1, 2, 3 …), each an `<a href="#stop-N">`.

A legend under the map explains the extra-type icons. Light/dark theming
follows the same approach as `TripSchematicMap`.

### Consistency check

A vitest test asserts that each city's YAML stop coordinates equal the
`stops` stored in its generated JSON. Moving or adding a stop without
re-running the script fails CI instead of silently drawing a wrong route.

## 3. Pages

### `/guides/[slug]` — e.g. `/guides/antwerpen`

Mobile-first:

1. **Header:** cover image, title, description; chips with distance, duration,
   number of stops.
2. **Map + stops:**
   - mobile: full-width map, then the **"Open walk in Google Maps"** button,
     then the stops.
   - desktop: two columns; the map is sticky on the left, the stops scroll on
     the right.
3. **Stops:** numbered list, each with `id="stop-N"`, number badge, name,
   description, tips (markdown via `RichText.tsx`), optional gallery, and a
   **"Directions"** link: Google Maps walking directions to that stop.
4. **"Also nearby":** extras grouped by type (Eat / Drink / Shop / See) with
   icon, name, short text and a Maps link.

### `/guides`

Simple grid of city cards (cover, title, distance, number of stops). Only
Antwerp for now. "Guides" is added to `Navigation.tsx` next to Adventures and
Globe (desktop and mobile menus).

### Google Maps links

Built with the documented Maps URLs format
(`https://www.google.com/maps/dir/?api=1&travelmode=walking&destination=…&waypoints=…`).

- Per stop: destination only, so Maps routes from the user's current location.
- Whole walk: origin = first stop, destination = last stop, waypoints = the
  rest.
- **Verify during implementation:** the waypoint limit per platform (the mobile
  app may accept fewer than desktop). If the walk exceeds it, split the button
  into "Part 1 / Part 2" links that each fit the limit.

One small pure helper builds these URLs.

## 4. Testing

- **vitest:** YAML-vs-JSON stop consistency (section 2); Google Maps URL
  helper (per-stop URL, whole-walk URL, splitting when over the limit).
- **Playwright:** open `/guides/antwerpen`; assert the map SVG, all numbered
  stops, and the Maps button render; assert "Guides" is in the navigation.
  Playwright runs against `pnpm dev`, where drafts are visible, so this works
  while Antwerp is still `draft`.
- `status: draft` behaves as for trips: not built in production.

## 5. Content

Implementation ships the structure with a proposed Antwerp route of ~10 stops
and a few extras, using placeholder text. Real descriptions, favourite
addresses and photos are written by the site owner.
