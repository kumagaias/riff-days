const soon = '2027-02-13T10:00:00.000Z'
const later = '2027-02-13T12:00:00.000Z'
export const band = { id: 'b1', name: 'Night Shift Echo', name_origin: '', formed_on: null, genres: 'rock', area: 'Tokyo', concept: '' }
export const song = { id: 's1', owner_user_id: 'u1', owner_band_id: null, title: 'Last Train Chorus', status: 'IDEA', credits: '', story: '', song_key: 'G', bpm: 120, time_signature: '4/4', genre: '', estimated_seconds: 240 }
export const event = {
  id: 'e1', band_id: 'b1', type: 'LIVE', title: 'Spring Gig', starts_at: soon, ends_at: later, status: 'CONFIRMED', venue_name: 'Hall', venue_url: 'https://example.com/',
  studio_id: 'st1', room: '', reservation_status: 'NONE', reservation_ref: '', total_cost: null, slot_seconds: 1800, count_changeover: true, run_sheet: '', review: '', notes: '', bands: { name: band.name },
}
export const member = { band_id: 'b1', user_id: 'u1', role: 'owner', instruments: 'Gt', public_ok: true, expires_at: null, profiles: { display_name: 'Aki' }, bands: band }
export const tables = () => ({
  profiles: [{ id: 'u1', display_name: 'Aki', locale: 'en', timezone: 'Asia/Tokyo', bio: '', instruments: '', genres: '', availability: '' }],
  bands: [band],
  band_members: [member, { ...member, user_id: 'u2', role: 'member', profiles: { display_name: 'Ben' } }, { ...member, user_id: 'u3', role: 'support', profiles: { display_name: 'Cy' } }],
  band_invites: [{ id: 'i1', granted_role: 'member', expires_at: soon, revoked_at: null, max_uses: 10, used_count: 0 }],
  ownership_offers: [{ to_user_id: 'u1' }],
  songs: [song],
  song_shares: [{ band_id: 'b1', song_id: 's1', songs: song }],
  song_versions: [
    { id: 'v2', song_id: 's1', version_no: 2, lyrics: '[G]hello', notes: 'note', summary: 'two', created_at: soon },
    { id: 'v1', song_id: 's1', version_no: 1, lyrics: 'first', notes: '', summary: 'one', created_at: soon },
  ],
  song_links: [{ id: 'l1', label: 'demo', url: 'https://youtu.be/dQw4w9WgXcQ' }],
  song_readiness: [{ band_id: 'b1', song_id: 's1', level: 2 }],
  events: [{ ...event, setlist_items: [{ song_id: 's1' }] }],
  event_attendees: [],
  personal_events: [{ id: 'p1', label: 'Dinner', starts_at: soon, ends_at: later }],
  setlist_items: [
    { id: 'x1', event_id: 'e1', position: 1, kind: 'SONG', song_id: 's1', duration_seconds: 240, label: '', script: '', speaker_id: null, songs: { title: song.title }, song_versions: { lyrics: '[G]hello', notes: '' }, events: event },
    { id: 'x2', event_id: 'e1', position: 2, kind: 'MC', song_id: null, duration_seconds: 2000, label: '', script: 'hi', speaker_id: 'u1', songs: null, song_versions: null, events: event },
  ],
  tasks: [{ id: 't1', song_id: 's1', title: 'Count in', assignee_id: 'u1', due_on: '2027-02-01', done: false }],
  studios: [{ id: 'st1', owner_id: 'u1', name: 'Kite', area: 'Shimokita', station: '', website_url: 'https://example.com/', booking_url: 'https://example.com/book', source_url: null, verified_on: '2026-12-01', data_kind: 'demo', price_per_hour: 2000, capacity: 5, equipment: 'amp', solo_practice: true }],
  polls: [{ id: 'pl1', band_id: 'b1', title: 'Practice', status: 'OPEN', event_type: 'REHEARSAL', event_id: null, poll_slots: [{ id: 'sl1', poll_id: 'pl1', starts_at: soon, ends_at: later, place: 'A', poll_votes: [] }] }],
  activity_history: [{ id: 1, occurred_at: soon, band_label: 'Old band', own_role: 'Ba' }],
  band_sites: [{ slug: 'night-shift', intro_ja: 'こんばんは', intro_en: 'hello', youtube_url: null, sns_url: null, show_area: true, show_lives: true }],
  public_sites: [{ slug: 'night-shift' }],
})
