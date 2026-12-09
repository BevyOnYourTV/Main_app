import { Outlet } from 'react-router';
import Navbar from './components/NavBar/NavBar';
import { createSpatialNavigation, type SpatialNavigation, type Direction } from '@platform/spatial-navigation'
import { useEffect, useRef, useState } from 'react';
import { init_connector } from '@platform/server-connector';

export type outletContextType = {
  roomCode: string | null;
};

type ScreenCommandPayload = { controllerId: string, command: ScreenCommand }
type ScreenCommand = Direction | 'confirm' | 'back'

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

  function handleEvents(event: string, payload: unknown) {
    if (event === "screen:command") {
      handleNavigation(payload as ScreenCommandPayload)
    }
  }

  function handleNavigation(payload: ScreenCommandPayload) {
    if (!payload.command) { return }

    switch (payload.command) {
      case 'up':
      case 'down':
      case 'left':
      case 'right':
        navigation.current?.move(payload.command);
        break;

      case 'confirm':
        navigation.current?.confirm();
        break;

      case 'back':
        navigation.current?.goBack();
        break;
    }
  }

  useEffect(() => {
    function onRoomCodeChange(newRoomCode: string | null) {
      setRoomCode(newRoomCode);
    }

    const { connect, closeConnection } = init_connector(onRoomCodeChange, true, undefined, handleEvents);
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
