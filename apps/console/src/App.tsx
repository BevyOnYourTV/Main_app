import { Outlet } from 'react-router';
import Navbar from './components/NavBar/NavBar';
import { createSpatialNavigation, type SpatialNavigation } from '@platform/spatial-navigation'
import { useEffect, useRef, useState } from 'react';
import { init_connector, type Connector } from '@platform/server-connector';
import { gameLibrary } from './handlers/gameLibraryHandler';
import { subscribeToLobbyEvents, type LobbyState } from './handlers/lobbyHandler';
import { handleNavigation } from './handlers/navigationHandler';
import { type ConsoleActions, createConsoleActions } from './handlers/consoleActions';

export type OutletContext = {
  games: typeof gameLibrary
  lobby: LobbyState | null
  actions: ConsoleActions
}

export default function App() {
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

  const actions = createConsoleActions((event, payload) => {
    connector.current?.sendEvent(event, payload)
  })

  return (
    <>
      <Navbar />
      <main id="main-content" className="console-content">
        <Outlet context={{ games: gameLibrary, lobby, actions } satisfies OutletContext} />
      </main>
    </>
  );
}
