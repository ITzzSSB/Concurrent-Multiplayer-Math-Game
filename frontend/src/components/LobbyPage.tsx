import { useEffect, useRef, useState } from 'react'
import { api } from '../lib/api'
import type { GameState, PlayerSession } from '../types'
import { useGameSocket } from '../hooks/useGameSocket'

export default function LobbyPage({
  session, onGameState, onStarted, onBack,
}: {
  session: PlayerSession
  onGameState: (s: GameState) => void
  onStarted: () => void
  onBack: () => void
}) {
  const { events } = useGameSocket(session.gameId)
  const pollRef = useRef<number | null>(null)
  const [display, setDisplay] = useState<GameState | null>(null)
  const [copied, setCopied] = useState(false)

  const fetchState = async () => {
    try {
      const state = await api.getState(session.gameId)
      setDisplay(state)
      onGameState(state)
      if (state.game.status === 'in_progress' && state.current_round) onStarted()
    } catch {}
  }

  useEffect(() => {
    fetchState()
    pollRef.current = window.setInterval(fetchState, 5000)
    return () => { if (pollRef.current) window.clearInterval(pollRef.current) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (events.length === 0) return
    const last = events[events.length - 1]
    if (last.event === 'player_joined' || last.event === 'ws_connected') {
      fetchState()
    } else if (last.event === 'round_started') {
      fetchState()
      onStarted()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [events.length])

  const start = async () => {
    try { await api.startGame(session.gameId, session.playerId); onStarted() }
    catch (err) { alert(err instanceof Error ? err.message : 'Failed to start') }
  }

  const copyCode = () => {
    navigator.clipboard.writeText(session.roomCode)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="flex-1 flex flex-col items-center p-6 pt-12">
      <div className="w-full max-w-xl space-y-8 animate-float">
        
        <div className="flex items-center justify-between">
          <button onClick={onBack} className="text-sm text-slate-400 hover:text-white transition-colors flex items-center gap-1">
            &larr; Leave
          </button>
          <span className="text-xs font-semibold tracking-widest text-slate-500 uppercase">Lobby</span>
        </div>

        <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-3xl p-8 shadow-2xl text-center space-y-6">
          <div>
            <p className="text-sm text-slate-400 mb-2">Share this room code</p>
            <button 
              onClick={copyCode}
              className="group relative inline-flex items-center justify-center gap-3 px-8 py-4 bg-slate-900/50 rounded-2xl border border-slate-700 hover:border-cyan-500/50 transition-all"
            >
              <span className="text-4xl font-mono font-bold tracking-[0.2em] text-cyan-400">
                {session.roomCode}
              </span>
              <span className="text-xs text-slate-500 group-hover:text-cyan-400 transition-colors">
                {copied ? 'Copied!' : 'Click to copy'}
              </span>
            </button>
          </div>

          <div className="bg-slate-900/50 rounded-2xl p-6 border border-slate-800">
            <h3 className="text-sm font-semibold text-slate-400 mb-4 uppercase tracking-widest text-left">
              Players ({display?.players.length || 1})
            </h3>
            <ul className="space-y-3">
              {(display?.players || []).map((p) => (
                <li key={p.id} className="flex items-center justify-between bg-white/5 p-3 rounded-xl border border-white/5">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center text-white font-bold text-sm shadow-lg">
                      {p.name.charAt(0).toUpperCase()}
                    </div>
                    <span className="font-medium text-slate-200">
                      {p.name} {p.is_host && <span className="text-[10px] uppercase tracking-wider text-cyan-400 bg-cyan-400/10 px-2 py-0.5 rounded ml-1">Host</span>}
                    </span>
                  </div>
                  <span className={`w-2 h-2 rounded-full ${p.connected ? 'bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.6)]' : 'bg-slate-600'}`} />
                </li>
              ))}
            </ul>
          </div>

          {session.isHost ? (
            <button
              onClick={start}
              className="w-full py-4 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-lg transition-all hover:scale-[1.02] active:scale-95 shadow-[0_0_20px_rgba(6,182,212,0.3)]"
            >
              Start Game
            </button>
          ) : (
            <div className="flex items-center justify-center gap-3 text-slate-400 text-sm py-4">
              <div className="w-4 h-4 border-2 border-slate-400 border-t-transparent rounded-full animate-spin"></div>
              Waiting for host to start...
            </div>
          )}
        </div>
      </div>
    </div>
  )
}