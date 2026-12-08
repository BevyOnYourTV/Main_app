import { Outlet } from 'react-router';
import type { Connector } from '@platform/server-connector';
import { useEffect, useRef } from 'react';


export type outletContextType = {
  connector: React.RefObject<Connector | null>;
};

export default function App() {
  const connector = useRef<Connector | null>(null);

  useEffect(() => {
    return () => {
      connector.current?.closeConnection();
    };
  }, []);

  return (
    <>
      <main id="main-content" className="controller-content">
        <Outlet context={{ connector }}/>
      </main>
    </>
  );
}
