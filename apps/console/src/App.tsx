import { Outlet, useMatch } from 'react-router';
import GamePage from './pages/GamePage';
import Navbar from './components/NavBar/NavBar';
import { createSpatialNavigation, type SpatialNavigation } from '@platform/spatial-navigation'
import { useCallback, useEffect, useRef, useState } from 'react';
import { init_connector, type Connector, type ServerEventPayloads } from '@platform/server-connector';
import { gameLibrary } from './handlers/gameLibraryHandler';
import { subscribeToLobbyEvents, type LobbyState } from './handlers/lobbyHandler';
import { handleNavigation } from './handlers/navigationHandler';
import { type ConsoleActions, createConsoleActions } from './handlers/consoleActions';
import type { ControllerLayout } from '@platform/sdk';

const masterControllerLayout : ControllerLayout = {
    components: [
      {
        id: 'dpad1',
        kind: 'dpad',
        label: 'D-Pad 1',
      },
      {
        id: 'confirmButton',
        kind: 'button',
        label: 'confirm',
      },
    ],
  }

export type OutletContext = {
  games: typeof gameLibrary
  lobby: LobbyState | null
  actions: ConsoleActions
  subscribeToPlayerActions: (handler: (payload: ServerEventPayloads['player:action']) => void) => () => void
}

export default function App() {
  const gameRoute = useMatch('/game')
  const [lobby, setLobby] = useState<LobbyState | null>(null);
  const connector = useRef<Connector | null>(null);
  const navigation = useRef<SpatialNavigation>(null);

  useEffect(() => {
    const screen = document.getElementById('root') as HTMLElement
    navigation.current = createSpatialNavigation(screen)
    
    return () => {
      navigation.current?.destroy()
    }
  }, [])

  useEffect(() => {
    const connection = init_connector((roomCode) => {
      if (roomCode === null) setLobby(null);
    }, true);
    connector.current = connection;
    const unsubscribeLobby = subscribeToLobbyEvents(connection, setLobby);

    const unsubscribeNavigation = connection.on('screen:command', (payload) => {
      if (navigation.current) handleNavigation(navigation.current, payload);
    });

    connection.connect('console');

    return () => {
      unsubscribeNavigation();
      unsubscribeLobby();
      connector.current = null;
      connection.closeConnection();
    }
  }, [])

  useEffect(()=> {
    const connection = connector.current
    if (!connection) { return }

    if (lobby?.status === "waiting" || lobby?.status === "finished") {
      console.log("sending master controller layout");
      connection.sendEvent("game:message", { type: 'set-controller', layout: masterControllerLayout, playerId: lobby.masterControllerId })
    }

  }, [lobby, connector])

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
          <GamePage lobby={lobby} actions={actions} subscribeToPlayerActions={subscribeToPlayerActions} />
        </div>
        <Outlet context={{ games: gameLibrary, lobby, actions, subscribeToPlayerActions } satisfies OutletContext} />
      </main>
    </>
  );
}
