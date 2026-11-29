import type { GeoPoint } from '@/types/content'

const BASE = 'https://www.google.com/maps/dir/?api=1&travelmode=walking'
const ll = ([lng, lat]: GeoPoint) => `${lat},${lng}`
const q = (s: string) => encodeURIComponent(s)

// Maps URLs accept at most 3 waypoints in mobile browsers and 9 elsewhere:
// https://developers.google.com/maps/documentation/urls/get-started#directions-action
// ponytail: sized for the strictest platform, so a 10-stop walk becomes 3 links; raise it if phones turn out to accept more.
export const MAX_WAYPOINTS = 3

/** Walking directions to one point, from wherever the visitor is now. */
export const directionsTo = (p: GeoPoint) => `${BASE}&destination=${q(ll(p))}`

/** A Maps search, for places we only know by name. */
export const searchFor = (query: string) => `https://www.google.com/maps/search/?api=1&query=${q(query)}`

export interface WalkLink {
  url: string
  from: number // 1-based stop number this part starts at
  to: number // 1-based stop number this part ends at (inclusive)
}

/** The whole walk in as few Maps links as the waypoint limit allows; each part starts where the previous one ended. */
export function walkLinks(stops: GeoPoint[]): WalkLink[] {
  const step = MAX_WAYPOINTS + 1
  const links: WalkLink[] = []
  for (let i = 0; i < stops.length - 1; i += step) {
    const part = stops.slice(i, i + step + 1)
    const middle = part.slice(1, -1)
    links.push({
      url:
        `${BASE}&origin=${q(ll(part[0]))}&destination=${q(ll(part[part.length - 1]))}` +
        (middle.length ? `&waypoints=${q(middle.map(ll).join('|'))}` : ''),
      from: i + 1,
      to: i + part.length,
    })
  }
  return links
}
