import { useLayoutEffect } from 'react'
import { controllerSettingsSchema } from '@platform/sdk'
import { useLocalSettings } from '../../../shared/useLocalSettings'

export function useControllerSettings() {
  const preferences = useLocalSettings('airconsole.controller.settings', controllerSettingsSchema)
  const { respectSystemTextSize, colorBlindMode } = preferences.settings

  useLayoutEffect(() => {
    const root = document.documentElement
    root.dataset.colorMode = colorBlindMode
    root.classList.toggle('fixed-text-size', !respectSystemTextSize)
    return () => {
      delete root.dataset.colorMode
      root.classList.remove('fixed-text-size')
    }
  }, [respectSystemTextSize, colorBlindMode])

  return preferences
}
