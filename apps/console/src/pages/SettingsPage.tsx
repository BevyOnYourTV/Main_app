import { useState } from 'react'
import SlideToggle from '../components/SlideToggle/SlideToggle'

function Setting({ label, options }: { label: string, options: string[] }) {
  const [selected, setSelected] = useState(options[0])

  return (
    <div className="setting-row" role="group" aria-label={label}>
      <span>{label}</span>
      <div className="setting-options">
        {options.map(option => (
          <button
            key={option}
            type="button"
            aria-pressed={selected === option}
            onClick={() => setSelected(option)}
          >
            {option}
          </button>
        ))}
      </div>
    </div>
  )
}

function ToggleSetting({ label }: { label: string }) {
  return (
    <div className="setting-row">
      <SlideToggle label={label} />
    </div>
  )
}

export default function SettingsPage() {
  return (
    <section className="console-settings">
      <title>Settings | AirConsole</title>
      <h1 className="console-heading">Console settings</h1>
      <Setting label="Color blindness mode" options={['Off', 'Protanopia', 'Deuteranopia', 'Tritanopia']} />
      <Setting label="Text size" options={['Default', 'Large', 'Extra large']} />
      <ToggleSetting label="Slow down gameplay" />
      <ToggleSetting label="Show captions for important sounds" />
      <ToggleSetting label="Disable flashing effects" />
      <ToggleSetting label="Fullscreen" />
    </section>
  )
}
