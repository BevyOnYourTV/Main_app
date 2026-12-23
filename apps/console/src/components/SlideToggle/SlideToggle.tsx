import { useState } from 'react'
import './SlideToggle.css'

export default function SlideToggle({ label }: { label: string }) {
  const [checked, setChecked] = useState(false)

  return (
    <button
      type="button"
      role="switch"
      className="slide-toggle"
      aria-checked={checked}
      onClick={() => setChecked(value => !value)}
    >
      <span>{label}</span>
      <span className="slide-toggle-state" aria-hidden="true">
        {checked ? 'On' : 'Off'}
      </span>
    </button>
  )
}
