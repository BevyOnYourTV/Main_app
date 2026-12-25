import { ControllerLayoutView } from '../components/ControllerLayoutView'
import { useOutletContext } from 'react-router'
import type { OutletContext } from '../App'
import type { ActionValue, ControllerLayout, ControllerOutbound } from '@platform/sdk'
import DebugConsole from '../debug/DebugConsole.tsx'


export default function LobbyPage() {
  const { connector, layout, roomStatus, isMaster } = useOutletContext<OutletContext>();
  const emptyLayout: ControllerLayout = {components: []}

  function handleAction (componentId : string, value : ActionValue) {
    if (roomStatus !== "playing") {
      if (!isMaster) return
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
      {roomStatus === 'paused' && !isMaster ? (
        <p role="status" className="text-center text-xl font-semibold">Game paused</p>
      ) : (
        <ControllerLayoutView
          layout={layout ?? emptyLayout}
          onAction={handleAction}
        />
      )}
      {import.meta.env.DEV && <DebugConsole />}
    </>
  );
}
