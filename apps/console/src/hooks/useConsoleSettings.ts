import { useLayoutEffect } from 'react'
import { gameAccessibilitySettingsSchema } from '@platform/sdk'
import { useLocalSettings } from '../../../shared/useLocalSettings'

export function useConsoleSettings() {
  const preferences = useLocalSettings('airconsole.console.settings', gameAccessibilitySettingsSchema)
  const { textSize, colorBlindMode, disableFlashing } = preferences.settings

  useLayoutEffect(() => {
    const root = document.documentElement
    root.dataset.textSize = textSize
    root.classList.toggle('color-blind-mode', colorBlindMode)
    root.classList.toggle('disable-flashing', disableFlashing)
    return () => {
      delete root.dataset.textSize
      root.classList.remove('color-blind-mode', 'disable-flashing')
    }
  }, [textSize, colorBlindMode, disableFlashing])

  return preferences
}
