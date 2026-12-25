import { canPlay } from '../handlers/gameLibraryHandler'
import Button from '../components/Button/Button'
import { useState } from 'react'
import { useOutletContext } from 'react-router'
import type { OutletContext } from '../App'
import type { GameManifest } from '@platform/sdk'
import GameCard from '../components/GameCard/GameCard'
import Modal from '../components/Modal/Modal'

type PendingState = {
  game: GameManifest
  pausedId: string
}

export default function GamesLibraryPage() {
  const { games, lobby, actions } = useOutletContext<OutletContext>()
  const playerCount = lobby?.players.length ?? 0
  const [pending, setPending] = useState<PendingState | null>(null)

  function playGame(game: GameManifest) {
    if (!canPlay(game, playerCount)) return
    if (lobby?.status === 'paused' && lobby.gameId && lobby.gameId !== game.id) {
      setPending({ game, pausedId: lobby.gameId })
      return
    }
    if (lobby?.gameId === game.id && lobby.status !== 'finished') {
      console.log("you are already playing that game")
      return
    }
    actions.startGame(game.id)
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
                canPlay={canPlay(game, playerCount)}
                game={game}
                onclick={() => playGame(game)}
              />
            ))}
          </ul>
        )}
      </div>
      {pending && (
        <Modal title={`Start ${pending.game.name}?`} onCancel={() => setPending(null)}>
          <p>
            This will end {games.find(game => game.id === pending.pausedId)?.name ?? 'the paused game'}.
            You will lose your current progress.
          </p>
          <div className="console-button-group">
            <Button onClick={() => setPending(null)}>
              Cancel
            </Button>
            <Button onClick={() => actions.startGame(pending.game.id)}>
              End game and switch
            </Button>
          </div>
        </Modal>
      )}
    </section>
  )
}
