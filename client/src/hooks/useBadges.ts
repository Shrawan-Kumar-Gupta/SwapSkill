import { useCallback, useEffect, useState } from 'react'
import { useUser } from '@clerk/react'
import { useSupabase } from './useSupabase'
import { countPendingRequests, countUnreadMessages } from '../lib/counts'

/**
 * Counts shown on the navbar. Updated instantly through Realtime, and also
 * every 20 seconds and when you come back to the tab, as a safety net.
 */
export function useBadges() {
  const { user } = useUser()
  const supabase = useSupabase()
  const userId = user?.id

  const [pendingRequests, setPendingRequests] = useState(0)
  const [unreadMessages, setUnreadMessages] = useState(0)

  const refreshBadges = useCallback(async () => {
    if (!supabase || !userId) return
    try {
      const [p, u] = await Promise.all([
        countPendingRequests(supabase, userId),
        countUnreadMessages(supabase, userId),
      ])
      setPendingRequests(p)
      setUnreadMessages(u)
    } catch (err) {
      console.error(err)
    }
  }, [supabase, userId])

  useEffect(() => {
    if (!supabase || !userId) return

    refreshBadges()
    const timer = setInterval(refreshBadges, 20000)
    const onFocus = () => refreshBadges()
    window.addEventListener('focus', onFocus)

    const channel = supabase
      .channel(`badges-${userId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'messages', filter: `recipient_id=eq.${userId}` },
        () => refreshBadges(),
      )
      .on('postgres_changes', { event: '*', schema: 'public', table: 'requests' }, () => refreshBadges())
      .subscribe()

    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', onFocus)
      supabase.removeChannel(channel)
    }
  }, [supabase, userId, refreshBadges])

  return { pendingRequests, unreadMessages, refreshBadges }
}

export type LayoutContext = ReturnType<typeof useBadges>