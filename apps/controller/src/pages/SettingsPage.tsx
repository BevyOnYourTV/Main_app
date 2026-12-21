import { Link, useOutletContext } from 'react-router'
import type { OutletContext } from '../App'

export default function SettingsPage() {
  const { joinedRoom } = useOutletContext<OutletContext>()
  return (
    <section className="grid gap-4 text-center">
      <h1 className="text-2xl font-bold">Controller settings</h1>
      {joinedRoom ? (
        <p>Room {joinedRoom}</p>
      ) : (
        <Link className="rounded-lg bg-gray-800 px-4 py-3" to="/join">Join a room</Link>
      )}
    </section>
  )
}
