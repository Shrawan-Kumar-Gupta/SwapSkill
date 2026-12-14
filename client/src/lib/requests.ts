import type { SupabaseClient } from '@supabase/supabase-js'

export type RequestStatus = 'pending' | 'accepted' | 'declined' | 'cancelled' | 'completed'

export interface OtherPerson {
  userId: string
  fullName: string
  imageUrl: string
  username: string
  headline: string
}

export interface SwapRequest {
  id: number
  direction: 'received' | 'sent'
  status: RequestStatus
  skillWanted: string
  skillOffered: string
  message: string
  createdAt: string
  other: OtherPerson
}

export interface Friend extends OtherPerson {
  theyTeach: string
  youTeach: string
  since: string
}

interface RequestRow {
  id: number
  sender_id: string
  receiver_id: string
  skill_wanted: string
  skill_offered: string
  message: string
  status: RequestStatus
  created_at: string
}

/** Who teaches what, from the point of view of the logged-in user. */
export function swapSkills(r: SwapRequest) {
  return r.direction === 'sent'
    ? { theyTeach: r.skillWanted, youTeach: r.skillOffered }
    : { theyTeach: r.skillOffered, youTeach: r.skillWanted }
}

/** All requests you sent or received, newest first, with the other person's details. */
export async function loadRequests(
  supabase: SupabaseClient,
  myId: string,
): Promise<SwapRequest[]> {
  const { data, error } = await supabase
    .from('requests')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) throw error

  const rows = (data ?? []) as RequestRow[]
  const otherIds = [
    ...new Set(rows.map((r) => (r.sender_id === myId ? r.receiver_id : r.sender_id))),
  ]

  const people = new Map<string, OtherPerson>()
  if (otherIds.length > 0) {
    const { data: profiles, error: profileError } = await supabase
      .from('profiles')
      .select('user_id, full_name, image_url, username, headline')
      .in('user_id', otherIds)

    if (profileError) throw new Error(profileError.message)

    for (const p of profiles ?? []) {
      people.set(p.user_id, {
        userId: p.user_id,
        fullName: p.full_name ?? '',
        imageUrl: p.image_url ?? '',
        username: p.username ?? '',
        headline: p.headline ?? '',
      })
    }
  }

  return rows.map((r) => {
    const otherId = r.sender_id === myId ? r.receiver_id : r.sender_id
    return {
      id: r.id,
      direction: r.sender_id === myId ? 'sent' : 'received',
      status: r.status,
      skillWanted: r.skill_wanted,
      skillOffered: r.skill_offered,
      message: r.message,
      createdAt: r.created_at,
      other: people.get(otherId) ?? {
        userId: otherId,
        fullName: '',
        imageUrl: '',
        username: '',
        headline: '',
      },
    }
  })
}

/** Change a request's status. The database checks that you are allowed to. */
export async function updateRequestStatus(
  supabase: SupabaseClient,
  id: number,
  status: RequestStatus,
): Promise<void> {
  const { data, error } = await supabase
    .from('requests')
    .update({ status })
    .eq('id', id)
    .select('id')

  if (error) throw new Error(error.message)
  if (!data || data.length === 0) throw new Error('Could not update this request.')
}

/** Friends = people whose swap request was accepted (or completed). */
export async function loadFriends(
  supabase: SupabaseClient,
  myId: string,
): Promise<Friend[]> {
  const all = await loadRequests(supabase, myId)
  const seen = new Set<string>()
  const friends: Friend[] = []

  for (const r of all) {
    if (r.status !== 'accepted' && r.status !== 'completed') continue
    if (seen.has(r.other.userId)) continue
    seen.add(r.other.userId)
    friends.push({ ...r.other, ...swapSkills(r), since: r.createdAt })
  }

  return friends
}