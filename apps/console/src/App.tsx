import { Outlet } from 'react-router';
import Navbar from './components/NavBar/NavBar';
import { createSpatialNavigation, type SpatialNavigation } from '@platform/spatial-navigation'
import { useEffect, useRef, useState } from 'react';
import { init_connector } from '@platform/server-connector';
import { handleNavigation } from './handlers/navigationHandler';

export type outletContextType = {
  roomCode: string | null;
};

export default function App() {
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const navigation = useRef<SpatialNavigation>(null)

  useEffect(() => {
    const screen = document.getElementById('root') as HTMLElement
    navigation.current = createSpatialNavigation(screen)
    
    return () => {
      navigation.current?.destroy()
    }
  }, [])

  

  useEffect(() => {
    function onRoomCodeChange(newRoomCode: string | null) {
      setRoomCode(newRoomCode);
    }

    const { connect, closeConnection, on } = init_connector(onRoomCodeChange, true);
    
    const unsubSC = on('screen:command', (payload) => {
      navigation.current && handleNavigation(navigation.current, payload);
    });
    
    connect('console')

    return () => {
      unsubSC();
      closeConnection()
    }
  }, [])

  return (
    <>
      <Navbar />
      <main id="main-content" className="console-content">
        <Outlet context={{ roomCode }} />
      </main>
    </>
  );
}
