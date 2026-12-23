import { describe, expect, it } from 'vitest'
import { controllerSettingsSchema, gameAccessibilitySettingsSchema } from '../src'

describe('local accessibility preferences', () => {
  it('fills missing console settings and excludes browser fullscreen state', () => {
    expect(gameAccessibilitySettingsSchema.parse({ captions: true, fullscreen: true })).toEqual({
      colorBlindMode: false,
      textSize: 'default',
      slowGameplay: false,
      captions: true,
      disableFlashing: false,
    })
  })

  it('respects phone text size by default and retains saved choices', () => {
    expect(controllerSettingsSchema.parse({ colorBlindMode: 'tritanopia' })).toEqual({
      colorBlindMode: 'tritanopia',
      respectSystemTextSize: true,
      disableVibration: false,
      alternativeTouchControls: false,
    })
  })

  it('rejects invalid stored options and non-boolean toggles', () => {
    expect(gameAccessibilitySettingsSchema.safeParse({ textSize: 'huge' }).success).toBe(false)
    expect(controllerSettingsSchema.safeParse({ colorBlindMode: true }).success).toBe(false)
    expect(controllerSettingsSchema.safeParse({ disableVibration: 'false' }).success).toBe(false)
  })
})
