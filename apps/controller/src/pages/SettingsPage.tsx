import { Link, useOutletContext } from 'react-router'
import type { OutletContext } from '../App'

export default function SettingsPage() {
  const { joinedRoom } = useOutletContext<OutletContext>()
  return (
    <section className="grid w-full max-w-md gap-4 text-center">
      <h1 className="text-2xl font-bold">Controller settings</h1>
      <div className="divide-y divide-slate-700 rounded-xl bg-[#10151e] px-4 text-left">
        <label className="grid gap-2 py-4">
          Color blindness mode
          <select className="min-h-12 w-full rounded-lg border border-slate-500 bg-gray-800 px-3">
            <option>Off</option>
            <option>Protanopia</option>
            <option>Deuteranopia</option>
            <option>Tritanopia</option>
          </select>
        </label>
        {[
          { label: 'Use phone text size and zoom settings', defaultChecked: true },
          { label: 'Disable vibration', defaultChecked: false },
          { label: 'Use touch controls instead of motion', defaultChecked: false },
        ].map(({ label, defaultChecked }) => (
          <label key={label} className="flex min-h-14 cursor-pointer items-center justify-between gap-4 py-4">
            {label}
            <input type="checkbox" className="size-6 shrink-0" defaultChecked={defaultChecked} />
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
