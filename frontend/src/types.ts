export interface GameState {
  game: {
    id: string
    room_code: string
    status: 'lobby' | 'in_progress' | 'finished'
    current_round_number: number
  }
  players: {
    id: string
    name: string
    is_host: boolean
    connected: boolean
  }[]
  current_round: {
    id: string
    round_number: number
    question: string
    status: 'active' | 'finished'
    winner_name: string | null
    correct_answer: number | null
  } | null
}

export interface PlayerSession {
  gameId: string
  playerId: string
  playerName: string
  roomCode: string
  isHost: boolean
}