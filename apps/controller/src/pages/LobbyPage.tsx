import { ControllerLayoutView } from '../components/ControllerLayoutView'
import { useOutletContext } from 'react-router'
import type { OutletContext } from '../App'
import type { ActionValue, ControllerOutbound } from '@platform/sdk'
import DebugConsole from '../debug/DebugConsole.tsx'


export default function LobbyPage() {
  const { connector, layout, roomStatus } = useOutletContext<OutletContext>();

  function handleAction (componentId : string, value : ActionValue) {
    console.log('Action from component', componentId, 'with value', value);

    if (roomStatus !== "playing") {
      if (value.kind === 'dpad' && value.direction) {
        if (value.direction === "none") { return }
        connector.current?.sendEvent('controller:command', { command: value.direction });
      } else if (value.kind === 'button' && value.pressed) {
        connector.current?.sendEvent('controller:command', { command: "confirm" });
      }
    } else {
      connector.current?.sendEvent('game:input', {
        type: 'action',
        action: { componentId, value },
      } satisfies ControllerOutbound);
    }
  }

  return (
    <>
      {layout ? (
        <ControllerLayoutView layout={layout} onAction={handleAction} />
      ) : (
        <p role="status">{roomStatus === 'paused' ? 'Game paused' : 'Waiting for controls…'}</p>
      )}
      {import.meta.env.DEV && <DebugConsole />}
    </>
  );
}
