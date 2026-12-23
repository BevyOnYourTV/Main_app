import { Link, useOutletContext } from 'react-router'
import type { OutletContext } from '../App'

const colorModes = [
  ['off', 'Off'],
  ['protanopia', 'Protanopia'],
  ['deuteranopia', 'Deuteranopia'],
  ['tritanopia', 'Tritanopia'],
] as const

const toggles = [
  ['respectSystemTextSize', 'Use phone text size and zoom settings'],
  ['disableVibration', 'Disable vibration'],
  ['alternativeTouchControls', 'Use touch controls instead of motion'],
] as const

export default function SettingsPage() {
  const { joinedRoom, settings, updateSetting } = useOutletContext<OutletContext>()
  return (
    <section className="grid w-full max-w-md gap-4 text-center">
      <h1 className="text-2xl font-bold">Controller settings</h1>
      <div className="divide-y divide-slate-700 rounded-xl bg-[#10151e] px-4 text-left">
        <label className="grid gap-2 py-4">
          Color blindness mode
          <select
            className="min-h-12 w-full rounded-lg border border-slate-500 bg-gray-800 px-3"
            value={settings.colorBlindMode}
            onChange={event => {
              const mode = colorModes.find(([value]) => value === event.currentTarget.value)
              if (mode) updateSetting('colorBlindMode', mode[0])
            }}
          >
            {colorModes.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        {toggles.map(([key, label]) => (
          <label key={key} className="flex min-h-14 cursor-pointer items-center justify-between gap-4 py-4">
            {label}
            <input
              type="checkbox"
              className="size-6 shrink-0"
              checked={settings[key]}
              onChange={event => {
                const checked = event.currentTarget.checked
                updateSetting(key, checked)
                if (key === 'disableVibration' && checked) navigator.vibrate?.(0)
              }}
            />
          </label>
        ))}
      </div>
      {joinedRoom ? (
        <p>Room {joinedRoom}</p>
      ) : (
        <Link className="rounded-lg bg-gray-800 px-4 py-3" to="/join">Join a room</Link>
      )}
    </section>
  )
}
