const API_BASE = import.meta.env.VITE_API_BASE_URL as string
const WS_BASE = import.meta.env.VITE_WS_BASE_URL as string

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  })
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.detail || `Request failed: ${res.status}`)
  }
  return res.json() as Promise<T>
}

export const api = {
  createGame: (hostName: string) =>
    request<{ game_id: string; room_code: string; player_id: string; player_name: string; is_host: boolean }>(
      '/games/create', { method: 'POST', body: JSON.stringify({ host_name: hostName }) },
    ),

  joinGame: (roomCode: string, playerName: string) =>
    request<{ game_id: string; room_code: string; player_id: string; player_name: string; is_host: boolean }>(
      `/games/join?room_code=${encodeURIComponent(roomCode)}`,
      { method: 'POST', body: JSON.stringify({ player_name: playerName }) },
    ),

  getState: (gameId: string) => request<import('../types').GameState>(`/games/${gameId}/state`),

  startGame: (gameId: string, playerId: string) =>
    request<{ round_id: string; round_number: number; question: string }>(
      `/games/${gameId}/start`,
      { method: 'POST', body: JSON.stringify({ player_id: playerId }) },
    ),

  nextRound: (gameId: string, playerId: string) =>
    request<{ round_id: string; round_number: number; question: string }>(
      `/games/${gameId}/next-round`,
      { method: 'POST', body: JSON.stringify({ player_id: playerId }) },
    ),

  submitAnswer: (roundId: string, playerId: string, playerName: string, value: number) =>
    request<{ result: string; is_correct: boolean; winner_name: string | null }>(
      '/answers/submit',
      { method: 'POST', body: JSON.stringify({
          round_id: roundId, player_id: playerId,
          player_name: playerName, submitted_value: value,
      }) },
    ),
}

export function buildWsUrl(roomId: string): string {
  return `${WS_BASE}/ws/rooms/${roomId}`
}