import { navigateByDirection } from '@noriginmedia/norigin-spatial-navigation-core'
import { useEffect } from 'react'
import { useNavigate } from 'react-router'
import { useSdk } from '../../shared/provider/sdk-context'

const directionalCommands = new Set(['up', 'down', 'left', 'right'])

export function ConsoleRemoteNavigation() {
  const { lastScreenCommand } = useSdk()
  const navigate = useNavigate()

  useEffect(() => {
    if (!lastScreenCommand) {
      return
    }

    const { command } = lastScreenCommand

    if (directionalCommands.has(command)) {
      void navigateByDirection(command)
      return
    }

    if (command === 'confirm') {
      window.dispatchEvent(
        new KeyboardEvent('keydown', { code: 'Enter', key: 'Enter' }),
      )
      window.dispatchEvent(
        new KeyboardEvent('keyup', { code: 'Enter', key: 'Enter' }),
      )
      return
    }

    navigate(-1)
  }, [lastScreenCommand, navigate])

  return null
}
