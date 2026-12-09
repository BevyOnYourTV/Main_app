import { ControllerLayoutView } from '../components/ControllerLayoutView'
import { useOutletContext } from 'react-router'
import type { outletContextType } from '../App'
import type { ActionValue, ControllerLayout } from '@platform/sdk'
import DebugConsole from '../debug/DebugConsole.tsx'


export default function LobbyPage() {
  const { connector } = useOutletContext<outletContextType>();

  const controllerLayout: ControllerLayout = {
    components: [
      {
        id: 'dpad1',
        kind: 'dpad',
        label: 'D-Pad 1',
      },
      {
        id: 'confirmButton',
        kind: 'button',
        label: 'confirm',
      },
    ],
  }

  function handleAction (componentId : string, value : ActionValue) {
    console.log('Action from component', componentId, 'with value', value);

    if (value.kind === 'dpad' && value.direction) {
      if (value.direction === "none") { return }
      connector.current?.sendEvent('controller:command', { command: value.direction });
    } else if (value.kind === 'button' && value.pressed) {
      connector.current?.sendEvent('controller:command', { command: "confirm" });
    }
  }

  return (
    <>
      <ControllerLayoutView
        layout={controllerLayout}
        onAction= { handleAction }
      />
      {import.meta.env.DEV && <DebugConsole />}
    </>
  );
}
