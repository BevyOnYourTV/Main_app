import { useState } from 'react'
import { LobbyPlayerList, type LobbyPlayer } from '../components/LobbyPlayerList/LobbyPlayerList'
import { RoomJoinDetails } from '../components/RoomJoinDetails/RoomJoinDetails'
import { useOutletContext } from 'react-router'
import type { outletContextType } from '../App.tsx'

const previewPlayers: LobbyPlayer[] = [
  { id: '1', name: 'Player 1', status: 'Connected' },
  { id: '2', name: 'Player 2', status: 'Connected' },
  { id: '3', name: 'Player 3', status: 'Connecting' },
  { id: '4', name: 'Player 4', status: 'Disconnected' },
]

export default function LobbyPage() {
  const [actionMessage, setActionMessage] = useState('')
  const { roomCode } : outletContextType = useOutletContext()


  return (
    <>
      <title>Lobby | AirConsole</title>
      <h1 className="console-heading">Player lobby</h1>
      <div className="lobby-layout">
        <div>
          <LobbyPlayerList
            players={previewPlayers}
            capacity={8}
            onAction={(action, player) => setActionMessage(`${action} pressed for ${player.name}.`)}
          />
          <p role="status">{actionMessage}</p>
        </div>
        <RoomJoinDetails roomCode={roomCode || 'XXX XXX'} />
      </div>
    </>
  )
}
