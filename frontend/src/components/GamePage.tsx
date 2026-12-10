import { useEffect, useRef, useState } from 'react'
import { api } from '../lib/api'
import type { GameState, PlayerSession } from '../types'
import { useGameSocket } from '../hooks/useGameSocket'

export default function GamePage({
  session, initialState, onWinner, onBack,
}: {
  session: PlayerSession
  initialState: GameState
  onWinner: (winnerName: string, correctAnswer: number) => void
  onBack: () => void
}) {
  const [state, setState] = useState<GameState>(initialState)
  const [answer, setAnswer] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const { events } = useGameSocket(session.gameId)
  const handledRef = useRef(false)

  const round = state.current_round

  useEffect(() => {
    const id = window.setInterval(async () => {
      try {
        const s = await api.getState(session.gameId)
        setState(s)
        if (s.current_round?.status === 'finished' && !handledRef.current) {
          handledRef.current = true
          onWinner(s.current_round.winner_name || 'Unknown', s.current_round.correct_answer ?? 0)
        }
      } catch {}
    }, 2000)
    return () => window.clearInterval(id)
  }, [session.gameId, onWinner])

  useEffect(() => {
    if (events.length === 0) return
    const last = events[events.length - 1]
    if (last.event === 'winner' && !handledRef.current) {
      handledRef.current = true
      onWinner(String(last.winner_name), Number(last.correct_answer))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [events.length])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!round || answer.trim() === '' || submitting || handledRef.current) return
    setSubmitting(true); setMessage(null)
    try {
      const res = await api.submitAnswer(round.id, session.playerId, session.playerName, Number(answer))
      if (res.result === 'won') {
        handledRef.current = true
        onWinner(session.playerName, Number(answer))
      } else if (res.result === 'incorrect') {
        setMessage('Incorrect. Try again quickly!')
        setAnswer('')
      } else if (res.result === 'already_won') {
        setMessage('Too late - another player already won.')
        handledRef.current = true
      } else if (res.result === 'duplicate_submission') {
        setMessage('You already submitted this round.')
      }
    } catch (err) { setMessage(err instanceof Error ? err.message : 'Submission failed') }
    finally { setSubmitting(false) }
  }

  if (!round) return null

  return (
    <div className="flex-1 flex flex-col items-center justify-center p-6 relative">
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-cyan-500/10 rounded-full blur-[120px] pointer-events-none"></div>

      <div className="w-full max-w-2xl space-y-12 z-10">
        
        <div className="flex items-center justify-between text-sm font-medium text-slate-400 px-4">
          <span className="bg-white/5 px-4 py-2 rounded-full border border-white/10">Round {round.round_number}</span>
          <span className="bg-white/5 px-4 py-2 rounded-full border border-white/10">Room {session.roomCode}</span>
        </div>

        <div className="text-center space-y-2">
          <p className="text-sm font-semibold tracking-[0.2em] text-cyan-500 uppercase">Solve this</p>
          <div className="text-7xl md:text-8xl font-black font-mono tracking-tighter text-white drop-shadow-[0_0_30px_rgba(255,255,255,0.2)]">
            {round.question}
          </div>
        </div>

        <form onSubmit={submit} className="max-w-md mx-auto space-y-4">
          <div className="relative group">
            <input
              type="number"
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              placeholder="?"
              disabled={submitting || handledRef.current}
              autoFocus
              className="w-full px-6 py-6 bg-slate-900/80 backdrop-blur-xl border-2 border-slate-700 hover:border-slate-600 focus:border-cyan-500 rounded-2xl text-center text-4xl font-mono font-bold outline-none transition-all placeholder:text-slate-700 shadow-2xl"
            />
            <button
              type="submit"
              disabled={submitting || answer.trim() === '' || handledRef.current}
              className="absolute right-3 top-1/2 -translate-y-1/2 px-6 py-3 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 disabled:hover:bg-cyan-500 text-slate-950 font-bold transition-all hover:scale-105 active:scale-95 shadow-lg"
            >
              {submitting ? '...' : 'Enter'}
            </button>
          </div>
          {message && <p className="text-center font-medium text-amber-400 bg-amber-400/10 py-2 rounded-lg border border-amber-400/20">{message}</p>}
        </form>

        <div className="text-center">
          <p className="text-xs text-slate-500 uppercase tracking-widest mb-2">Players in room</p>
          <div className="flex flex-wrap justify-center gap-2">
            {state.players.map((p) => (
              <span key={p.id} className="text-xs bg-slate-800 text-slate-300 px-3 py-1 rounded-full border border-slate-700">
                {p.name}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}