import { z } from 'zod'

export const gameAccessibilitySettingsSchema = z.object({
  colorBlindMode: z.boolean().default(false),
  textSize: z.enum(['default', 'large', 'extra-large']).default('default'),
  slowGameplay: z.boolean().default(false),
  captions: z.boolean().default(false),
  disableFlashing: z.boolean().default(false),
})

export const controllerSettingsSchema = z.object({
  colorBlindMode: z.enum(['off', 'protanopia', 'deuteranopia', 'tritanopia']).default('off'),
  respectSystemTextSize: z.boolean().default(true),
  disableVibration: z.boolean().default(false),
  alternativeTouchControls: z.boolean().default(false),
})

export type GameAccessibilitySettings = z.infer<typeof gameAccessibilitySettingsSchema>
export type ControllerSettings = z.infer<typeof controllerSettingsSchema>
