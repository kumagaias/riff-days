import type { Locale } from '@/lib/i18n/dictionary'

const IDEAS = {
  ja: ['スタジオ入り', 'セッション', '音合わせ', 'バンド練', '爆音の会'],
  en: ['jam session', 'band practice', 'rehearsal', 'loud night', 'run-through'],
}

/** A ready-made title that can be typed over: the band's name if there is one, else a random idea. */
export function suggestTitle(locale: Locale, band: string | undefined, now = new Date(), pick = Math.random()): string {
  const month = new Intl.DateTimeFormat(locale, { month: 'long' }).format(now)
  const what = band ? (locale === 'ja' ? 'リハ' : 'rehearsal') : IDEAS[locale][Math.floor(pick * IDEAS[locale].length)]!
  const title = locale === 'ja' ? `${band ? `${band} ` : ''}${month}の${what}` : `${band ? `${band} ` : ''}${month} ${what}`
  return title.slice(0, 80)
}
