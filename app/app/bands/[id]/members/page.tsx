'use client'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { useBand } from '@/components/band'
import { must, useLoad } from '@/components/data'
import { RecordForm, type Values } from '@/components/form'
import { List, Loaded } from '@/components/list'
import { useApp } from '@/components/providers'
import { useSession } from '@/components/session'
import { Button, Card, Select } from '@/components/ui'
import { backend } from '@/lib/backend'
import { members } from '@/lib/queries'
import type { Invite, Member } from '@/lib/types'

export default function Members() {
  const { t, toast, fail, confirm, locale } = useApp()
  const { profile } = useSession()
  const { band, admin, role } = useBand()
  const router = useRouter()
  const [link, setLink] = useState('')
  const state = useLoad(async () => {
    const [people, invites, offers] = await Promise.all([
      members(band.id),
      admin ? must<Invite[]>(backend().from('band_invites').select('id, granted_role, expires_at, revoked_at, max_uses, used_count').eq('band_id', band.id).is('revoked_at', null)) : Promise.resolve([]),
      must<{ to_user_id: string }[]>(backend().from('ownership_offers').select('to_user_id').eq('band_id', band.id)),
    ])
    return { people, invites, offered: offers.some((o) => o.to_user_id === profile.id) }
  }, [band.id])

  async function rpc(name: string, args: Record<string, unknown>, done = true) {
    try { await must(backend().rpc(name, args)); if (done) toast('saved'); state.reload(); return true } catch (error) { fail(error); return false }
  }
  async function invite(v: Values) {
    try {
      const token = await must<string>(backend().rpc('create_invite', { p_band: band.id, p_role: String(v.role) }))
      setLink(`${window.location.origin}/join/${token}`)
      state.reload()
    } catch (error) { fail(error) }
  }
  async function leave() {
    if (!(await confirm(t('leave')))) return
    if (await rpc('remove_member', { p_band: band.id, p_user: profile.id })) router.replace('/app/bands')
  }
  async function dissolve() {
    if (!(await confirm(`${t('dissolve')}: ${t('confirmRemove')}`))) return
    if (await rpc('dissolve_band', { p_band: band.id })) router.replace('/app/bands')
  }
  async function saveMine(v: Values) {
    try {
      await must(backend().from('band_members').update({ instruments: String(v.instruments), public_ok: Boolean(v.public_ok) }).eq('band_id', band.id).eq('user_id', profile.id))
      toast('saved'); state.reload()
    } catch (error) { fail(error) }
  }
  const roles = (role === 'owner' ? ['member', 'admin', 'support'] as const : ['member', 'support'] as const).map((r) => ({ value: r, label: t(r) }))
  const canRemove = (m: Member) => m.user_id !== profile.id && m.role !== 'owner' && (role === 'owner' || (role === 'admin' && m.role !== 'admin'))

  return (
    <Loaded state={state}>
      {({ people, invites, offered }) => {
        const mine = people.find((p) => p.user_id === profile.id)
        return (
          <>
            {offered && <Card><Button onClick={() => rpc('accept_ownership', { p_band: band.id }).then((ok) => ok && window.location.reload())}>{t('acceptOwner')}</Button></Card>}
            <Card title={t('members')}>
              <List items={people} row={(m) => (
                <>
                  <span>{m.profiles?.display_name} <span className="muted">{t(m.role)} {m.instruments}</span></span>
                  <span className="row">
                    {role === 'owner' && m.role !== 'owner' && (
                      <>
                        <Select label={t('role')} value={m.role} options={roles} onChange={(r) => rpc('set_member_role', { p_band: band.id, p_user: m.user_id, p_role: r })} />
                        {m.role !== 'support' && <Button variant="ghost" onClick={() => rpc('offer_ownership', { p_band: band.id, p_user: m.user_id }, false).then((ok) => ok && toast('offered'))}>{t('offerOwner')}</Button>}
                      </>
                    )}
                    {canRemove(m) && <Button variant="danger" onClick={async () => { if (await confirm(t('removeMember'))) await rpc('remove_member', { p_band: band.id, p_user: m.user_id }) }}>{t('removeMember')}</Button>}
                  </span>
                </>
              )} />
            </Card>
            {mine && (
              <Card title={t('yourParts')}>
                <RecordForm key={band.id} initial={{ instruments: mine.instruments, public_ok: mine.public_ok }} submit={t('save')} onSubmit={saveMine}
                  fields={[{ name: 'instruments', label: t('instruments'), max: 200 }, { name: 'public_ok', label: t('publicOk'), type: 'checkbox' }]} />
              </Card>
            )}
            {admin && (
              <Card title={t('invite')}>
                <RecordForm fields={[{ name: 'role', label: t('role'), type: 'select', options: roles }]} submit={t('create')} onSubmit={invite} />
                {link && (
                  <>
                    <label className="field"><span>{t('inviteLink')}</span><input className="control" readOnly value={link} onFocus={(e) => e.target.select()} /></label>
                    <p className="muted">{t('inviteOnce')}</p>
                    <Button variant="ghost" onClick={() => navigator.clipboard.writeText(link).then(() => toast('copied'), fail)}>{t('copy')}</Button>
                  </>
                )}
                <List items={invites} row={(i) => (
                  <>
                    <span className="muted">{t(i.granted_role)} ・ {new Date(i.expires_at).toLocaleDateString(locale)} ・ {i.used_count}/{i.max_uses}</span>
                    <Button variant="ghost" onClick={() => rpc('revoke_invite', { p_invite: i.id })}>{t('revoke')}</Button>
                  </>
                )} />
              </Card>
            )}
            <div className="row">
              {role === 'owner'
                ? <Button variant="danger" onClick={dissolve}>{t('dissolve')}</Button>
                : <Button variant="danger" onClick={leave}>{t('leave')}</Button>}
            </div>
          </>
        )
      }}
    </Loaded>
  )
}
