export type LobbyPlayer = {
  id: string
  name: string
  status: 'Connected' | 'Connecting' | 'Disconnected'
}

type LobbyPlayerListProps = {
  players: readonly LobbyPlayer[]
  capacity: number
  onAction: (action: 'Kick' | 'Promote', player: LobbyPlayer) => void
}

export function LobbyPlayerList({ players, capacity, onAction }: LobbyPlayerListProps) {
  const emptySlots = Math.max(0, capacity - players.length)
  return (
    <ul className="lobby-players" role="list" aria-label="Player slots" data-snav="container">
      {players.map((player) => (
        <li key={player.id} className="lobby-player">
          <span>{player.status}</span>
          <span>{player.name}</span>
          <div className="lobby-player-actions">
            <button
              type="button"
              aria-label={`Kick ${player.name}`}
              onClick={() => onAction('Kick', player)}
            >
              Kick
            </button>
            <button
              type="button"
              aria-label={`Promote ${player.name}`}
              onClick={() => onAction('Promote', player)}
            >
              Promote
            </button>
          </div>
        </li>
      ))}
      {Array.from({ length: emptySlots }, (_, index) => (
        <li key={`empty-${index}`} className="lobby-empty-slot">Empty slot</li>
      ))}
    </ul>
  )
}
