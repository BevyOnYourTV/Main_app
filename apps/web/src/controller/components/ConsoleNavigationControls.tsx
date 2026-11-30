import type { ScreenCommand } from '../../shared/provider/sdk-context'
import { ControllerButton } from './ControllerButton'
import { ControllerDpad } from './ControllerDpad'

type ConsoleNavigationControlsProps = {
  onCommand: (command: ScreenCommand) => void
}

export function ConsoleNavigationControls({
  onCommand,
}: ConsoleNavigationControlsProps) {
  return (
    <section
      aria-label="Console navigation controls"
      className="grid w-full max-w-lg gap-6"
    >
      <ControllerDpad
        label="Navigate console"
        onChange={(direction) => {
          if (direction !== 'none') {
            onCommand(direction)
          }
        }}
      />
      <div className="grid grid-cols-2 gap-4">
        <ControllerButton
          label="Back"
          onChange={(pressed) => pressed && onCommand('back')}
        />
        <ControllerButton
          label="OK"
          onChange={(pressed) => pressed && onCommand('confirm')}
        />
      </div>
    </section>
  )
}
