import {
  requestMotionPermission,
  startMotionInput,
  type MotionInput,
  type Tilt,
} from '@platform/sdk'
import { useEffect, useRef, useState } from 'react'
import { ControllerDpad } from './ControllerDpad'
import { Button } from './ui/Button'

type ControllerMotionProps = {
  label: string
  onChange: (tilt: Tilt) => void
}

/** Time to wait for a first sensor reading before falling back to the arrows. */
const FIRST_READING_TIMEOUT_MS = 1000

const LEVEL: Tilt = { x: 0, y: 0 }

const ARROW_TILTS = {
  up: { x: 0, y: 1 },
  down: { x: 0, y: -1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
  none: LEVEL,
} as const

/**
 * Sends the phone's tilt. Arrows are shown until the player turns tilt on, and
 * come back when the phone has no usable motion sensor or the player refuses it.
 */
export function ControllerMotion({ label, onChange }: ControllerMotionProps) {
  const input = useRef<MotionInput | null>(null)
  const [isTilting, setIsTilting] = useState(false)
  const [notice, setNotice] = useState('')

  const stopTilt = (message: string) => {
    input.current?.stop()
    input.current = null
    setIsTilting(false)
    setNotice(message)
    onChange(LEVEL)
  }

  useEffect(() => () => input.current?.stop(), [])

  // Must run inside the tap: iOS only shows the permission prompt then.
  const startTilt = async () => {
    const permission = await requestMotionPermission(window)
    if (permission !== 'granted') {
      setNotice('Tilt is not available on this phone. Use the arrows.')
      return
    }
    let hasReading = false
    input.current = startMotionInput({
      source: window,
      onTilt: (tilt) => {
        hasReading = true
        onChange(tilt)
      },
    })
    setIsTilting(true)
    setNotice('Hold the phone level, then tilt it.')
    setTimeout(() => {
      if (!hasReading && input.current) {
        stopTilt('No motion sensor found. Use the arrows.')
      }
    }, FIRST_READING_TIMEOUT_MS)
  }

  return (
    <div aria-label={label} className="grid gap-2" role="group">
      {isTilting ? (
        <div className="grid grid-cols-2 gap-2">
          <Button onClick={() => input.current?.calibrate()} type="button">
            Recenter
          </Button>
          <Button onClick={() => stopTilt('')} type="button">
            Use arrows
          </Button>
        </div>
      ) : (
        <>
          <ControllerDpad
            label={label}
            onChange={(direction) => onChange(ARROW_TILTS[direction])}
          />
          <Button onClick={() => void startTilt()} type="button">
            Use tilt
          </Button>
        </>
      )}
      <p aria-live="polite" className="text-sm">
        {notice}
      </p>
    </div>
  )
}
