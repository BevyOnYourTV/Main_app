import type { ServerEventPayloads } from '@platform/server-connector'

type LobbyPlayerListProps = {
  players: Readonly<ServerEventPayloads['room:state']['players']>
  masterControllerId: string | null
  capacity: number
  onKick: (playerId: string) => void
  onPromote: (playerId: string) => void
}

export function LobbyPlayerList({ players, masterControllerId, capacity, onKick, onPromote }: LobbyPlayerListProps) {
  const emptySlots = Math.max(0, capacity - players.length)
  return (
    <ul className="lobby-players" role="list" aria-label="Player slots" data-snav="container">
      {players.map((player) => (
        <li key={player.id} className="lobby-player">
          <span>{player.id === masterControllerId ? 'Master controller' : 'Player'}</span>
          <span>{player.name}</span>
          <div className="lobby-player-actions">
            <button
              type="button"
              aria-label={`Kick ${player.name}`}
              onClick={() => onKick(player.id)}
            >
              Kick
            </button>
            <button
              type="button"
              aria-label={`Promote ${player.name} to master controller`}
              disabled={player.id === masterControllerId}
              onClick={() => onPromote(player.id)}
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
