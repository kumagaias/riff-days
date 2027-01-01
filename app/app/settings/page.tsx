'use client'
import { must } from '@/components/data'
import { RecordForm, type Values } from '@/components/form'
import { useApp } from '@/components/providers'
import { useSession } from '@/components/session'
import { useCountries } from '@/components/catalog'
import { Button, Card } from '@/components/ui'
import { backend } from '@/lib/backend'
import { clearSets } from '@/lib/domain/offline'

export default function Settings() {
  const { t, locale, toast, fail, confirm, setLocale } = useApp()
  const countries = useCountries()
  const { profile, reloadProfile, signOut } = useSession()
  async function save(v: Values) {
    try {
      await must(backend().from('profiles').update(v).eq('id', profile.id))
      setLocale(v.locale === 'en' ? 'en' : 'ja')
      toast('saved'); reloadProfile()
    } catch (error) { fail(error); return false }
  }
  async function remove() {
    if (!(await confirm(t('deleteDataNote')))) return
    try {
      await must(backend().rpc('delete_my_data'))
      await backend().auth.signOut()
      clearSets(window.localStorage)
      window.location.assign('/')
    } catch (error) { fail(error) }
  }
  return (
    <>
      <h1>{t('settings')}</h1>
      <div className="row end"><Button variant="ghost" onClick={() => void signOut()}>{t('signOut')}</Button></div>
      <Card>
        <RecordForm initial={{ ...profile }} submit={t('save')} onSubmit={save} fields={[
          { name: 'display_name', label: t('displayName'), required: true, max: 60 },
          { name: 'locale', label: t('language'), type: 'select', options: [{ value: 'ja', label: '日本語' }, { value: 'en', label: 'English' }] },
          { name: 'timezone', label: t('timezone'), type: 'select', options: Intl.supportedValuesOf('timeZone').concat('UTC').map((z) => ({ value: z, label: z })) },
          { name: 'country', label: t('homeCountry'), type: 'select', options: [{ value: '', label: t('notSet') }, ...countries.map((c) => ({ value: c.code, label: locale === 'ja' ? c.label_ja : c.label_en }))] },
          { name: 'instruments', label: t('instruments'), max: 200 },
          { name: 'genres', label: t('genres'), max: 200 },
          { name: 'availability', label: t('availability'), max: 200 },
          { name: 'bio', label: t('bio'), type: 'textarea', max: 500 },
        ]} />
      </Card>
      <Card title={t('deleteData')}>
        <p className="muted">{t('deleteDataNote')}</p>
        <Button variant="danger" onClick={remove}>{t('deleteData')}</Button>
      </Card>
    </>
  )
}
