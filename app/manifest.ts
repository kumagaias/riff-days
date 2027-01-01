import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'riffdays', short_name: 'riffdays', start_url: '/app', display: 'standalone',
    background_color: '#171b1a', theme_color: '#171b1a',
    icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' }],
  }
}
