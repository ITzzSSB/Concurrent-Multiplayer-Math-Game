import { useState } from 'react'
import { api } from '../lib/api'
import type { PlayerSession } from '../types'

export default function JoinGamePage({ onBack, onJoined }: { onBack: () => void; onJoined: (s: PlayerSession) => void }) {
  const [roomCode, setRoomCode] = useState('')
  const [name, setName] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!roomCode.trim() || !name.trim()) return
    setLoading(true); setError(null)
    try {
      const res = await api.joinGame(roomCode.trim().toUpperCase(), name.trim())
      onJoined({ gameId: res.game_id, playerId: res.player_id, playerName: res.player_name, roomCode: res.room_code, isHost: res.is_host })
    } catch (err) { setError(err instanceof Error ? err.message : 'Failed') }
    finally { setLoading(false) }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <form onSubmit={submit} className="w-full max-w-md space-y-4">
        <button type="button" onClick={onBack} className="text-sm text-slate-400 hover:text-white">Back</button>
        <h2 className="text-2xl font-bold">Join a Game</h2>
        <input value={roomCode} onChange={(e) => setRoomCode(e.target.value.toUpperCase())} placeholder="Room code" maxLength={8}
          className="w-full px-4 py-3 rounded-xl bg-slate-800 border border-slate-700 focus:border-cyan-500 outline-none uppercase tracking-widest text-center" />
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" maxLength={50}
          className="w-full px-4 py-3 rounded-xl bg-slate-800 border border-slate-700 focus:border-cyan-500 outline-none" />
        {error && <p className="text-red-400 text-sm">{error}</p>}
        <button type="submit" disabled={loading || !roomCode.trim() || !name.trim()}
          className="w-full py-3 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-slate-950 font-semibold">
          {loading ? 'Joining...' : 'Join Game'}
        </button>
      </form>
    </div>
  )
}