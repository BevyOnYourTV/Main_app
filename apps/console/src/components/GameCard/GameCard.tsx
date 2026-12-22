import type { GameManifest } from "@platform/sdk";

export type GameCardProps = {
  canPlay: boolean,
  game: GameManifest,
  onclick: () => void
}

export default function GameCard({canPlay, game, onclick}: GameCardProps) {

  return (
    <li className="games-library-card">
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
      <button className="play-button" aria-disabled={!canPlay} onClick={onclick}>
        Play
      </button>
    </li>
  )
}