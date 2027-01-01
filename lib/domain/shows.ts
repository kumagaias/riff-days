export type Point = [number, number]
export type Sort = 'soon' | 'name' | 'country' | 'near'
type Sortable = { title: string; country: string; start_date: string | null; places?: Point[] }

/** The flag of a two-letter country code, drawn by the device's emoji font. */
export const flag = (code: string) => (/^[A-Z]{2}$/.test(code) ? String.fromCodePoint(...[...code].map((c) => 127397 + c.charCodeAt(0))) : '')

/** Great-circle distance in kilometres. */
export function distanceKm([lat1, lon1]: Point, [lat2, lon2]: Point): number {
  const rad = Math.PI / 180
  const a = Math.sin(((lat2 - lat1) * rad) / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(((lon2 - lon1) * rad) / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(a))
}

/** Distance to the closest venue of a show, or Infinity when none is known. */
export const nearest = (here: Point, show: { places?: Point[] }) => Math.min(Infinity, ...(show.places ?? []).map((p) => distanceKm(here, p)))

const STATION_KM = 3
const bare = (station: string) => station.trim().replace(/駅$/, '')

/** The position of a station some listing is under, so that a station name also finds its neighbours. */
export function stationPoint(query: string, listed: { station: string; places?: Point[] }[]): Point | null {
  const name = bare(query)
  return (name && listed.find((s) => bare(s.station) === name)?.places?.[0]) || null
}

export const nearStation = (station: Point | null, show: { places?: Point[] }) => station !== null && nearest(station, show) <= STATION_KM

export function sortShows<T extends Sortable>(shows: T[], sort: Sort, here: Point | null): T[] {
  const soon = (a: T, b: T) => (a.start_date ?? '9999').localeCompare(b.start_date ?? '9999')
  const by = {
    soon,
    name: (a: T, b: T) => a.title.localeCompare(b.title),
    country: (a: T, b: T) => a.country.localeCompare(b.country) || soon(a, b),
    near: (a: T, b: T) => (here ? nearest(here, a) - nearest(here, b) || soon(a, b) : soon(a, b)),
  }[sort]
  return [...shows].sort(by)
}

/** The same day some months on, as YYYY-MM-DD; a shorter month ends on its last day. */
export function monthsAfter(today: string, months: number): string {
  const [y, m, d] = today.split('-').map(Number) as [number, number, number]
  const last = new Date(Date.UTC(y, m - 1 + months + 1, 0)).getUTCDate()
  return new Date(Date.UTC(y, m - 1 + months, Math.min(d, last))).toISOString().slice(0, 10)
}

export const HOME_COUNTRIES = ['JP', 'US', 'GB', 'DE', 'CA', 'AU']

const ZONES: [RegExp, string][] = [
  [/^Asia\/Tokyo$/, 'JP'], [/^Europe\/London$/, 'GB'], [/^Europe\/(Berlin|Busingen)$/, 'DE'], [/^Australia\//, 'AU'],
  [/^America\/(Toronto|Vancouver|Edmonton|Winnipeg|Halifax|St_Johns|Regina|Moncton|Whitehorse|Iqaluit)$/, 'CA'],
  [/^(America\/(New_York|Chicago|Denver|Los_Angeles|Phoenix|Anchorage|Detroit|Boise|Juneau|Indiana\/.+|Kentucky\/.+)|Pacific\/Honolulu)$/, 'US'],
]

/** A guess at the reader's country that needs no permission; '' when it is not one we list. */
export const countryOfTimeZone = (zone: string) => ZONES.find(([pattern]) => pattern.test(zone))?.[1] ?? ''
