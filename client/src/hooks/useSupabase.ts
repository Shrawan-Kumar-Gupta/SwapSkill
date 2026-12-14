import { useMemo } from 'react'
import { useSession } from '@clerk/react'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string
const key = import.meta.env.VITE_SUPABASE_KEY as string

/**
 * Returns a Supabase client that sends the logged-in user's Clerk token,
 * or null until Clerk has finished loading the session.
 */
export function useSupabase(): SupabaseClient | null {
  const { session } = useSession()
  const sessionId = session?.id

  return useMemo(() => {
    if (!session) return null
    return createClient(url, key, {
      accessToken: async () => (await session.getToken()) ?? null,
    })
    // Rebuild only when the session itself changes, not on every render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId])
}