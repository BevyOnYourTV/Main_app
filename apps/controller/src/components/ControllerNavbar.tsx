import { ArrowLeft, Pause, Play, Settings } from 'lucide-react'
import { Link, useMatch } from 'react-router'
import type { OutletContext } from '../App'

type Props = {
  status: OutletContext['roomStatus']
  isMaster: boolean
  onControl: (action: 'pause' | 'resume') => void
}

export function ControllerNavbar({ status, isMaster, onControl }: Props) {
  const inSettings = useMatch('/settings') !== null
  const SettingsIcon = inSettings ? ArrowLeft : Settings
  const paused = status === 'paused'
  const active = paused || status === 'playing'
  const Icon = paused ? Play : Pause

  return (
    <nav aria-label="Controller" className="controller-navbar">
      <button
        type="button"
        disabled={!active || !isMaster}
        title={active && !isMaster ? 'Only the master controller can pause or resume' : undefined}
        onClick={() => onControl(paused ? 'resume' : 'pause')}
      >
        <Icon size={20} aria-hidden="true" />
        {paused ? 'Resume' : 'Pause'}
      </button>
      <Link to={inSettings ? '/lobby' : '/settings'} replace={inSettings}>
        <SettingsIcon size={20} aria-hidden="true" />
        {inSettings ? 'Go back' : 'Settings'}
      </Link>
    </nav>
  )
}
