import Button from '../components/Button/Button'
import { createWindowTransport, screenOutboundSchema, type ScreenInbound } from '@platform/sdk'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import EndGameScreen from '../components/EndGameScreen/EndGameScreen'
import type { OutletContext } from '../App'

type GameFrameProps = Pick<OutletContext, 'actions' | 'settings' | 'subscribeToPlayerActions'> & {
  players: NonNullable<OutletContext['lobby']>['players']
  paused: boolean
  gameSrc: string
}

function GameFrame({ actions, players, paused, gameSrc, settings, subscribeToPlayerActions }: GameFrameProps) {
  const iframe = useRef<HTMLIFrameElement>(null)
  const sendToGame = useRef<((message: ScreenInbound) => void) | null>(null)

  const sendInitialState = useEffectEvent(() => {
    sendToGame.current?.({ type: 'pause-state', paused })
    sendToGame.current?.({ type: 'players', players })
    sendToGame.current?.({ type: 'settings', settings })
  })
  useEffect(() => {
    sendToGame.current?.({ type: 'pause-state', paused })
  }, [paused])

  useEffect(() => {
    sendToGame.current?.({ type: 'settings', settings })
  }, [settings])

  const forwardGameMessage = useEffectEvent(actions.sendGameMessage)

  useEffect(() => {
    const frame = iframe.current
    const target = frame?.contentWindow
    if (!frame || !target) return

    const transport = createWindowTransport({ host: window, target, targetOrigin: '*' })

    transport.onMessage((rawMessage) => {
      const parsed = screenOutboundSchema.safeParse(rawMessage)
      if (!parsed.success) return

      if (parsed.data.type === 'ready') {
        // createScreenSdk sends 'ready' once it can receive the initial state.
        sendToGame.current = transport.send
        sendInitialState()
        return
      }

      // SDK calls such as setController, recordScore, and end become game:message events.
      if (sendToGame.current) forwardGameMessage(parsed.data)
    })

    const unsubscribeTPA = subscribeToPlayerActions(({ playerId, action }) => {
      // Translation from server payload to sdk payload
      sendToGame.current?.({ type: 'action', playerId, action })
    })

    frame.src = gameSrc

    return () => {
      sendToGame.current = null
      unsubscribeTPA()
      transport.close()
    }
  }, [gameSrc, subscribeToPlayerActions])

  return <iframe ref={iframe} title="Active game" sandbox="allow-scripts" className="game-frame" />
}

function GameFileCheck(props: GameFrameProps) {
  const { gameSrc } = props
  const [available, setAvailable] = useState<boolean | null>(null)

  useEffect(() => {
    const request = new AbortController()

    async function checkGameFile() {
      let exists = false
      try {
        const response = await fetch(gameSrc, {
          method: 'HEAD',
          // Skip Vite's fallback to the console HTML for missing files.
          headers: { Accept: 'application/octet-stream' },
          cache: 'no-store',
          signal: request.signal,
        })
        exists = response.ok && response.headers.get('content-type')?.split(';')[0] === 'text/html'
      } catch(error) {
        console.log(`the request to fetch: ${gameSrc} failed. The error:`, error)
      }

      if (!request.signal.aborted) setAvailable(exists)
    }

    checkGameFile()
    return () => request.abort()
  }, [gameSrc])

  if (available === null) return <h1>Checking game availability…</h1>
  if (!available) return <h1>This game is unavailable on the console</h1>

  return <GameFrame {...props} />
}

type GamePageProps = Pick<OutletContext, 'lobby' | 'actions' | 'settings' | 'subscribeToPlayerActions'>

export default function GamePage({ lobby, actions, settings, subscribeToPlayerActions }: GamePageProps) {
  if (!lobby) {
    return <h1>Lobby is not loaded, make sure the server is running and reachable</h1>
  }

  const gameId = lobby.gameId
  if (lobby.status === 'finished' && gameId) {
    return (
      <EndGameScreen
        gameId={gameId}
        playerCount={lobby.players.length}
        results={lobby.results}
        onPlayAgain={() => actions.startGame(gameId)}
      />
    )
  }

  if (lobby.status === 'waiting' || !lobby.gameId) {
    return (
      <>
        <h1 className="console-heading">Waiting for a game to be selected</h1>
        <Button to="/library">
          Go to game library
        </Button>
      </>
    )
  }

  const gameSrc = `/games/${encodeURIComponent(lobby.gameId)}/index.html`

  return (
    <GameFileCheck
      key={`${lobby.roomCode}:${gameSrc}`}
      paused={lobby.status === 'paused'}
      players={lobby.players}
      settings={settings}
      actions={actions}
      gameSrc={gameSrc}
      subscribeToPlayerActions={subscribeToPlayerActions}
    />
  )
}
