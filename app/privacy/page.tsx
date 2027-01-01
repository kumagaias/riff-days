'use client'
import { Header } from '@/components/brand'
import { useApp } from '@/components/providers'

const ISSUES = 'https://github.com/kumagaias/riff-days/issues'

const PAGE = {
  ja: {
    title: '利用とプライバシー',
    parts: [
      ['預かるもの', 'アカウント登録ではメールアドレス、表示名、パスワード（認証基盤が管理）を預かります。あとは入力された内容（予定、曲、録音、コメントなど）だけです。位置情報は取得しません。'],
      ['登録なしの利用', '日程調整のリンクを知っている人は、タイトル、名前、回答、ひとことを見られます。90日で削除します。幹事はいつでも削除できます。'],
      ['不正利用の防止', '登録なしの操作の回数を制限するため、接続元IPアドレスを秘密の値と混ぜてハッシュ化し、1日以内に削除します。'],
      ['見える範囲', 'バンドの情報はそのバンドのメンバーだけが読めます。予定の重なりは本人にだけ表示します。「気になる」は、自分で共有したバンドにだけ見えます。'],
      ['削除', '設定の「データを削除」で、プロフィールと本人のデータを消せます。'],
      ['掲載してよいもの', '自分で作った曲、権利を持つ録音、共有を許された音源だけを登録してください。カバー曲の歌詞や譜面は載せないでください。'],
      ['掲載情報', 'フェスとスタジオの情報は公式ページで確認した日のものです。最新情報は公式で確認してください。予約やチケット販売はしません。'],
    ],
    contact: '訂正・削除の依頼（公開の掲示板です。個人情報は書かないでください）',
  },
  en: {
    title: 'Terms and privacy',
    parts: [
      ['What we keep', 'An account holds your email address, display name and password (kept by the auth service). Beyond that, only what you type: plans, songs, recordings, comments. We do not collect your location.'],
      ['Without an account', 'Anyone with a poll link can see its title, names, answers and comments. Polls are removed after 90 days, and the organizer can delete one at any time.'],
      ['Abuse limits', 'To limit actions taken without an account, we hash your IP address with a secret value and delete it within a day.'],
      ['Who sees what', 'A band’s data is readable by its members only. Clashes are shown to you alone. Saved events are visible only to bands you share them with.'],
      ['Deleting', '“Delete my data” in Settings removes your profile and your own records.'],
      ['What you may add', 'Only your own songs, recordings you have rights to, or audio you may share. Please do not add lyrics or scores of cover songs.'],
      ['Listings', 'Festival and studio facts are as of the day they were checked on the official page. Confirm the latest there. We do not book or sell tickets.'],
    ],
    contact: 'Ask for a correction or removal (a public board: do not post personal details)',
  },
}

export default function Privacy() {
  const { locale } = useApp()
  const page = PAGE[locale]
  return (
    <>
      <Header />
      <main>
        <h1>{page.title}</h1>
        {page.parts.map(([heading, body]) => <section key={heading}><h2>{heading}</h2><p>{body}</p></section>)}
        <p><a href={ISSUES} target="_blank" rel="noopener noreferrer">{page.contact}</a></p>
      </main>
    </>
  )
}
