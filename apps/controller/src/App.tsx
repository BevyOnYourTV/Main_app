import { Outlet } from 'react-router';
import { init_connector, type Connector } from '@platform/server-connector';
import { useEffect, useRef, useState } from 'react';
import { type ControllerLayout } from '@platform/sdk'


type RoomStatus = "waiting" | "playing" | "paused" | "finished";

export type OutletContext = {
  connector: React.RefObject<Connector | null>;
  joinedRoom: string | null;
  layout: ControllerLayout | null;
  roomStatus: RoomStatus | null;
};

export default function App() {
  const connector = useRef<Connector | null>(null);
  const [joinedRoom, setJoinedRoom] = useState<string | null>(null);
  const [layout, setLayout] = useState<ControllerLayout | null>(null);
  const [roomStatus, setRoomStatus] = useState<RoomStatus | null>(null);
  const [isMaster, setIsMaster] = useState(false);


  useEffect(() => {
    connector.current ??= init_connector(
      setJoinedRoom,
      import.meta.env.DEV,
      import.meta.env.DEV ? '/realtime' : undefined,
    );
    const connection = connector.current;
    const unsubscribe = connection.on('host:changed', (payload) => console.log(payload));
    const unsubLayoutChange = connection.on('game:layout', (payload) => setLayout(payload.layout));
    // A resumed session skips room:joined and restores the player ID in session:ready.
    let playerId: string | undefined;
    const unsubReady = connection.on('session:ready', (payload) => {
      playerId = payload.playerId;
      setIsMaster(false);
    });
    const unsubJoined = connection.on('room:joined', (payload) => {
      playerId = payload.playerId;
    });
    const unsubRoomState = connection.on('room:state', (payload) => {
      setRoomStatus(payload.status);
      setIsMaster(playerId === payload.masterControllerId);
    });

    connection.connect('controller');

    return () => {
      unsubscribe();
      unsubLayoutChange();
      unsubReady();
      unsubJoined();
      unsubRoomState();
      connection.closeConnection();
    };
  }, []);

  const visibleLayout = roomStatus === 'playing' || isMaster ? layout : null;
  return (
    <>
      <main id="main-content" className="controller-content">
        <Outlet context={{ connector, joinedRoom, layout: visibleLayout, roomStatus } satisfies OutletContext} />
      </main>
    </>
  );
}
