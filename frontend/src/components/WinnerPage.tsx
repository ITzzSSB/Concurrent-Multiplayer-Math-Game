import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import type { PlayerSession } from '../types'
import { useGameSocket } from '../hooks/useGameSocket'

export default function WinnerPage({
  session, gameId, winnerName, correctAnswer, roundNumber, onNextRound, onHome,
}: {
  session: PlayerSession
  gameId: string
  winnerName: string
  correctAnswer: number
  roundNumber: number
  onNextRound: () => void
  onHome: () => void
}) {
  const [loading, setLoading] = useState(false)
  const { events } = useGameSocket(gameId)

  useEffect(() => {
    if (session.isHost) return 

    const checkState = async () => {
      try {
        const state = await api.getState(gameId)
        if (state.current_round && state.current_round.round_number > roundNumber) {
          onNextRound()
        }
      } catch {}
    }

    const interval = setInterval(checkState, 2000)
    if (events.length > 0) {
      const last = events[events.length - 1]
      if (last.event === 'round_started') onNextRound()
    }
    return () => clearInterval(interval)
  }, [events, gameId, roundNumber, session.isHost, onNextRound])

  const next = async () => {
    if (!session.isHost) return
    setLoading(true)
    try {
      await api.nextRound(gameId, session.playerId)
      onNextRound()
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to start next round')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex-1 flex items-center justify-center p-6 relative overflow-hidden">
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-cyan-500/20 rounded-full blur-[100px] animate-pulse-slow"></div>

      <div className="w-full max-w-md bg-white/5 backdrop-blur-xl border border-white/10 rounded-3xl p-10 text-center space-y-8 shadow-2xl z-10 animate-float">
        
        <div className="space-y-2">
          <div className="w-20 h-20 mx-auto bg-gradient-to-br from-yellow-400 to-orange-500 rounded-full flex items-center justify-center shadow-[0_0_30px_rgba(250,204,21,0.4)] mb-6">
            <svg className="w-10 h-10 text-white drop-shadow-md" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
            </svg>
          </div>
          <p className="text-sm font-semibold tracking-[0.2em] text-slate-400 uppercase">Winner</p>
          <h2 className="text-5xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-blue-500">
            {winnerName}
          </h2>
        </div>

        <div className="bg-slate-900/50 rounded-2xl p-6 border border-slate-800">
          <p className="text-slate-400 mb-1 text-sm">Correct answer</p>
          <p className="font-mono font-bold text-white text-4xl">{correctAnswer}</p>
        </div>

        <div className="space-y-3 pt-2">
          {session.isHost ? (
            <button
              onClick={next}
              disabled={loading}
              className="w-full py-4 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-slate-950 font-bold text-lg transition-all hover:scale-[1.02] active:scale-95 shadow-[0_0_20px_rgba(6,182,212,0.3)]"
            >
              {loading ? 'Starting...' : 'Play Next Round'}
            </button>
          ) : (
            <div className="flex items-center justify-center gap-3 text-slate-400 text-sm py-4 bg-slate-900/50 rounded-xl border border-slate-800">
              <div className="w-4 h-4 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin"></div>
              Waiting for host to start the next round...
            </div>
          )}
          <button
            onClick={onHome}
            className="w-full py-3 rounded-xl bg-transparent hover:bg-white/5 text-slate-300 font-semibold transition-colors"
          >
            Back to Home
          </button>
        </div>
      </div>
    </div>
  )
}