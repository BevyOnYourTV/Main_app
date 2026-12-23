import { useControllerSettings } from './hooks/useControllerSettings'
import { ControllerNavbar } from './components/ControllerNavbar'
import { Outlet } from 'react-router';
import { init_connector, type Connector } from '@platform/server-connector';
import { useEffect, useRef, useState } from 'react';
import { type ControllerLayout } from '@platform/sdk'


type RoomStatus = "waiting" | "playing" | "paused" | "finished";

export type OutletContext = ReturnType<typeof useControllerSettings> & {
  connector: React.RefObject<Connector | null>;
  joinedRoom: string | null;
  layout: ControllerLayout | null;
  roomStatus: RoomStatus | null;
  isMaster: boolean;
};

export default function App() {
  const { settings, updateSetting } = useControllerSettings()
  const connector = useRef<Connector | null>(null);
  const [joinedRoom, setJoinedRoom] = useState<string | null>(null);
  const [layout, setLayout] = useState<ControllerLayout | null>(null);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [masterId, setMasterId] = useState<string | null>(null);
  const [roomStatus, setRoomStatus] = useState<RoomStatus | null>(null);


  useEffect(() => {
    connector.current ??= init_connector(
      setJoinedRoom,
      import.meta.env.DEV,
      import.meta.env.DEV ? '/realtime' : undefined,
    );
    const connection = connector.current;
    const unsubSession = connection.on('session:ready', (payload) => setPlayerId(payload.playerId ?? null));
    const unsubJoined = connection.on('room:joined', (payload) => setPlayerId(payload.playerId));
    // Discard the previous controls while the server selects the next layout.
    const clearLayout = () => setLayout(null);
    const unsubStarted = connection.on('game:started', clearLayout);
    const unsubEnded = connection.on('game:ended', clearLayout);
    const unsubPaused = connection.on('game:paused', clearLayout);
    const unsubLayoutChange = connection.on('game:layout', (payload) => setLayout(payload.layout));
    const unsubRoomState = connection.on('room:state', (payload) => {
      setRoomStatus(payload.status);
      setMasterId(payload.masterControllerId);
    });

    connection.connect('controller');

    return () => {
      unsubSession();
      unsubJoined();
      unsubStarted();
      unsubEnded();
      unsubPaused();
      unsubLayoutChange();
      unsubRoomState();
      connection.closeConnection();
    };
  }, []);

  const isMaster = playerId !== null && playerId === masterId

  return (
    <div className="controller-shell">
      {joinedRoom && (
        <ControllerNavbar
          status={roomStatus}
          isMaster={isMaster}
          onControl={(action) => connector.current?.sendEvent('controller:game-control', { action })}
        />
      )}
      <main id="main-content" className="controller-content">
        <Outlet context={{ settings, updateSetting, connector, joinedRoom, layout, roomStatus, isMaster } satisfies OutletContext} />
      </main>
    </div>
  );
}
