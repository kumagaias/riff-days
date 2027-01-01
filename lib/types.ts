export type Role = 'owner' | 'admin' | 'member' | 'support'
export type Profile = { id: string; display_name: string; locale: 'ja' | 'en'; timezone: string; bio: string; country?: string; instruments: string; genres: string; availability: string }
export type Band = { id: string; name: string; name_origin: string; formed_on: string | null; genres: string; area: string; concept: string }
export type Member = { band_id: string; user_id: string; role: Role; instruments: string; public_ok: boolean; expires_at: string | null; profiles?: { display_name: string } | null }
export type Invite = { id: string; granted_role: Role; expires_at: string; revoked_at: string | null; max_uses: number; used_count: number }
export type Song = { id: string; owner_user_id: string | null; owner_band_id: string | null; title: string; status: string; credits: string; story: string; song_key: string; bpm: number | null; time_signature: string; genre: string; estimated_seconds: number }
export type SongVersion = { id: string; song_id: string; version_no: number; lyrics: string; notes: string; summary: string; created_at: string }
export type SongLink = { id: string; label: string; url: string }
export type Studio = { id: string; owner_id: string | null; name: string; area: string; station: string; website_url: string | null; booking_url: string | null; source_url: string | null; verified_on: string | null; data_kind: 'user' | 'verified' | 'demo'; price_per_hour: number | null; capacity: number | null; equipment: string; solo_practice: boolean }
export type BandEvent = {
  id: string; band_id: string; type: 'REHEARSAL' | 'LIVE' | 'OTHER'; title: string; starts_at: string; ends_at: string
  status: 'DRAFT' | 'CONFIRMED' | 'COMPLETED' | 'CANCELLED'; venue_name: string; venue_url: string | null; studio_id: string | null
  room: string; reservation_status: string; reservation_ref: string; total_cost: number | null; slot_seconds: number
  count_changeover: boolean; run_sheet: string; review: string; notes: string
}
export type SetlistItem = { id: string; event_id: string; position: number; kind: string; song_id: string | null; song_version_id: string | null; duration_seconds: number; label: string; script: string; speaker_id: string | null }
export type Task = { id: string; band_id: string; event_id: string | null; song_id: string | null; title: string; assignee_id: string | null; due_on: string | null; done: boolean }
export type Poll = { id: string; band_id: string; title: string; status: 'OPEN' | 'CONFIRMED' | 'CANCELLED'; event_type: string; event_id: string | null }
export type Slot = { id: string; poll_id: string; starts_at: string; ends_at: string; place: string }
export type PersonalEvent = { id: string; label: string; starts_at: string; ends_at: string }
