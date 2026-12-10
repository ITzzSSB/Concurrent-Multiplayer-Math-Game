import { useState } from 'react'
import HomePage from './components/HomePage'
import CreateGamePage from './components/CreateGamePage'
import JoinGamePage from './components/JoinGamePage'
import LobbyPage from './components/LobbyPage'
import GamePage from './components/GamePage'
import WinnerPage from './components/WinnerPage'
import { api } from './lib/api' // <-- Make sure api is imported
import type { PlayerSession, GameState } from './types'

type Screen = 'home' | 'create' | 'join' | 'lobby' | 'game' | 'winner'

export default function App() {
  const [screen, setScreen] = useState<Screen>('home')
  const [session, setSession] = useState<PlayerSession | null>(null)
  const [gameState, setGameState] = useState<GameState | null>(null)

  const goHome = () => { setScreen('home'); setSession(null); setGameState(null) }

  if (screen === 'home') return <HomePage onCreate={() => setScreen('create')} onJoin={() => setScreen('join')} />
  if (screen === 'create') return <CreateGamePage onBack={goHome} onCreated={(s) => { setSession(s); setScreen('lobby') }} />
  if (screen === 'join') return <JoinGamePage onBack={goHome} onJoined={(s) => { setSession(s); setScreen('lobby') }} />
  if (!session) return <HomePage onCreate={() => setScreen('create')} onJoin={() => setScreen('join')} />

  if (screen === 'lobby') {
    return <LobbyPage session={session} onGameState={setGameState} onStarted={() => setScreen('game')} onBack={goHome} />
  }

  if (screen === 'game' && gameState) {
    return (
      <GamePage
        session={session}
        initialState={gameState}
        onWinner={(winnerName, correctAnswer) => {
          setGameState((prev) => prev ? {
            ...prev,
            current_round: prev.current_round
              ? { ...prev.current_round, status: 'finished', winner_name: winnerName, correct_answer: correctAnswer }
              : prev.current_round,
          } : prev)
          setScreen('winner')
        }}
        onBack={goHome}
      />
    )
  }

  if (screen === 'winner' && gameState && gameState.current_round) {
    return (
      <WinnerPage
        session={session}
        gameId={gameState.game.id}
        winnerName={gameState.current_round.winner_name || 'Unknown'}
        correctAnswer={gameState.current_round.correct_answer ?? 0}
        roundNumber={gameState.current_round.round_number} // <-- Passed here
        onNextRound={async () => {
          try {
            // Fetch the fresh state from the backend BEFORE jumping to GamePage
            const fresh = await api.getState(gameState.game.id)
            setGameState(fresh)
            setScreen('game')
          } catch (err) {
            console.error('Failed to load next round:', err)
          }
        }}
        onHome={goHome}
      />
    )
  }

  return <HomePage onCreate={() => setScreen('create')} onJoin={() => setScreen('join')} />
}