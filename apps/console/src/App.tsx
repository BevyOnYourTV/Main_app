import { Outlet } from 'react-router';
import Navbar from './components/NavBar/NavBar';
import { createSpatialNavigation } from '@platform/spatial-navigation'
import { useEffect, useRef, useState } from 'react';
import { init_connector } from '@platform/server-connector';

export type outletContextType = {
  roomCode: string | null;
};

export default function App() {
  const [roomCode, setRoomCode] = useState<string | null>(null);


  useEffect(() => {
    const screen = document.getElementById('root') as HTMLElement
    const navigation = createSpatialNavigation(screen)
    
    return () => {
      navigation.destroy()
    }
  }, [])

  useEffect(() => {
    function onRoomCodeChange(newRoomCode: string | null) {
      setRoomCode(newRoomCode);
    }

    const { connect, closeConnection } = init_connector(onRoomCodeChange)
    connect('console')

    return () => {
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
