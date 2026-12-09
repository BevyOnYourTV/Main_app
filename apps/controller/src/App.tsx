import { Outlet } from 'react-router';
import { init_connector, type Connector } from '@platform/server-connector';
import { useEffect, useRef, useState } from 'react';

export type outletContextType = {
  connector: React.RefObject<Connector | null>;
  joinedRoom: string | null;
};

export default function App() {
  const connector = useRef<Connector | null>(null);
  const [joinedRoom, setJoinedRoom] = useState<string | null>(null);


  useEffect(() => {
    connector.current ??= init_connector(
      setJoinedRoom,
      import.meta.env.DEV,
      import.meta.env.DEV ? '/realtime' : undefined,
    );
    const connection = connector.current;
    const unsubscribe = connection.on('host:changed', (payload) => console.log(payload));
    connection.connect('controller');

    return () => {
      unsubscribe();
      connection.closeConnection();
    };
  }, []);

  return (
    <>
      <main id="main-content" className="controller-content">
        <Outlet context={{ connector, joinedRoom } satisfies outletContextType} />
      </main>
    </>
  );
}
