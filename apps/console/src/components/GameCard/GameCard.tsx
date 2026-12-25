import { playerCountLabel } from '../../handlers/gameLibraryHandler'
import Button from '../Button/Button'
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
      <p>{playerCountLabel(game)}</p>
      {game.accessibility.length > 0 && (
        <p>Accessibility: {game.accessibility.map((feature) => feature.replaceAll('-', ' ')).join(', ')}</p>
      )}
      <Button disabled={!canPlay} onClick={onclick}>
        Play
      </Button>
    </li>
  )
}
