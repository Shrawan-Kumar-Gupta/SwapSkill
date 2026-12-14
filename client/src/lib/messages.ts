import type { SupabaseClient } from '@supabase/supabase-js'

export interface MessageRow {
  id: number
  sender_id: string
  recipient_id: string
  body: string
  created_at: string
  read_at: string | null
}

export interface Message {
  id: number
  senderId: string
  recipientId: string
  body: string
  createdAt: string
  readAt: string | null
}

export const toMessage = (r: MessageRow): Message => ({
  id: r.id,
  senderId: r.sender_id,
  recipientId: r.recipient_id,
  body: r.body,
  createdAt: r.created_at,
  readAt: r.read_at,
})

/** Your most recent messages across all chats, newest first (the database only returns yours). */
export async function loadRecentMessages(supabase: SupabaseClient, limit = 500): Promise<Message[]> {
  const { data, error } = await supabase
    .from('messages')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit)

  if (error) throw new Error(error.message)
  return (data as MessageRow[]).map(toMessage)
}

/** One conversation, oldest first. */
export async function loadConversation(
  supabase: SupabaseClient,
  myId: string,
  otherId: string,
  limit = 200,
): Promise<Message[]> {
  const { data, error } = await supabase
    .from('messages')
    .select('*')
    .or(
      `and(sender_id.eq.${myId},recipient_id.eq.${otherId}),and(sender_id.eq.${otherId},recipient_id.eq.${myId})`,
    )
    .order('created_at', { ascending: false })
    .limit(limit)

  if (error) throw new Error(error.message)
  return (data as MessageRow[]).map(toMessage).reverse()
}

/** Send a message. The database only allows it if you are friends. */
export async function sendMessage(
  supabase: SupabaseClient,
  recipientId: string,
  body: string,
): Promise<Message> {
  const { data, error } = await supabase
    .from('messages')
    .insert({ recipient_id: recipientId, body })
    .select()
    .single()

  if (error) {
    if (error.code === '42501') {
      throw new Error('You can only message people whose swap request was accepted.')
    }
    throw new Error(error.message)
  }
  return toMessage(data as MessageRow)
}

/** Mark everything this person sent you as read. */
export async function markConversationRead(
  supabase: SupabaseClient,
  myId: string,
  otherId: string,
): Promise<void> {
  const { error } = await supabase
    .from('messages')
    .update({ read_at: new Date().toISOString() })
    .eq('recipient_id', myId)
    .eq('sender_id', otherId)
    .is('read_at', null)

  if (error) throw new Error(error.message)
}