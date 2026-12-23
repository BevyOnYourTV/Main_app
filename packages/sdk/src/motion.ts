import type { Unsubscribe } from './transport.ts'

/** Tilt, in degrees from the calibrated position, that reads as a full -1 or 1. */
export const MOTION_FULL_TILT_DEGREES = 45

/** Most tilt readings sent per second. */
export const MOTION_MAX_RATE_HZ = 20

export type Tilt = { x: number; y: number }

/** The angles of a `deviceorientation` event, in degrees; `null` when the phone has no sensor. */
export type OrientationReading = { beta: number | null; gamma: number | null }

type Orientation = { beta: number; gamma: number }

/** The window, or anything that dispatches `deviceorientation` events. */
export type OrientationSource = {
  addEventListener: (type: 'deviceorientation', listener: (event: OrientationReading) => void) => void
  removeEventListener: (type: 'deviceorientation', listener: (event: OrientationReading) => void) => void
}

export type MotionPermission = 'granted' | 'denied' | 'unsupported'

/** What `requestMotionPermission` needs from the window. */
export type MotionEnvironment = {
  /** The browser's `DeviceOrientationEvent`; iOS adds a static `requestPermission`. */
  DeviceOrientationEvent?: unknown
}

export type MotionInputOptions = {
  source: OrientationSource
  onTilt: (tilt: Tilt) => void
  /** Clock in milliseconds; defaults to `Date.now`. */
  now?: () => number
}

export type MotionInput = {
  /** Takes the next reading as the level position. */
  calibrate: () => void
  stop: Unsubscribe
}

const toAxis = (degrees: number): number => {
  const clamped = Math.max(-1, Math.min(1, degrees / MOTION_FULL_TILT_DEGREES))
  // Two decimals are enough for a game and hide sensor noise; `+ 0` turns -0 into 0.
  return Math.round(clamped * 100) / 100 + 0
}

/** Tilt of a reading relative to the level position: right and forward are positive. */
export function tiltFrom(reading: Orientation, level: Orientation): Tilt {
  return {
    x: toAxis(reading.gamma - level.gamma),
    // beta grows when the top edge rises towards the player, so forward is the opposite.
    y: toAxis(level.beta - reading.beta),
  }
}

/**
 * Asks for the motion sensors. iOS needs this call inside a tap handler; other
 * browsers grant it without a prompt. A browser without the API is `unsupported`.
 */
export async function requestMotionPermission(
  environment: MotionEnvironment,
): Promise<MotionPermission> {
  const api = environment.DeviceOrientationEvent
  if (typeof api !== 'function' && typeof api !== 'object') return 'unsupported'
  if (api === null) return 'unsupported'
  if (!('requestPermission' in api) || typeof api.requestPermission !== 'function') {
    return 'granted'
  }
  try {
    const answer: unknown = await api.requestPermission()
    return answer === 'granted' ? 'granted' : 'denied'
  } catch {
    return 'denied'
  }
}

/**
 * Turns `deviceorientation` events into tilts between -1 and 1. The first reading
 * is the level position until `calibrate` is called; readings without angles are
 * skipped, and at most `MOTION_MAX_RATE_HZ` changed tilts are sent per second.
 */
export function startMotionInput({
  source,
  onTilt,
  now = Date.now,
}: MotionInputOptions): MotionInput {
  const interval = 1000 / MOTION_MAX_RATE_HZ
  let level: Orientation | null = null
  let lastSent: { tilt: Tilt; at: number } | null = null

  const listener = ({ beta, gamma }: OrientationReading) => {
    if (beta === null || gamma === null) return
    const reading = { beta, gamma }
    level ??= reading
    const tilt = tiltFrom(reading, level)
    const at = now()
    if (lastSent) {
      const unchanged = lastSent.tilt.x === tilt.x && lastSent.tilt.y === tilt.y
      if (unchanged || at - lastSent.at < interval) return
    }
    lastSent = { tilt, at }
    onTilt(tilt)
  }

  source.addEventListener('deviceorientation', listener)
  return {
    calibrate: () => {
      level = null
      lastSent = null
    },
    stop: () => source.removeEventListener('deviceorientation', listener),
  }
}
