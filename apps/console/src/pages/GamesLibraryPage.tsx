
import { useOutletContext } from 'react-router'
import type { outletContextType } from '../App'

export default function GamesLibraryPage() {
  const { games, lobby } = useOutletContext<outletContextType>()
  const players = lobby?.players ?? []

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
              <li key={game.id} className="games-library-card">
                {game.splashImageUrl && (
                  <img className="games-library-splash" src={game.splashImageUrl} alt="" loading="lazy" />
                )}
                <h2>{game.name}</h2>
                <p>{game.description}</p>
                <p>
                  {game.minPlayers === game.maxPlayers
                    ? game.minPlayers
                    : `${game.minPlayers}–${game.maxPlayers}`}{' '}
                  {game.maxPlayers === 1 ? 'player' : 'players'}
                </p>
                {game.accessibility.length > 0 && (
                  <p>Accessibility: {game.accessibility.map((feature) => feature.replaceAll('-', ' ')).join(', ')}</p>
                )}
              </li>
            ))}
          </ul>
        )}
        <aside className="games-library-card" aria-labelledby="player-readiness-heading">
          <h2 id="player-readiness-heading">Player readiness</h2>
          {players.length === 0 ? (
            <p>Waiting for players to join.</p>
          ) : (
            <ul className="player-readiness-list" role="list">
              {players.map((player) => (
                <li key={player.id}>
                  <span>{player.name}</span>
                  <span>Readiness unavailable</span>
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>
    </section>
  )
}
