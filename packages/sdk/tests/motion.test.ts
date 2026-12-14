import { describe, expect, it, vi } from 'vitest'
import {
  MOTION_FULL_TILT_DEGREES,
  requestMotionPermission,
  startMotionInput,
  tiltFrom,
  vibrate,
  type OrientationReading,
} from '../src'

function fakeSource() {
  let listener: ((event: OrientationReading) => void) | null = null
  return {
    addEventListener: (_type: 'deviceorientation', next: (event: OrientationReading) => void) => {
      listener = next
    },
    removeEventListener: () => {
      listener = null
    },
    emit: (beta: number | null, gamma: number | null) => listener?.({ beta, gamma }),
    isListening: () => listener !== null,
  }
}

function setup() {
  const source = fakeSource()
  const onTilt = vi.fn()
  let time = 0
  const input = startMotionInput({ source, onTilt, now: () => time })
  return { input, onTilt, source, tick: (ms: number) => (time += ms) }
}

describe('tiltFrom', () => {
  const level = { beta: 30, gamma: 0 }

  it('reads right and forward as positive', () => {
    expect(tiltFrom({ beta: 30 - MOTION_FULL_TILT_DEGREES / 2, gamma: MOTION_FULL_TILT_DEGREES / 2 }, level))
      .toEqual({ x: 0.5, y: 0.5 })
  })

  it('clamps strong tilts to the unit range without negative zero', () => {
    const tilt = tiltFrom({ beta: 170, gamma: -90 }, level)
    expect(tilt).toEqual({ x: -1, y: -1 })
    expect(Object.is(tiltFrom(level, level).x, 0)).toBe(true)
  })
})

describe('startMotionInput', () => {
  it('takes the first reading as level', () => {
    const { onTilt, source } = setup()

    source.emit(30, 10)

    expect(onTilt).toHaveBeenCalledWith({ x: 0, y: 0 })
  })

  it('skips readings without angles', () => {
    const { onTilt, source } = setup()

    source.emit(null, null)

    expect(onTilt).not.toHaveBeenCalled()
  })

  it('sends at most one changed tilt per interval', () => {
    const { onTilt, source, tick } = setup()
    source.emit(0, 0)
    source.emit(0, 9)
    tick(50)
    source.emit(0, 9)
    tick(50)
    source.emit(0, 9)

    expect(onTilt.mock.calls).toEqual([[{ x: 0, y: 0 }], [{ x: 0.2, y: 0 }]])
  })

  it('recalibrates on the next reading', () => {
    const { input, onTilt, source, tick } = setup()
    source.emit(0, 0)
    tick(100)
    source.emit(0, 20)

    input.calibrate()
    source.emit(0, 20)

    expect(onTilt).toHaveBeenLastCalledWith({ x: 0, y: 0 })
  })

  it('stops listening', () => {
    const { input, source } = setup()

    input.stop()

    expect(source.isListening()).toBe(false)
  })
})

describe('requestMotionPermission', () => {
  it('is unsupported without the API', async () => {
    expect(await requestMotionPermission({})).toBe('unsupported')
  })

  it('is granted when the browser does not ask', async () => {
    expect(await requestMotionPermission({ DeviceOrientationEvent: {} })).toBe('granted')
  })

  it.each([
    ['granted', () => Promise.resolve('granted')],
    ['denied', () => Promise.resolve('denied')],
    ['denied', () => Promise.reject(new Error('not in a tap'))],
  ])('is %s after asking', async (expected, requestPermission) => {
    expect(await requestMotionPermission({ DeviceOrientationEvent: { requestPermission } })).toBe(expected)
  })
})

describe('vibrate', () => {
  it('plays the pattern when the phone can vibrate', () => {
    const host = { vibrate: vi.fn(() => true) }

    expect(vibrate(host, [100, 50, 100])).toBe(true)
    expect(host.vibrate).toHaveBeenCalledWith([100, 50, 100])
  })

  it('reports a phone that cannot vibrate', () => {
    expect(vibrate({}, [100])).toBe(false)
    expect(vibrate({ vibrate: () => { throw new Error('blocked') } }, [100])).toBe(false)
  })
})
