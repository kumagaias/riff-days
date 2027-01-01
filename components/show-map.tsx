'use client'
import 'leaflet/dist/leaflet.css'
import { useEffect, useRef } from 'react'
import { useApp } from './providers'
import type { Show } from './shows'

/** The listed shows as pins. The map images come from OpenStreetMap, asked for only when this is open. */
export function ShowMap({ shows }: { shows: Show[] }) {
  const { t, locale } = useApp()
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let closed = false
    let remove = () => {}
    // Loaded here: the library needs the browser, and most visits never open the map.
    void import('leaflet').then(({ default: L }) => {
      if (closed || !box.current) return
      const map = L.map(box.current, { scrollWheelZoom: false }).setView([36, 138], 5)
      remove = () => map.remove()
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 16, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(map)
      const points: [number, number][] = []
      for (const show of shows) {
        for (const point of show.places ?? []) {
          // Built from elements, so that a title is never read as markup.
          const popup = document.createElement('div')
          const link = document.createElement('a')
          link.href = show.official_url
          link.target = '_blank'
          link.rel = 'noopener noreferrer'
          link.textContent = show.title
          popup.append(link, document.createElement('br'), [show.start_date, show.end_date !== show.start_date && show.end_date].filter(Boolean).join(' – '))
          L.circleMarker(point, { radius: 9, color: '#171b1a', weight: 2, fillColor: '#d6f469', fillOpacity: 1 }).bindPopup(popup).addTo(map)
          points.push(point)
        }
      }
      if (points.length) map.fitBounds(points, { padding: [30, 30], maxZoom: 9 })
    })
    return () => { closed = true; remove() }
  }, [shows, locale])

  return <div ref={box} className="show-map" role="region" aria-label={t('mapView')} />
}
