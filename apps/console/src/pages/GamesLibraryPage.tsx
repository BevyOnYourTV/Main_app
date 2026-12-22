
import { useNavigate, useOutletContext } from 'react-router'
import type { OutletContext } from '../App'
import type { GameManifest } from '@platform/sdk'
import GameCard from '../components/GameCard/GameCard';

export function playerCountMatch(playerCount: number, min: number, max: number) {
  return (playerCount >= min && playerCount <= max) ? true : false;
}


export default function GamesLibraryPage() {
  const { games, lobby, actions } = useOutletContext<OutletContext>()
  const navigate = useNavigate()
  const playercount = lobby?.players.length ?? 0

  function playGame(game: GameManifest) {
    const canPlay = playerCountMatch(playercount, game.minPlayers, game.maxPlayers);
    if (canPlay) {
      console.log("playing : ", game.name)
      actions.startGame(game.id)
      void navigate('/game')
    } else {
      console.log("you do not have the right number of player to play")
    }
  }

  
  return (
    <section className="games-library" aria-labelledby="games-library-heading">
      <title>Game library | AirConsole</title>
      <h1 id="games-library-heading" className="console-heading">Game library</h1>
      <div className="lobby-layout">
        {games.length === 0 ? (
          <p>No games available.</p>
        ) : (
          <ul className="games-library-grid" role="list">
            {games.map((game) => (
              <GameCard
                key={game.id}
                playercount={playercount}
                game={game}
                onclick={() => playGame(game)}
              />
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}
