import { canPlay, gameLibrary, playerCountLabel } from '../../handlers/gameLibraryHandler'
import type { LobbyState } from '../../handlers/lobbyHandler'
import Button from '../Button/Button'
import './EndGameScreen.css'

type EndGameScreenProps = {
  gameId: string
  playerCount: number
  results: LobbyState['results']
  onPlayAgain: () => void
}

export default function EndGameScreen({ gameId, playerCount, results, onPlayAgain }: EndGameScreenProps) {
  const game = gameLibrary.find(({ id }) => id === gameId)
  const canReplay = game && canPlay(game, playerCount)
  return (
    <section className="game-results">
      <h1>Game over</h1>
      {results?.length ? (
        <table aria-label="Final scores">
          <thead>
            <tr>
              <th scope="col">Player</th>
              <th scope="col">Score</th>
            </tr>
          </thead>
          <tbody>
            {results.map(({ playerId, name, points }) => (
              <tr key={playerId}>
                <th scope="row">{name}</th>
                <td>{points}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p>No scores available for this game.</p>
      )}
      {!canReplay && (
        <p>
          {game
            ? `You need ${playerCountLabel(game)} to play again.`
            : 'This game is no longer available.'}
        </p>
      )}
      <div className="console-button-group">
        <Button disabled={!canReplay} onClick={onPlayAgain}>Play again</Button>
        <Button to="/library">Go to game library</Button>
      </div>
    </section>
  )
}
