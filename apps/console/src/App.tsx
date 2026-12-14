import { Outlet } from 'react-router';
import Navbar from './components/NavBar/NavBar';
import { createSpatialNavigation, type SpatialNavigation } from '@platform/spatial-navigation'
import { useEffect, useRef, useState } from 'react';
import { init_connector, type Connector } from '@platform/server-connector';
import { gameLibrary } from './handlers/gameLibraryHandler';
import { subscribeToLobbyEvents, type LobbyState } from './handlers/lobbyHandler';
import { handleNavigation } from './handlers/navigationHandler';

export type outletContextType = {
  games: typeof gameLibrary;
  lobby: LobbyState | null;
  kickPlayer: (playerId: string) => void;
};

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

  function kickPlayer(playerId: string) {
    connector.current?.sendEvent('room:kick', { playerId });
  }

  return (
    <>
      <Navbar />
      <main id="main-content" className="console-content">
        <Outlet context={{ games: gameLibrary, lobby, kickPlayer } satisfies outletContextType} />
      </main>
    </>
  );
}
