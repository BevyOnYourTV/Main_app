import { useConsoleSettings } from './hooks/useConsoleSettings'
import { matchPath, Outlet, useMatch, useNavigate } from 'react-router';
import GamePage from './pages/GamePage';
import Navbar from './components/NavBar/NavBar';
import { createSpatialNavigation, type SpatialNavigation } from '@platform/spatial-navigation'
import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react';
import { init_connector, type Connector, type ServerEventPayloads } from '@platform/server-connector';
import { gameLibrary } from './handlers/gameLibraryHandler';
import { subscribeToLobbyEvents, type LobbyState } from './handlers/lobbyHandler';
import { handleNavigation } from './handlers/navigationHandler';
import { type ConsoleActions, createConsoleActions } from './handlers/consoleActions';

export type OutletContext = 
  ReturnType<typeof useConsoleSettings> & {
  games: typeof gameLibrary
  lobby: LobbyState | null
  actions: ConsoleActions
  subscribeToPlayerActions: (handler: (payload: ServerEventPayloads['player:action']) => void) => () => void
}

export default function App() {
  const navigate = useNavigate()
  const gameRoute = useMatch('/game')
  const [lobby, setLobby] = useState<LobbyState | null>(null);
  const connector = useRef<Connector | null>(null);
  const navigation = useRef<SpatialNavigation>(null);
  const { settings, updateSetting } = useConsoleSettings()

  useEffect(() => {
    const screen = document.getElementById('root') as HTMLElement
    navigation.current = createSpatialNavigation(screen)
    
    return () => {
      navigation.current?.destroy()
    }
  }, [])

  const onGameStarted = useEffectEvent(() => {
    if (!matchPath('/game', window.location.pathname)) void navigate('/game')
  })

  useEffect(() => {
    const connection = init_connector((roomCode) => {
      if (roomCode === null) setLobby(null);
    }, true);
    connector.current = connection;
    const unsubscribeLobby = subscribeToLobbyEvents(connection, setLobby);

    const unsubscribeStarted = connection.on('game:started', () => onGameStarted())
    const unsubscribeNavigation = connection.on('screen:command', (payload) => {
      if (navigation.current) handleNavigation(navigation.current, payload);
    });

    connection.connect('console');

    return () => {
      unsubscribeStarted()
      unsubscribeNavigation();
      unsubscribeLobby();
      connector.current = null;
      connection.closeConnection();
    }
  }, [])

  const actions = createConsoleActions((event, payload) => {
    connector.current?.sendEvent(event, payload)
  })
  const subscribeToPlayerActions = useCallback<OutletContext['subscribeToPlayerActions']>((handler) => {
    return connector.current?.on('player:action', handler) ?? (() => {})
  }, [])

  return (
    <>
      <Navbar />
      <main id="main-content" className="console-content">
        <div hidden={!gameRoute}>
          <GamePage
            lobby={lobby}
            actions={actions}
            settings={settings}
            subscribeToPlayerActions={subscribeToPlayerActions}
          />
        </div>
        <Outlet context={{ settings, updateSetting, games: gameLibrary, lobby, actions, subscribeToPlayerActions } satisfies OutletContext} />
      </main>
    </>
  );
}
