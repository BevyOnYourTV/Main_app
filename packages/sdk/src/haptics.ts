import type { VibrationPattern } from './protocol.ts'

/** What `vibrate` needs from `navigator`. */
export type VibrationHost = {
  vibrate?: (pattern: number[]) => boolean
}

/**
 * Plays a vibration pattern when the phone can vibrate. Returns `false` when it
 * cannot (iOS Safari, desktops, or vibration blocked), so the caller can show a
 * visual cue instead.
 */
export function vibrate(host: VibrationHost, pattern: VibrationPattern): boolean {
  if (typeof host.vibrate !== 'function') return false
  try {
    return host.vibrate([...pattern])
  } catch {
    return false
  }
}
