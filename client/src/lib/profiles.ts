import type { SupabaseClient } from '@supabase/supabase-js'

/* ---------- Types ---------- */
export interface ProfileFields {
  username: string
  headline: string
  location: string
  bio: string
  mode: string
  availability: string[]
  teach: string[]
  learn: string[]
  website: string
}

export interface PublicProfile extends ProfileFields {
  userId: string
  fullName: string
  imageUrl: string
}

interface ProfileRow {
  user_id: string
  full_name: string
  image_url: string
  username: string | null
  headline: string
  location: string
  bio: string
  mode: string
  availability: string[]
  teach: string[]
  learn: string[]
  website: string
}

const toFields = (r: ProfileRow): ProfileFields => ({
  username: r.username ?? '',
  headline: r.headline ?? '',
  location: r.location ?? '',
  bio: r.bio ?? '',
  mode: r.mode ?? '',
  availability: r.availability ?? [],
  teach: r.teach ?? [],
  learn: r.learn ?? [],
  website: r.website ?? '',
})

/* ---------- Profiles ---------- */

/** Load one profile (returns null if the user has not saved one yet). */
export async function loadProfile(
  supabase: SupabaseClient,
  userId: string,
): Promise<ProfileFields | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle()

  if (error) throw new Error(error.message)
  return data ? toFields(data as ProfileRow) : null
}

/** Create or update the logged-in user's own profile. */
export async function saveProfile(
  supabase: SupabaseClient,
  user: { id: string; fullName: string | null; imageUrl: string },
  p: ProfileFields,
): Promise<void> {
  const username = p.username.trim().toLowerCase()

  const { error } = await supabase.from('profiles').upsert({
    user_id: user.id,
    full_name: user.fullName ?? '',
    image_url: user.imageUrl,
    username: username === '' ? null : username,
    headline: p.headline,
    location: p.location,
    bio: p.bio,
    mode: p.mode,
    availability: p.availability,
    teach: p.teach,
    learn: p.learn,
    website: p.website,
    updated_at: new Date().toISOString(),
  })

  if (error) {
    if (error.code === '23505') {
      throw new Error('That username is already taken. Try another one.')
    }
    if (error.code === '23514') {
      throw new Error('Username must be 3-20 characters: lowercase letters, numbers, or underscore.')
    }
    throw new Error(error.message)
  }
}

/** Everyone except you who has added at least one skill. */
export async function loadPeople(
  supabase: SupabaseClient,
  myId: string,
): Promise<PublicProfile[]> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .neq('user_id', myId)
    .order('updated_at', { ascending: false })
    .limit(100)

  if (error) throw new Error(error.message)

  return (data as ProfileRow[])
    .map((r) => ({
      userId: r.user_id,
      fullName: r.full_name,
      imageUrl: r.image_url,
      ...toFields(r),
    }))
    .filter((p) => p.teach.length > 0 || p.learn.length > 0)
}

/* ---------- Requests (sending) ---------- */

/** People you already have an open (pending or accepted) request with. */
export async function loadOpenRequestReceiverIds(
  supabase: SupabaseClient,
  myId: string,
): Promise<string[]> {
  const { data, error } = await supabase
    .from('requests')
    .select('receiver_id')
    .eq('sender_id', myId)
    .in('status', ['pending', 'accepted'])

  if (error) throw new Error(error.message)
  return (data ?? []).map((r) => r.receiver_id as string)
}

export interface NewRequest {
  receiverId: string
  skillWanted: string
  skillOffered: string
  message: string
}

/** Send a swap request (sender_id is filled in by the database). */
export async function sendRequest(
  supabase: SupabaseClient,
  input: NewRequest,
): Promise<void> {
  const { error } = await supabase.from('requests').insert({
    receiver_id: input.receiverId,
    skill_wanted: input.skillWanted,
    skill_offered: input.skillOffered,
    message: input.message,
  })

  if (error) {
    if (error.code === '23505') {
      throw new Error('You already have a pending request to this person.')
    }
    throw new Error(error.message)
  }
}

/** One member's public profile (null if they have not saved one). */
export async function loadPublicProfile(
  supabase: SupabaseClient,
  userId: string,
): Promise<PublicProfile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle()

  if (error) throw new Error(error.message)
  if (!data) return null

  const r = data as ProfileRow
  return {
    userId: r.user_id,
    fullName: r.full_name,
    imageUrl: r.image_url,
    ...toFields(r),
  }
}