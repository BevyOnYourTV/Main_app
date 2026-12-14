import { createWindowTransport, screenOutboundSchema, type ScreenInbound } from '@platform/sdk'
import { useEffect, useEffectEvent, useRef } from 'react'
import { useOutletContext } from 'react-router'
import type { OutletContext } from '../App'

const iframeUrl = '/games/test-game/index.html'

type GameFrameProps = Pick<OutletContext, 'actions' | 'subscribeToPlayerActions'> & {
  players: NonNullable<OutletContext['lobby']>['players']
}

function GameFrame({ actions, players, subscribeToPlayerActions }: GameFrameProps) {
  const iframe = useRef<HTMLIFrameElement>(null)
  const sendToGame = useRef<((message: ScreenInbound) => void) | null>(null)

  // Read the latest roster and actions without reopening the game when the lobby updates.
  const sendInitialPlayers = useEffectEvent(() => {
    sendToGame.current?.({ type: 'players', players })
  })
  const forwardGameMessage = useEffectEvent(actions.sendGameMessage)

  useEffect(() => {
    const frame = iframe.current
    const target = frame?.contentWindow
    if (!frame || !target) return

    // The test game calls createScreenSdk with its end of this window transport.
    // The sandbox gives it an opaque origin, so use '*' for delivery. The SDK
    // transport accepts incoming messages only from this iframe's window.
    const transport = createWindowTransport({ host: window, target, targetOrigin: '*' })
    const stopGameMessages = transport.onMessage((rawMessage) => {
      const parsed = screenOutboundSchema.safeParse(rawMessage)
      if (!parsed.success) return

      if (parsed.data.type === 'ready') {
        // createScreenSdk sends 'ready' once it can receive the player roster.
        sendToGame.current = transport.send
        sendInitialPlayers()
        return
      }

      // SDK calls such as setController, recordScore, and end become game:message events.
      if (sendToGame.current) forwardGameMessage(parsed.data)
    })

    const stopPlayerActions = subscribeToPlayerActions(({ playerId, action }) => {
      // Convert the server event into the SDK message that triggers sdk.onAction in the game.
      sendToGame.current?.({ type: 'action', playerId, action })
    })

    // Install both listeners before loading the game so its first 'ready' message is caught.
    frame.src = iframeUrl

    return () => {
      sendToGame.current = null
      stopPlayerActions()
      stopGameMessages()
      transport.close()
    }
  }, [subscribeToPlayerActions])

  useEffect(() => {
    // Keep sdk.getPlayers() in sync when the server updates the lobby roster.
    sendToGame.current?.({ type: 'players', players })
  }, [players])

  return <iframe ref={iframe} title="Tally Race" sandbox="allow-scripts" className="game-frame" />
}

export default function GamePage() {
  const { lobby, actions, subscribeToPlayerActions } = useOutletContext<OutletContext>()

  if (lobby?.status !== 'playing') {
    return <h1>Waiting for a game to be selected</h1>
  }

  if (lobby.gameId !== 'test-game') {
    return <h1>This game is unavailable on the console</h1>
  }

  return (
    <GameFrame
      key={lobby.roomCode}
      players={lobby.players}
      actions={actions}
      subscribeToPlayerActions={subscribeToPlayerActions}
    />
  )
}
