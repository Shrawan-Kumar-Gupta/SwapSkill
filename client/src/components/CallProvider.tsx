import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useUser } from '@clerk/react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { useSupabase } from '../hooks/useSupabase'
import { loadPublicProfile } from '../lib/profiles'
import { CallContext } from '../context/callContext'
import type { CallPeer, CallStatus } from '../context/callContext'

type SignalKind = 'offer' | 'answer' | 'ice' | 'hangup' | 'decline' | 'busy'

interface SignalRow {
  id: number
  call_id: string
  sender_id: string
  recipient_id: string
  kind: SignalKind
  payload: unknown
  created_at: string
}

interface AudioLevels {
  in: number
  out: number
  hearing: boolean
  sending: boolean
}

/* Free public STUN servers help two browsers find each other.
   Add a TURN server in .env for networks that block direct connections. */
const iceServers: RTCIceServer[] = [
  { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
]
const turnUrl = import.meta.env.VITE_TURN_URL as string | undefined
if (turnUrl) {
  iceServers.push({
    urls: turnUrl.split(',').map((u) => u.trim()),
    username: import.meta.env.VITE_TURN_USERNAME as string | undefined,
    credential: import.meta.env.VITE_TURN_CREDENTIAL as string | undefined,
  })
}

const RING_SECONDS = 45

function formatTime(total: number) {
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${m}:${s.toString().padStart(2, '0')}`
}

async function getMicrophone(): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error('Voice calls need a secure (https) page and a browser with microphone support.')
  }
  try {
    return await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true },
    })
  } catch {
    throw new Error('Microphone access was blocked. Allow the microphone in your browser and try again.')
  }
}

async function loadPeer(client: SupabaseClient | null, userId: string): Promise<CallPeer> {
  try {
    const p = client ? await loadPublicProfile(client, userId) : null
    return {
      userId,
      name: p?.fullName || 'SkillSwap member',
      imageUrl: p?.imageUrl ?? '',
      username: p?.username || undefined,
    }
  } catch {
    return { userId, name: 'SkillSwap member', imageUrl: '' }
  }
}

function friendlyError(err: unknown) {
  const message = err instanceof Error ? err.message : 'Could not start the call.'
  if (message.toLowerCase().includes('row-level security')) {
    return 'You can only call people whose swap request was accepted.'
  }
  return message
}

function CallAvatar({ peer }: { peer: CallPeer | null }) {
  if (peer?.imageUrl) {
    return <img src={peer.imageUrl} alt={peer.name} className="h-16 w-16 shrink-0 rounded-full object-cover" />
  }
  return (
    <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-violet-100 text-2xl font-bold text-indigo-700">
      {(peer?.name ?? '?').charAt(0).toUpperCase()}
    </div>
  )
}

function Meter({ label, level }: { label: string; level: number }) {
  const width = Math.min(100, Math.round(Math.sqrt(level) * 140))
  return (
    <div className="flex items-center gap-2 text-xs text-slate-500">
      <span className="w-14 shrink-0 truncate">{label}</span>
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
        <div
          className="h-full rounded-full bg-emerald-500 transition-all duration-150"
          style={{ width: `${width}%` }}
        />
      </div>
    </div>
  )
}

function CallProvider({ children }: { children: ReactNode }) {
  const { user } = useUser()
  const supabase = useSupabase()
  const myId = user?.id

  /* ---------- What the screen shows ---------- */
  const [status, setStatusState] = useState<CallStatus>('idle')
  const [peer, setPeer] = useState<CallPeer | null>(null)
  const [muted, setMuted] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const [endedReason, setEndedReason] = useState('')
  const [audioBlocked, setAudioBlocked] = useState(false)
  const [ringBlocked, setRingBlocked] = useState(false)
  const [levels, setLevels] = useState<AudioLevels | null>(null)

  /* ---------- Internal call state (does not trigger re-renders) ---------- */
  const statusRef = useRef<CallStatus>('idle')
  const supabaseRef = useRef<SupabaseClient | null>(supabase)
  const peerRef = useRef<CallPeer | null>(null)
  const pcRef = useRef<RTCPeerConnection | null>(null)
  const localStreamRef = useRef<MediaStream | null>(null)
  const remoteAudioRef = useRef<HTMLAudioElement>(null)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const callIdRef = useRef<string | null>(null)
  const offerRef = useRef<RTCSessionDescriptionInit | null>(null)
  const remoteSetRef = useRef(false)
  const pendingIceRef = useRef<RTCIceCandidateInit[]>([])
  const outgoingIceRef = useRef<RTCIceCandidateInit[]>([])
  const readyToSendIceRef = useRef(false)
  const mutedRef = useRef(false)
  const processedRef = useRef(new Set<number>())
  const lastIdRef = useRef(0)
  const queueRef = useRef<Promise<void>>(Promise.resolve())
  const timers = useRef<{ ring?: number; tick?: number; grace?: number; ended?: number }>({})

  useEffect(() => {
    supabaseRef.current = supabase
  }, [supabase])

  const setStatus = useCallback((s: CallStatus) => {
    statusRef.current = s
    setStatusState(s)
  }, [])

  /* ---------- Browsers only allow sound after you click the page once ---------- */
  useEffect(() => {
    const unlock = () => {
      try {
        if (!audioCtxRef.current) audioCtxRef.current = new AudioContext()
        void audioCtxRef.current.resume().then(() => setRingBlocked(false))
      } catch {
        // No audio support
      }
    }
    window.addEventListener('pointerdown', unlock)
    window.addEventListener('keydown', unlock)
    return () => {
      window.removeEventListener('pointerdown', unlock)
      window.removeEventListener('keydown', unlock)
    }
  }, [])

  /* ---------- Sending setup messages ---------- */
  const sendSignal = useCallback(
    async (recipientId: string, callId: string, kind: SignalKind, payload: unknown = null) => {
      const client = supabaseRef.current
      if (!client) throw new Error('Not connected yet. Try again in a moment.')
      const { error } = await client
        .from('call_signals')
        .insert({ call_id: callId, recipient_id: recipientId, kind, payload })
      if (error) throw new Error(error.message)
    },
    [],
  )

  /* ---------- Cleaning up after any call ---------- */
  const cleanup = useCallback(
    (reason = '') => {
      const t = timers.current
      window.clearTimeout(t.ring)
      window.clearInterval(t.tick)
      window.clearTimeout(t.grace)
      window.clearTimeout(t.ended)
      t.ring = t.tick = t.grace = t.ended = undefined

      const pc = pcRef.current
      if (pc) {
        pc.onicecandidate = null
        pc.ontrack = null
        pc.onconnectionstatechange = null
        pc.close()
      }
      pcRef.current = null

      localStreamRef.current?.getTracks().forEach((track) => track.stop())
      localStreamRef.current = null
      if (remoteAudioRef.current) remoteAudioRef.current.srcObject = null

      callIdRef.current = null
      offerRef.current = null
      remoteSetRef.current = false
      pendingIceRef.current = []
      outgoingIceRef.current = []
      readyToSendIceRef.current = false
      mutedRef.current = false
      setMuted(false)
      setSeconds(0)
      setAudioBlocked(false)
      setLevels(null)

      if (reason) {
        setEndedReason(reason)
        setStatus('ended')
        t.ended = window.setTimeout(() => {
          setStatus('idle')
          setPeer(null)
          peerRef.current = null
          setEndedReason('')
        }, 3500)
      } else {
        setStatus('idle')
        setPeer(null)
        peerRef.current = null
        setEndedReason('')
      }
    },
    [setStatus],
  )

  /* ---------- The audio connection ---------- */
  const createPeerConnection = useCallback(
    (callId: string, peerId: string) => {
      const pc = new RTCPeerConnection({ iceServers })

      pc.onicecandidate = (e) => {
        if (!e.candidate) return
        const init = e.candidate.toJSON()
        if (!readyToSendIceRef.current) {
          outgoingIceRef.current.push(init)
          return
        }
        sendSignal(peerId, callId, 'ice', init).catch((err) => console.error(err))
      }

      pc.ontrack = (e) => {
        const audio = remoteAudioRef.current
        if (!audio) return
        audio.srcObject = e.streams[0] ?? new MediaStream([e.track])
        audio.muted = false
        audio.volume = 1
        audio
          .play()
          .then(() => setAudioBlocked(false))
          .catch(() => setAudioBlocked(true))
      }

      pc.onconnectionstatechange = () => {
        const state = pc.connectionState
        if (state === 'connected') {
          window.clearTimeout(timers.current.grace)
          if (statusRef.current !== 'connected') {
            setStatus('connected')
            setSeconds(0)
            window.clearInterval(timers.current.tick)
            timers.current.tick = window.setInterval(() => setSeconds((s) => s + 1), 1000)
          }
          // Try again in case the first attempt to play was too early
          remoteAudioRef.current
            ?.play()
            .then(() => setAudioBlocked(false))
            .catch(() => setAudioBlocked(true))
        } else if (state === 'failed') {
          sendSignal(peerId, callId, 'hangup').catch(() => {})
          cleanup('The connection failed. Your network may be blocking voice calls.')
        } else if (state === 'disconnected') {
          window.clearTimeout(timers.current.grace)
          timers.current.grace = window.setTimeout(() => {
            if (pcRef.current && pcRef.current.connectionState !== 'connected') {
              cleanup('The connection was lost.')
            }
          }, 8000)
        }
      }

      pcRef.current = pc
      return pc
    },
    [cleanup, sendSignal, setStatus],
  )

  /* Network details found before the offer/answer was sent are held back, then sent in order. */
  const markReadyToSendIce = useCallback(
    (peerId: string, callId: string) => {
      readyToSendIceRef.current = true
      const queued = outgoingIceRef.current
      outgoingIceRef.current = []
      queued.forEach((init) => {
        sendSignal(peerId, callId, 'ice', init).catch((err) => console.error(err))
      })
    },
    [sendSignal],
  )

  const flushPendingIce = useCallback(async (pc: RTCPeerConnection) => {
    const queued = pendingIceRef.current
    pendingIceRef.current = []
    for (const init of queued) {
      try {
        await pc.addIceCandidate(init)
      } catch (err) {
        console.error(err)
      }
    }
  }, [])

  /* ---------- Actions you can take ---------- */
  const startCall = useCallback(
    async (target: CallPeer) => {
      if (statusRef.current !== 'idle' && statusRef.current !== 'ended') return
      window.clearTimeout(timers.current.ended)

      const callId = crypto.randomUUID()
      callIdRef.current = callId
      peerRef.current = target
      setPeer(target)
      setEndedReason('')
      setStatus('calling')

      try {
        const stream = await getMicrophone()
        if (callIdRef.current !== callId) {
          stream.getTracks().forEach((track) => track.stop())
          return
        }
        localStreamRef.current = stream

        const pc = createPeerConnection(callId, target.userId)
        stream.getTracks().forEach((track) => pc.addTrack(track, stream))

        const offer = await pc.createOffer()
        await pc.setLocalDescription(offer)
        await sendSignal(target.userId, callId, 'offer', { type: offer.type, sdp: offer.sdp })

        if (callIdRef.current !== callId) {
          // You cancelled while the call was being set up
          sendSignal(target.userId, callId, 'hangup').catch(() => {})
          return
        }

        markReadyToSendIce(target.userId, callId)

        timers.current.ring = window.setTimeout(() => {
          if (callIdRef.current === callId && statusRef.current === 'calling') {
            sendSignal(target.userId, callId, 'hangup').catch(() => {})
            cleanup(`${target.name} did not answer.`)
          }
        }, RING_SECONDS * 1000)
      } catch (err) {
        console.error(err)
        if (callIdRef.current === callId) cleanup(friendlyError(err))
      }
    },
    [cleanup, createPeerConnection, markReadyToSendIce, sendSignal, setStatus],
  )

  const acceptCall = useCallback(async () => {
    const callId = callIdRef.current
    const offer = offerRef.current
    const target = peerRef.current
    if (!callId || !offer || statusRef.current !== 'incoming') return

    window.clearTimeout(timers.current.ring)
    setStatus('connecting')

    const callerId = target?.userId
    if (!callerId) return

    try {
      const stream = await getMicrophone()
      if (callIdRef.current !== callId) {
        stream.getTracks().forEach((track) => track.stop())
        return
      }
      localStreamRef.current = stream

      const pc = createPeerConnection(callId, callerId)
      stream.getTracks().forEach((track) => pc.addTrack(track, stream))

      await pc.setRemoteDescription(offer)
      remoteSetRef.current = true
      await flushPendingIce(pc)

      const answer = await pc.createAnswer()
      await pc.setLocalDescription(answer)
      await sendSignal(callerId, callId, 'answer', { type: answer.type, sdp: answer.sdp })
      markReadyToSendIce(callerId, callId)
    } catch (err) {
      console.error(err)
      sendSignal(callerId, callId, 'hangup').catch(() => {})
      if (callIdRef.current === callId) cleanup(friendlyError(err))
    }
  }, [cleanup, createPeerConnection, flushPendingIce, markReadyToSendIce, sendSignal, setStatus])

  const declineCall = useCallback(() => {
    const callId = callIdRef.current
    const target = peerRef.current
    if (callId && target) sendSignal(target.userId, callId, 'decline').catch(() => {})
    cleanup()
  }, [cleanup, sendSignal])

  const hangUp = useCallback(() => {
    const callId = callIdRef.current
    const target = peerRef.current
    if (statusRef.current === 'incoming') {
      declineCall()
      return
    }
    if (callId && target) sendSignal(target.userId, callId, 'hangup').catch(() => {})
    cleanup(statusRef.current === 'connected' ? 'Call ended.' : '')
  }, [cleanup, declineCall, sendSignal])

  const toggleMute = useCallback(() => {
    const stream = localStreamRef.current
    if (!stream) return
    mutedRef.current = !mutedRef.current
    stream.getAudioTracks().forEach((track) => {
      track.enabled = !mutedRef.current
    })
    setMuted(mutedRef.current)
  }, [])

  const enableSound = useCallback(() => {
    remoteAudioRef.current
      ?.play()
      .then(() => setAudioBlocked(false))
      .catch(() => {})
  }, [])

  /* ---------- Reacting to messages from the other person ---------- */
  const handleSignal = useCallback(
    async (s: SignalRow) => {
      if (processedRef.current.has(s.id)) return
      processedRef.current.add(s.id)
      if (s.id > lastIdRef.current) lastIdRef.current = s.id

      const peerName = peerRef.current?.name ?? 'Your friend'

      switch (s.kind) {
        case 'offer': {
          const current = statusRef.current
          if (current !== 'idle' && current !== 'ended') {
            sendSignal(s.sender_id, s.call_id, 'busy').catch(() => {})
            return
          }
          window.clearTimeout(timers.current.ended)
          callIdRef.current = s.call_id
          offerRef.current = s.payload as RTCSessionDescriptionInit
          pendingIceRef.current = []
          remoteSetRef.current = false
          peerRef.current = { userId: s.sender_id, name: 'Someone', imageUrl: '' }
          setPeer(peerRef.current)
          setEndedReason('')
          setStatus('incoming')

          const info = await loadPeer(supabaseRef.current, s.sender_id)
          if (callIdRef.current !== s.call_id) return
          peerRef.current = info
          setPeer(info)

          timers.current.ring = window.setTimeout(() => {
            if (callIdRef.current === s.call_id && statusRef.current === 'incoming') {
              cleanup(`Missed call from ${info.name}.`)
            }
          }, RING_SECONDS * 1000)
          break
        }

        case 'answer': {
          const pc = pcRef.current
          if (s.call_id !== callIdRef.current || !pc || statusRef.current !== 'calling') return
          window.clearTimeout(timers.current.ring)
          setStatus('connecting')
          await pc.setRemoteDescription(s.payload as RTCSessionDescriptionInit)
          remoteSetRef.current = true
          await flushPendingIce(pc)
          break
        }

        case 'ice': {
          if (s.call_id !== callIdRef.current) return
          const init = s.payload as RTCIceCandidateInit
          const pc = pcRef.current
          if (pc && remoteSetRef.current) {
            try {
              await pc.addIceCandidate(init)
            } catch (err) {
              console.error(err)
            }
          } else {
            pendingIceRef.current.push(init)
          }
          break
        }

        case 'hangup': {
          if (s.call_id !== callIdRef.current) return
          cleanup(statusRef.current === 'incoming' ? `Missed call from ${peerName}.` : 'The call ended.')
          break
        }

        case 'decline': {
          if (s.call_id !== callIdRef.current) return
          cleanup(`${peerName} declined the call.`)
          break
        }

        case 'busy': {
          if (s.call_id !== callIdRef.current) return
          cleanup(`${peerName} is on another call.`)
          break
        }
      }
    },
    [cleanup, flushPendingIce, sendSignal, setStatus],
  )

  /* Messages are handled one at a time, in order. */
  const enqueue = useCallback(
    (row: SignalRow) => {
      queueRef.current = queueRef.current.then(() => handleSignal(row)).catch((err) => console.error(err))
    },
    [handleSignal],
  )

  /* ---------- Listening for incoming calls ---------- */
  useEffect(() => {
    if (!supabase || !myId) return
    let cancelled = false
    let pollTimer: number | undefined

    // Safety net: if Realtime is slow or disconnected, check the table directly.
    const poll = async () => {
      try {
        const { data, error } = await supabase
          .from('call_signals')
          .select('*')
          .eq('recipient_id', myId)
          .gt('id', lastIdRef.current)
          .order('id', { ascending: true })
          .limit(100)
        if (error) throw error
        if (!cancelled) (data as SignalRow[]).forEach(enqueue)
      } catch (err) {
        console.error(err)
      } finally {
        if (!cancelled) {
          pollTimer = window.setTimeout(poll, statusRef.current === 'idle' ? 5000 : 1500)
        }
      }
    }

    // Ignore anything that was already in the table before this page opened
    supabase
      .from('call_signals')
      .select('id')
      .eq('recipient_id', myId)
      .order('id', { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(({ data, error }) => {
        if (cancelled) return
        if (error) {
          console.error(error)
          return
        }
        if (data) lastIdRef.current = Math.max(lastIdRef.current, data.id as number)
        pollTimer = window.setTimeout(poll, 3000)
      })

    const channel = supabase
      .channel(`calls-${myId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'call_signals', filter: `recipient_id=eq.${myId}` },
        (payload) => enqueue(payload.new as SignalRow),
      )
      .subscribe((st, err) => {
        console.info('[calls] realtime:', st, err ?? '')
      })

    return () => {
      cancelled = true
      window.clearTimeout(pollTimer)
      supabase.removeChannel(channel)
    }
  }, [supabase, myId, enqueue])

  /* Hang up cleanly if the app unmounts (for example on logout). */
  useEffect(() => () => cleanup(), [cleanup])

  /* ---------- Ring tone while a call is incoming ---------- */
  useEffect(() => {
    if (status !== 'incoming') return
    let timer: number | undefined

    try {
      if (!audioCtxRef.current) audioCtxRef.current = new AudioContext()
      const ctx = audioCtxRef.current
      void ctx.resume().then(() => setRingBlocked(ctx.state !== 'running'))
      setRingBlocked(ctx.state !== 'running')

      const beep = () => {
        if (ctx.state !== 'running') return
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.type = 'sine'
        osc.frequency.value = 440
        gain.gain.setValueAtTime(0.0001, ctx.currentTime)
        gain.gain.exponentialRampToValueAtTime(0.15, ctx.currentTime + 0.05)
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.6)
        osc.connect(gain)
        gain.connect(ctx.destination)
        osc.start()
        osc.stop(ctx.currentTime + 0.65)
      }
      beep()
      timer = window.setInterval(beep, 2000)
    } catch {
      setRingBlocked(true)
    }

    return () => {
      window.clearInterval(timer)
    }
  }, [status])

  /* Flash the tab title so you notice a call in a background tab. */
  useEffect(() => {
    if (status !== 'incoming') return
    const original = document.title
    const timer = window.setInterval(() => {
      document.title = document.title === original ? '📞 Incoming call!' : original
    }, 1000)
    return () => {
      window.clearInterval(timer)
      document.title = original
    }
  }, [status])

  /* ---------- Live audio check while connected ---------- */
  useEffect(() => {
    if (status !== 'connected') return

    let lastIn = -1
    let lastOut = -1
    let stallIn = 0
    let stallOut = 0

    const timer = window.setInterval(async () => {
      const pc = pcRef.current
      if (!pc) return
      try {
        const report = await pc.getStats()
        let inBytes = 0
        let outBytes = 0
        let inLevel = 0
        let outLevel = 0

        report.forEach((r) => {
          if (r.type === 'inbound-rtp' && r.kind === 'audio') {
            inBytes = r.bytesReceived ?? 0
            inLevel = r.audioLevel ?? 0
          }
          if (r.type === 'outbound-rtp' && r.kind === 'audio') {
            outBytes = r.bytesSent ?? 0
          }
          if (r.type === 'media-source' && r.kind === 'audio') {
            outLevel = r.audioLevel ?? 0
          }
        })

        stallIn = lastIn >= 0 && inBytes <= lastIn ? stallIn + 1 : 0
        stallOut = lastOut >= 0 && outBytes <= lastOut ? stallOut + 1 : 0
        lastIn = inBytes
        lastOut = outBytes

        setLevels({ in: inLevel, out: outLevel, hearing: stallIn < 3, sending: stallOut < 3 })
      } catch {
        // Ignore: stats are only a helper
      }
    }, 700)

    return () => window.clearInterval(timer)
  }, [status])

  const value = useMemo(
    () => ({ status, peer, muted, seconds, endedReason, startCall, acceptCall, declineCall, hangUp, toggleMute }),
    [status, peer, muted, seconds, endedReason, startCall, acceptCall, declineCall, hangUp, toggleMute],
  )

  const name = peer?.name ?? 'Someone'

  return (
    <CallContext.Provider value={value}>
      {children}

      {/* Plays the other person's voice */}
      <audio ref={remoteAudioRef} autoPlay playsInline />

      {status !== 'idle' && (
        <div className="fixed bottom-6 right-6 z-[70] w-[calc(100vw-3rem)] max-w-sm rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl shadow-indigo-300/40">
          {status === 'ended' ? (
            <p className="text-center font-semibold text-slate-600">{endedReason || 'Call ended.'}</p>
          ) : (
            <>
              <div className="flex items-center gap-4">
                <div className={status === 'incoming' || status === 'calling' ? 'animate-pulse' : ''}>
                  <CallAvatar peer={peer} />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold uppercase tracking-wide text-indigo-600">
                    {status === 'incoming' && 'Incoming voice call'}
                    {status === 'calling' && 'Calling...'}
                    {status === 'connecting' && 'Connecting...'}
                    {status === 'connected' && `In call · ${formatTime(seconds)}`}
                  </p>
                  <p className="truncate text-lg font-extrabold text-[#14104a]">{name}</p>
                  {peer?.username && <p className="truncate text-sm text-slate-500">@{peer.username}</p>}
                </div>
              </div>

              {status === 'incoming' && ringBlocked && (
                <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-700">
                  🔕 Your browser is blocking the ringtone. Click anywhere on this page to turn it on.
                </p>
              )}

              {audioBlocked && (
                <button
                  onClick={enableSound}
                  className="mt-4 w-full rounded-xl bg-amber-500 px-4 py-2.5 font-semibold text-white transition hover:bg-amber-600"
                >
                  🔊 Tap here to turn on sound
                </button>
              )}

              {status === 'connected' && levels && (
                <div className="mt-4 space-y-2">
                  <Meter label="You" level={levels.out} />
                  <Meter label={name} level={levels.in} />
                  {!levels.sending && (
                    <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-600">
                      ⚠ Your microphone is not sending any sound. Check the microphone chosen in your
                      browser and in your computer's sound settings.
                    </p>
                  )}
                  {!levels.hearing && (
                    <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-600">
                      ⚠ No sound is arriving from {name}. Ask them to check their microphone.
                    </p>
                  )}
                </div>
              )}

              <div className="mt-5 flex gap-3">
                {status === 'incoming' ? (
                  <>
                    <button
                      onClick={declineCall}
                      className="flex-1 rounded-xl bg-red-500 px-4 py-3 font-semibold text-white transition hover:bg-red-600"
                    >
                      Decline
                    </button>
                    <button
                      onClick={acceptCall}
                      className="flex-1 rounded-xl bg-emerald-500 px-4 py-3 font-semibold text-white transition hover:bg-emerald-600"
                    >
                      Accept
                    </button>
                  </>
                ) : (
                  <>
                    {status === 'connected' && (
                      <button
                        onClick={toggleMute}
                        className={`flex-1 rounded-xl border-2 px-4 py-3 font-semibold transition ${
                          muted
                            ? 'border-amber-300 bg-amber-50 text-amber-700'
                            : 'border-slate-200 text-slate-700 hover:border-indigo-300'
                        }`}
                      >
                        {muted ? '🔇 Unmute' : '🎤 Mute'}
                      </button>
                    )}
                    <button
                      onClick={hangUp}
                      className="flex-1 rounded-xl bg-red-500 px-4 py-3 font-semibold text-white transition hover:bg-red-600"
                    >
                      {status === 'calling' ? 'Cancel' : 'Hang up'}
                    </button>
                  </>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </CallContext.Provider>
  )
}

export default CallProvider