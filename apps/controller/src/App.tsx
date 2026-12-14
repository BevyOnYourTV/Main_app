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


  useEffect(() => {
    connector.current ??= init_connector(
      setJoinedRoom,
      import.meta.env.DEV,
      import.meta.env.DEV ? '/realtime' : undefined,
    );
    const connection = connector.current;
    const unsubscribe = connection.on('host:changed', (payload) => console.log(payload));
    const unsubLayoutChange = connection.on('game:layout', (payload) => setLayout(payload.layout));
    const unsubRoomState = connection.on('room:state', (payload) => setRoomStatus(payload.status));

    connection.connect('controller');

    return () => {
      unsubscribe();
      unsubLayoutChange();
      unsubRoomState();
      connection.closeConnection();
    };
  }, []);

  return (
    <>
      <main id="main-content" className="controller-content">
        <Outlet context={{ connector, joinedRoom, layout, roomStatus } satisfies OutletContext} />
      </main>
    </>
  );
}
