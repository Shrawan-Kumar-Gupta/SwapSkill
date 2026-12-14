import type { SupabaseClient } from '@supabase/supabase-js'

/** Messages sent to you that you have not opened yet. */
export async function countUnreadMessages(supabase: SupabaseClient, myId: string): Promise<number> {
  const { count, error } = await supabase
    .from('messages')
    .select('id', { count: 'exact', head: true })
    .eq('recipient_id', myId)
    .is('read_at', null)

  if (error) throw new Error(error.message)
  return count ?? 0
}

/** Swap requests sent to you that are still waiting for your answer. */
export async function countPendingRequests(supabase: SupabaseClient, myId: string): Promise<number> {
  const { count, error } = await supabase
    .from('requests')
    .select('id', { count: 'exact', head: true })
    .eq('receiver_id', myId)
    .eq('status', 'pending')

  if (error) throw new Error(error.message)
  return count ?? 0
}