import './SlideToggle.css'

type SlideToggleProps = {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
}

export default function SlideToggle({ label, checked, onChange }: SlideToggleProps) {
  return (
    <button
      type="button"
      role="switch"
      className="slide-toggle"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
    >
      <span>{label}</span>
      <span className="slide-toggle-state" aria-hidden="true">
        {checked ? 'On' : 'Off'}
      </span>
    </button>
  )
}
