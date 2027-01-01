'use client'
import { useSyncExternalStore } from 'react'
import { countryOfTimeZone, flag, HOME_COUNTRIES } from '@/lib/domain/shows'
import { useCountries } from './catalog'
import { useLoad } from './data'
import { signedInCountry } from './plan-claim'
import { useApp } from './providers'
import { Select } from './ui'

const KEY = 'riffdays.country'
const listeners = new Set<() => void>()
const subscribe = (fn: () => void) => { listeners.add(fn); return () => void listeners.delete(fn) }
/** null until the reader chooses; '' means every country. */
const chosen = () => window.localStorage.getItem(KEY)

export function setCountry(code: string) {
  window.localStorage.setItem(KEY, code)
  listeners.forEach((fn) => fn())
}

/** The reader's choice, else the profile's home country, else where the device's clock says they are. */
export function useCountry(): string {
  const pick = useSyncExternalStore(subscribe, chosen, () => null)
  const home = useLoad(signedInCountry, [])
  const device = useSyncExternalStore(subscribe, () => countryOfTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone), () => '')
  return pick ?? (home.data || device)
}

export function CountrySelect() {
  const { t, locale } = useApp()
  const value = useCountry()
  const listed = useCountries()
  const codes = listed.length ? listed : HOME_COUNTRIES.map((code) => ({ code, label_ja: code, label_en: code }))
  return (
    <div className="country-pick">
      <Select label={t('country')} value={value} onChange={setCountry} options={[
        { value: '', label: t('allCountries'), short: '🌐' },
        ...codes.map((c) => ({ value: c.code, label: `${flag(c.code)} ${locale === 'ja' ? c.label_ja : c.label_en}`, short: flag(c.code) })),
      ]} />
    </div>
  )
}
