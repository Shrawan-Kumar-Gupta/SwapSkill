import { createContext, useContext } from 'react'

export type CallStatus = 'idle' | 'calling' | 'incoming' | 'connecting' | 'connected' | 'ended'

export interface CallPeer {
  userId: string
  name: string
  imageUrl: string
  username?: string
}

export interface CallContextValue {
  status: CallStatus
  peer: CallPeer | null
  muted: boolean
  seconds: number
  endedReason: string
  startCall: (peer: CallPeer) => Promise<void>
  acceptCall: () => Promise<void>
  declineCall: () => void
  hangUp: () => void
  toggleMute: () => void
}

export const CallContext = createContext<CallContextValue | null>(null)

export function useCall(): CallContextValue {
  const ctx = useContext(CallContext)
  if (!ctx) throw new Error('useCall must be used inside <CallProvider>')
  return ctx
}