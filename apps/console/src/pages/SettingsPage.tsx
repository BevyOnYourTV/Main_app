import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router'
import type { OutletContext } from '../App'
import SlideToggle from '../components/SlideToggle/SlideToggle'

const textSizes = [
  ['default', 'Default'],
  ['large', 'Large'],
  ['extra-large', 'Extra large'],
] as const

const toggles = [
  ['colorBlindMode', 'Color blindness mode'],
  ['slowGameplay', 'Slow down gameplay'],
  ['captions', 'Show captions for important sounds'],
  ['disableFlashing', 'Disable flashing effects'],
] as const

type TextSize = OutletContext['settings']['textSize']

function OptionRow({ selected, onChange }: { selected: TextSize, onChange: (size: TextSize) => void }) {
  return (
    <div className="setting-row" role="group" aria-label="Text size">
      <span>Text size</span>
      <div className="setting-options">
        {textSizes.map(([size, label]) => (
          <button
            key={size}
            type="button"
            aria-pressed={selected === size}
            onClick={() => onChange(size)}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  )
}

function FullscreenSetting() {
  const [active, setActive] = useState(() => Boolean(document.fullscreenElement))
  const [error, setError] = useState('')

  useEffect(() => {
    const sync = () => {
      setActive(Boolean(document.fullscreenElement))
      setError('')
    }
    document.addEventListener('fullscreenchange', sync)
    return () => document.removeEventListener('fullscreenchange', sync)
  }, [])

  async function changeFullscreen(enabled: boolean) {
    const needsLocalInput = enabled && navigator.userActivation?.isActive === false
    try {
      if (enabled) await document.documentElement.requestFullscreen()
      else await document.exitFullscreen()
    } catch {
      setError(needsLocalInput
        ? 'To enter fullscreen, use the mouse or keyboard on the console. You can’t turn it on from your phone.'
        : 'Fullscreen unavailable. Try using the browser’s fullscreen control on this screen.')
    }
  }

  return (
    <div className="setting-row">
      <SlideToggle label="Fullscreen" checked={active} onChange={changeFullscreen} />
      {error && <p role="status">{error}</p>}
    </div>
  )
}

export default function SettingsPage() {
  const { settings, updateSetting } = useOutletContext<OutletContext>()
  return (
    <section className="console-settings">
      <title>Settings | AirConsole</title>
      <h1 className="console-heading">Console settings</h1>
      <OptionRow selected={settings.textSize} onChange={size => updateSetting('textSize', size)} />
      {toggles.map(([key, label]) => (
        <div className="setting-row" key={key}>
          <SlideToggle label={label} checked={settings[key]} onChange={value => updateSetting(key, value)} />
        </div>
      ))}
      <FullscreenSetting />
    </section>
  )
}
