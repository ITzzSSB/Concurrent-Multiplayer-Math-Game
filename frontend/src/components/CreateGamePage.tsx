import { useState } from 'react'
import { api } from '../lib/api'
import type { PlayerSession } from '../types'

export default function CreateGamePage({ onBack, onCreated }: { onBack: () => void; onCreated: (s: PlayerSession) => void }) {
  const [name, setName] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    setLoading(true); setError(null)
    try {
      const res = await api.createGame(name.trim())
      onCreated({ gameId: res.game_id, playerId: res.player_id, playerName: res.player_name, roomCode: res.room_code, isHost: res.is_host })
    } catch (err) { 
      setError(err instanceof Error ? err.message : 'Failed to create game') 
    } finally { 
      setLoading(false) 
    }
  }

  return (
    <div className="flex-1 flex items-center justify-center p-6 relative overflow-hidden">
      {/* Background glowing accents */}
      <div className="absolute top-1/3 left-1/4 w-72 h-72 bg-cyan-500/20 rounded-full blur-[100px] pointer-events-none"></div>
      <div className="absolute bottom-1/3 right-1/4 w-72 h-72 bg-blue-500/20 rounded-full blur-[100px] pointer-events-none"></div>

      <div className="w-full max-w-md z-10 animate-float">
        <button 
          onClick={onBack} 
          className="mb-6 text-sm font-medium text-slate-400 hover:text-white transition-colors flex items-center gap-2"
        >
          &larr; Back to Home
        </button>

        <form onSubmit={submit} className="bg-white/5 backdrop-blur-xl border border-white/10 p-8 rounded-3xl shadow-2xl space-y-6">
          <div className="text-center space-y-2 mb-8">
            <h2 className="text-3xl font-bold text-white">Create a Game</h2>
            <p className="text-slate-400 text-sm">Enter your name to generate a room code</p>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2 ml-1">
                Your Name
              </label>
              <input 
                value={name} 
                onChange={(e) => setName(e.target.value)} 
                placeholder="e.g. MathWizard99" 
                maxLength={50}
                autoFocus
                className="w-full px-5 py-4 rounded-xl bg-slate-900/50 border border-slate-700 focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20 outline-none transition-all text-lg text-white placeholder:text-slate-600" 
              />
            </div>

            {error && (
              <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-lg">
                <p className="text-red-400 text-sm text-center">{error}</p>
              </div>
            )}
            
            <button 
              type="submit" 
              disabled={loading || !name.trim()}
              className="w-full py-4 mt-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 disabled:hover:bg-cyan-500 text-slate-950 font-bold text-lg transition-all hover:scale-[1.02] active:scale-95 shadow-[0_0_20px_rgba(6,182,212,0.3)] flex justify-center items-center gap-2"
            >
              {loading ? (
                <>
                  <div className="w-5 h-5 border-2 border-slate-950 border-t-transparent rounded-full animate-spin"></div>
                  Creating...
                </>
              ) : (
                'Create Game'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}