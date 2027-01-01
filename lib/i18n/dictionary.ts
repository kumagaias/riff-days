import { v2 } from './v2'

/** Every entry carries both languages: [ja, en]. */
const base = {
  tagline: ['社会人バンドのための、もうひとりのメンバー。', "Your band's extra member."],
  subcopy: ['調整と管理の時間を減らして、音楽の時間を増やす。', 'More time for music. Less time managing it.'],
  signIn: ['ログイン', 'Sign in'], signUp: ['アカウント作成', 'Create account'], signOut: ['ログアウト', 'Sign out'],
  email: ['メールアドレス', 'Email'], password: ['パスワード（8文字以上）', 'Password (8+ characters)'],
  displayName: ['表示名', 'Display name'], forgot: ['パスワードを再設定', 'Reset password'], sendReset: ['再設定メールを送る', 'Send reset email'],
  resetSent: ['登録があれば、再設定メールを送りました。', 'If the address is registered, a reset email is on its way.'],
  newPassword: ['新しいパスワード', 'New password'], tryDemo: ['画面の例を見る', 'See a sample'],
  home: ['ホーム', 'Home'], calendar: ['カレンダー', 'Calendar'], bands: ['バンド', 'Bands'], music: ['音楽', 'Music'], more: ['その他', 'More'],
  studios: ['スタジオ', 'Studios'], tuner: ['チューナー', 'Tuner'], metronome: ['メトロノーム', 'Metronome'], settings: ['設定', 'Settings'],
  overview: ['概要', 'Overview'], songs: ['曲', 'Songs'], rehearsals: ['練習', 'Rehearsals'], lives: ['ライブ', 'Live'], members: ['メンバー', 'Members'], website: ['公式サイト', 'Website'],
  save: ['保存', 'Save'], add: ['追加', 'Add'], create: ['作成', 'Create'], remove: ['削除', 'Delete'], cancel: ['キャンセル', 'Cancel'], confirm: ['確定する', 'Confirm'], copy: ['コピー', 'Copy'], edit: ['編集', 'Edit'],
  saved: ['保存しました', 'Saved'],
  headline: ['次のスタジオまで、リンク1本。', 'One link to your next rehearsal.'], lead: ['社会人バンドの日程、スタジオ、曲決め、録音を一か所にまとめます。', 'Dates, studio, song choices and recordings for bands with day jobs, in one place.'],
  stepDatesWhy: ['登録していないメンバーも○△×で答えられます。', 'People without an account can answer too.'], stepStudioWhy: ['よく使う店の公式予約ページと、決まった予約をみんなで共有。', 'Your usual studios, their booking pages, and what is booked.'], stepSongsWhy: ['やりたい曲を出し合い、「弾けるか」まで聞いて決めます。', 'Propose songs and see who can actually play them.'], stepRecordingsWhy: ['練習の録音に「1:23 走ってる」と時刻つきで書き込めます。', 'Pin comments like “1:23 rushing” to your takes.'],
  startOwn: ['自分のバンドで使う', 'Use it with your band'], sessionHistory: ['練習の履歴', 'Past sessions'], sampleAudio: ['見本のため音声はありません。', 'Sample only; no audio.'],
  nextSession: ['次のスタジオ', 'Next rehearsal'], undecided: ['日程調整中', 'Date not set'], answerDates: ['候補に○△×を付けてください', 'Mark the dates below'], venueUndecided: ['スタジオ未定', 'Studio not set'],
  stepDates: ['日程を合わせる', 'Pick a date'], stepStudio: ['スタジオを決める', 'Book a studio'], stepSongs: ['曲を決める', 'Choose songs'], stepRecordings: ['録音を聴き返す', 'Review recordings'],
  noDates: ['候補日はまだありません。', 'No candidate dates yet.'], yourAnswer: ['あなたの回答', 'your answer'], canCome: ['参加できる', 'Can come'], maybeCome: ['調整が必要', 'Maybe'], cannotCome: ['参加できない', 'Cannot come'], guest: ['ゲスト', 'guest'],
  noCandidates: ['候補曲はまだありません。', 'No song candidates yet.'], want: ['やりたい', 'I want it'], wantCount: ['やりたい', 'Want'], partOk: ['弾ける', 'Can play'], partPractice: ['練習すれば', 'With practice'], partNo: ['難しい', 'Too hard'], chosen: ['決定', 'Chosen'], choose: ['この曲に決める', 'Choose'], unchoose: ['決定を外す', 'Undo choice'], listen: ['参考を聴く', 'Listen'], propose: ['候補に出す', 'Propose'], songTitle: ['曲名', 'Song title'], artist: ['アーティスト', 'Artist'], refUrl: ['参考URL（https）', 'Reference URL (https)'],
  studioAfterDate: ['日程が決まると、ここに予約を記録できます。', 'Once a date is set, record the booking here.'], bookedHere: ['ここを予約した', 'Booked here'], CANCELLED_BOOKING: ['取消', 'Cancelled'],
  uploadRecording: ['録音をアップロード', 'Upload a recording'], recordingNote: ['メンバーだけが聴けます。1ファイル50MB、バンド全体で1GBまで。', 'Members only. 50 MB per file, 1 GB per band.'], play: ['再生', 'Play'], commentHere: ['この位置にコメント', 'Comment at this moment'], recordingsMembers: ['録音はメンバーだけが聴けます。', 'Recordings are for band members.'],
  makeLink: ['回答リンクを作る', 'Create answer link'], stopLink: ['リンクを停止', 'Stop the link'], linkLabel2: ['LINEなどに貼るリンク', 'Link to paste in your group chat'], linkNote: ['リンクを知っている人は、登録なしで日程と曲に回答できます。名前と回答は互いに見えます。', 'Anyone with the link can answer without an account. Names and answers are visible to each other.'], newLinkWarn: ['新しいリンクを作ります。以前のリンクは使えなくなります。', 'This makes a new link. The previous one stops working.'], stopLinkWarn: ['リンクを停止します。', 'The link will stop working.'], linkDead: ['このリンクは使えません。', 'This link no longer works.'], yourName: ['あなたの名前', 'Your name'], needName: ['先に名前を入れてください', 'Enter your name first'], pollNoAccount: ['登録せずに日程調整をつくる', 'Make a date poll, no account'], newPollTitle: ['日程調整をつくる', 'New date poll'], newPollLead: ['登録は要りません。つくったリンクを送れば、受け取った人も登録なしで○△×を答えられます。', 'No account needed. Send the link and others can answer without one.'],
  pollName: ['タイトル', 'Title'], pollNameHint: ['例：2月のスタジオ', 'e.g. February rehearsal'], candidate: ['候補', 'Option'], addCandidate: ['候補を追加', 'Add an option'], length: ['1回の長さ', 'Length'], hours: ['時間', ' h'], makePoll: ['リンクをつくる', 'Create the link'], copyLink: ['リンクをコピー', 'Copy link'],
  pollNote: ['このリンクを知っている人は、タイトル、名前、回答を見られます。作成から90日で消えます。', 'Anyone with this link sees the title, names and answers. It is removed after 90 days.'], bandPitch: ['曲決めや録音もまとめるなら', 'For song choices and recordings too:'], aboutBand: ['バンドで使う', 'use it as a band'],
  retry: ['再読み込み', 'Try again'], guestList: ['回答したゲスト', 'Guests who answered'], linkAdminOnly: ['回答リンクは管理者が作れます。', 'Admins create the answer link.'], supportOnly: ['サポートの方は「ライブ」から担当する予定を確認してください。', 'Support players: see your events under Live.'],
  errStorage: ['録音の保存は準備中です。', 'Recording storage is not ready yet.'], errFile: ['音声ファイル（50MBまで、バンドで1GBまで）を選んでください。', 'Choose an audio file (50 MB max, 1 GB per band).'], reload: ['読み込み直す', 'Try again'], copied: ['コピーしました', 'Copied'], loading: ['読み込み中', 'Loading'], empty: ['まだありません', 'Nothing here yet'], notFound: ['見つかりません', 'Not found'],
  confirmRemove: ['削除します。元に戻せません。', 'This will be deleted and cannot be undone.'],
  nextUp: ['次の予定', 'Next up'], unanswered: ['未回答の日程調整', 'Polls awaiting your answer'], practice: ['次に練習する曲', 'Practice next'],
  newBand: ['バンドを作る', 'Create a band'], bandName: ['バンド名', 'Band name'], nameOrigin: ['バンド名の由来', 'Where the name comes from'],
  formedOn: ['結成日', 'Formed on'], genres: ['ジャンル', 'Genres'], area: ['活動エリア', 'Area'], concept: ['コンセプト', 'Concept'],
  invite: ['招待', 'Invite'], inviteLink: ['招待リンク（7日間有効）', 'Invite link (valid 7 days)'], inviteOnce: ['このリンクは今だけ表示されます。', 'This link is shown only now.'],
  revoke: ['取り消す', 'Revoke'], role: ['権限', 'Role'], owner: ['オーナー', 'Owner'], admin: ['管理者', 'Admin'], member: ['メンバー', 'Member'], support: ['サポート', 'Support'],
  yourParts: ['このバンドでの担当', 'Your parts in this band'], publicOk: ['公式サイトに名前と担当を載せてよい', 'Show my name and parts on the public site'],
  leave: ['脱退する', 'Leave band'], removeMember: ['外す', 'Remove'], offerOwner: ['オーナー移譲を依頼', 'Offer ownership'], acceptOwner: ['オーナーを引き受ける', 'Accept ownership'], offered: ['依頼しました。相手の承認で移ります。', 'Offered. It moves when they accept.'],
  dissolve: ['バンドを解散する', 'Dissolve band'], join: ['参加する', 'Join band'], joinTitle: ['バンドへの招待', 'Band invitation'], signInToJoin: ['参加するにはログインしてください', 'Sign in to join'],
  title: ['タイトル', 'Title'], status: ['状態', 'Status'], credits: ['作詞・作曲', 'Credits'], story: ['制作背景', 'Story behind the song'], key: ['キー', 'Key'], bpm: ['BPM', 'BPM'], timeSignature: ['拍子', 'Time signature'], genre: ['ジャンル', 'Genre'], seconds: ['演奏時間（秒）', 'Length (seconds)'],
  IDEA: ['アイデア', 'Idea'], WRITING: ['制作中', 'Writing'], REHEARSING: ['練習中', 'Rehearsing'], READY: ['仕上がり', 'Ready'], ARCHIVED: ['保管', 'Archived'],
  newSong: ['曲を登録', 'Add a song'], songInUse: ['セットリストで使用中のため削除できません。状態を「保管」にしてください。', 'This song is in a setlist. Set its status to Archived instead.'], rights: ['これは自作または共同制作のオリジナル曲で、登録する権利があります', 'This is our own original song and I have the right to add it'],
  lyrics: ['歌詞・コード（[G] のように記述）', 'Lyrics and chords (write chords like [G])'], partNotes: ['構成・パートメモ', 'Structure and part notes'], changeSummary: ['変更内容', 'What changed'],
  saveVersion: ['新しい版を保存', 'Save new version'], version: ['版', 'Version'], links: ['参考リンク', 'Links'], linkLabel: ['名前', 'Label'], url: ['URL（https）', 'URL (https)'],
  shareWith: ['バンドに共有', 'Share with a band'], stopSharing: ['共有をやめる', 'Stop sharing'], personalSongs: ['自分の曲', 'My songs'], history: ['活動の記録', 'Activity history'],
  newPoll: ['日程調整を作る', 'New poll'], polls: ['日程調整', 'Polls'], slot: ['候補', 'Option'], addSlot: ['候補を追加', 'Add option'], start: ['開始', 'Starts'], end: ['終了', 'Ends'], place: ['場所', 'Place'],
  yes: ['○', 'Yes'], maybe: ['△', 'Maybe'], no: ['×', 'No'], best: ['有力', 'Leading'], conflict: ['あなたの予定と重複', 'Overlaps your plans'], confirmSlot: ['この日に決定', 'Pick this date'], confirmedPoll: ['確定しました', 'Confirmed'],
  personalEvent: ['個人の予定', 'Personal plan'], addPersonal: ['個人の予定を追加', 'Add a personal plan'], onlyYou: ['個人の予定はあなただけに表示されます。', 'Personal plans are visible only to you.'],
  type: ['種類', 'Type'], REHEARSAL: ['練習', 'Rehearsal'], LIVE: ['ライブ', 'Live'], OTHER: ['その他', 'Other'],
  DRAFT: ['下書き', 'Draft'], CONFIRMED: ['確定', 'Confirmed'], COMPLETED: ['終了', 'Completed'], CANCELLED: ['中止', 'Cancelled'],
  newRehearsal: ['練習を追加', 'Add rehearsal'], newLive: ['ライブを追加', 'Add live'], venue: ['会場', 'Venue'], venueUrl: ['会場の公式URL', 'Venue website'], slotLength: ['持ち時間（分）', 'Slot length (minutes)'],
  countChangeover: ['転換・SEを持ち時間に含む', 'Count changeovers and SE in the slot'], setlist: ['セットリスト', 'Setlist'], total: ['合計', 'Total'], remaining: ['残り', 'Remaining'], over: ['超過', 'Over'],
  SONG: ['曲', 'Song'], MC: ['MC', 'MC'], SE: ['SE', 'SE'], CHANGEOVER: ['転換', 'Changeover'], BREAK: ['休憩', 'Break'], up: ['上へ', 'Move up'], down: ['下へ', 'Move down'],
  script: ['原稿・話題', 'Script or topic'], speaker: ['担当', 'Speaker'], duration: ['秒', 'Seconds'], perform: ['演奏モード', 'Stage view'],
  runSheet: ['当日の進行', 'Run sheet'], review: ['振り返り', 'Review'], notes: ['備考', 'Notes'], checklist: ['課題・準備', 'Tasks'], task: ['内容', 'Task'], assignee: ['担当', 'Assignee'], due: ['期限', 'Due'], relatedSong: ['曲', 'Song'], none: ['指定なし', 'None'],
  readiness: ['自分の仕上がり（1〜5）', 'My readiness (1–5)'], attendees: ['参加するサポート', 'Support players attending'],
  studio: ['スタジオ', 'Studio'], room: ['部屋', 'Room'], reservation: ['予約の状態', 'Booking status'], reservationRef: ['予約番号（非公開）', 'Booking reference (private)'], cost: ['金額（円）', 'Cost (JPY)'],
  NONE: ['未予約', 'Not booked'], REQUESTED: ['問い合わせ中', 'Requested'], BOOKED: ['予約済み（手動記録）', 'Booked (recorded by you)'],
  deleteEvent: ['この予定を削除', 'Delete this event'], completedWarn: ['終了したライブです。変更しますか？', 'This event is completed. Change it anyway?'],
  print: ['印刷', 'Print'],
  search: ['絞り込み', 'Filter'], station: ['最寄り駅', 'Nearest station'], price: ['1時間の料金目安（円）', 'Price per hour (JPY)'], capacity: ['人数', 'Capacity'], equipment: ['設備', 'Equipment'], solo: ['個人練習可', 'Solo practice'],
  officialSite: ['公式サイト', 'Official site'], booking: ['公式の予約ページ', 'Official booking page'], demoData: ['架空のデモ店舗', 'Fictional demo studio'], userData: ['利用者の登録（未確認）', 'Added by a user (unverified)'], verified: ['確認日', 'Checked on'],
  noAvailability: ['空き状況は表示していません。予約は各店舗の公式ページで行ってください。', 'Availability is not shown. Book on each studio’s official page.'], addStudio: ['スタジオを登録', 'Add a studio'], sourceUrl: ['出典URL', 'Source URL'],
  micStart: ['マイクを開始', 'Start microphone'], stop: ['停止', 'Stop'], micNote: ['音声は端末内で解析し、送信も録音もしません。', 'Audio is analysed on this device and never sent or recorded.'], micDenied: ['マイクを使えません。ブラウザの許可設定を確認してください。', 'The microphone is unavailable. Check the browser permission.'], listening: ['単音を鳴らしてください', 'Play a single note'], a4: ['基準A（Hz）', 'A4 reference (Hz)'],
  beats: ['拍数', 'Beats per bar'], startBeat: ['開始', 'Start'],
  slug: ['公開URL（英小文字・数字・ハイフン3〜40字）', 'Public address (3–40 lowercase letters, digits, hyphens)'], introJa: ['紹介文（日本語）', 'Introduction (Japanese)'], introEn: ['紹介文（英語）', 'Introduction (English)'], youtube: ['YouTubeのURL', 'YouTube URL'], sns: ['SNSなどのURL', 'Social link'], showArea: ['活動エリアを公開する', 'Show the area'], showLives: ['今後のライブを公開する', 'Show upcoming lives'],
  preview: ['公開内容を確認', 'Preview what becomes public'], publish: ['公開する', 'Publish'], unpublish: ['公開を停止', 'Unpublish'], published: ['公開中', 'Published'], unpublished: ['非公開', 'Not published'], previewNote: ['次の項目だけが公開されます。歌詞・予定の詳細・予約番号は含まれません。', 'Only these fields become public. Lyrics, plan details and booking references are never included.'],
  upcoming: ['今後のライブ', 'Upcoming lives'], follow: ['リンク', 'Link'], watch: ['動画を見る', 'Watch'],
  aiMc: ['MC案を相談', 'Draft an MC'], aiStory: ['紹介文案を相談', 'Draft a band profile'], tone: ['雰囲気', 'Tone'], facts: ['使ってよい事実（この内容だけをAIに送ります）', 'Facts to use (only this is sent to the AI)'], generate: ['下書きを作る', 'Generate draft'],
  aiCost: ['Amazon Bedrockを呼び出します。1日の回数に上限があります。内容は必ず確認してください。', 'This calls Amazon Bedrock, with a daily limit. Always check the result.'], draft: ['下書き（自動では公開されません）', 'Draft (never published automatically)'],
  saveOffline: ['オフライン用に端末へ保存', 'Save on this device for offline'], savedOffline: ['保存しました（7日間）', 'Saved for 7 days'], offlineTitle: ['オフライン', 'Offline'], offlineNone: ['この端末に保存されたセットはありません。', 'No set is saved on this device.'], sharedDevice: ['共有の端末では保存しないでください。ログアウトで消去されます。', 'Do not save on a shared device. Signing out erases it.'],
  prev: ['前へ', 'Previous'], next: ['次へ', 'Next'], contents: ['曲目', 'Contents'], bigger: ['大きく', 'Larger'], smaller: ['小さく', 'Smaller'], theme: ['明暗', 'Light/Dark'], keepAwake: ['画面を消さない', 'Keep screen on'], unsupported: ['この端末は対応していません', 'Not supported on this device'],
  language: ['言語', 'Language'], timezone: ['タイムゾーン', 'Time zone'], bio: ['自己紹介', 'About me'], instruments: ['楽器・役割', 'Instruments and roles'], availability: ['活動できる時間', 'When you can play'],
  deleteData: ['アプリのデータを削除する', 'Delete my app data'], deleteDataNote: ['プロフィール・個人の曲・予定を削除します。オーナーのバンドは先に移譲か解散が必要です。ログイン用のメール登録は残ります。', 'Deletes your profile, personal songs and plans. Transfer or dissolve bands you own first. Your sign-in email stays registered.'],
  demoNote: ['これはブラウザ内だけの例です。データは保存されず、AIも呼び出しません。', 'This is a local example. Nothing is saved and no AI is called.'], sampleAi: ['固定の例文（AIの実行結果ではありません）', 'Fixed sample text (not an AI result)'],
  errGeneric: ['うまくいきませんでした。時間をおいて再度お試しください。', 'Something went wrong. Please try again.'], errAuth: ['メールアドレスかパスワードが違います。', 'Wrong email or password.'], errExists: ['このメールアドレスは登録済みです。', 'That email is already registered.'], errForbidden: ['この操作の権限がありません。', 'You do not have permission for that.'], errInvite: ['この招待は使えません（期限切れ、取り消し、人数の上限のいずれかです）。', 'This invitation is expired, revoked or used up.'], errConflict: ['別の人が先に更新しました。読み直してください。', 'Someone else changed this first. Reload and try again.'], errLimit: ['上限に達しました。', 'You have reached the limit.'], errOwner: ['先にオーナーを移譲するか、バンドを解散してください。', 'Transfer ownership or dissolve the band first.'], errInput: ['入力内容を確認してください。', 'Check what you entered.'], errAiOff: ['AIは現在停止中です。手で入力してください。', 'AI is switched off. Write it by hand.'], errAiQuota: ['AIの利用上限に達しました。', 'The AI limit has been reached.'],
} as const satisfies Record<string, readonly [string, string]>

// A key defined in both files would silently replace one text with the other: fail the type check instead.
type Clash = keyof typeof v2 & keyof typeof base
export const noClash: Clash extends never ? true : Clash = true

export const dictionary = { ...v2, ...base }

export type Key = keyof typeof dictionary
export type Locale = 'ja' | 'en'

export function translate(locale: Locale, key: Key): string {
  return dictionary[key][locale === 'ja' ? 0 : 1]
}

const CODES: [string, Key][] = [
  ['CLOSED', 'errClosed'],
  ['INVALID_EMAIL_OR_PASSWORD', 'errAuth'], ['USER_ALREADY_EXISTS', 'errExists'], ['PASSWORD_TOO', 'errInput'],
  ['INVITE_INVALID', 'errInvite'], ['VERSION_CONFLICT', 'errConflict'], ['ORDER_CONFLICT', 'errConflict'], ['ALREADY_CONFIRMED', 'errConflict'],
  ['_LIMIT', 'errLimit'], ['LAST_OWNER', 'errOwner'], ['FORBIDDEN', 'errForbidden'], ['42501', 'errForbidden'],
  ['STORAGE_OFF', 'errStorage'], ['FILE_LIMIT', 'errFile'], ['STORAGE_LIMIT', 'errFile'], ['INVALID_TYPE', 'errFile'], ['GUEST_LIMIT', 'errLimit'], ['LINK_INVALID', 'linkDead'],
  ['AI_DISABLED', 'errAiOff'], ['AI_QUOTA', 'errAiQuota'], ['WRITE_CONFLICT', 'errInput'], ['23514', 'errInput'], ['23505', 'errInput'],
]

export function errorKey(error: unknown): Key {
  const e = (error ?? {}) as { code?: string; message?: string }
  const text = `${e.code ?? ''} ${e.message ?? ''}`
  return CODES.find(([code]) => text.includes(code))?.[1] ?? 'errGeneric'
}
