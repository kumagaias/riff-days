'use client'
import { useBand } from '@/components/band'
import { useApp } from '@/components/providers'
import { MemberBoard } from '@/components/session-board/member'

export default function NextSessionPage() {
  const { t } = useApp()
  const { role } = useBand()
  return role === 'support' ? <p className="muted">{t('supportOnly')}</p> : <MemberBoard />
}
