import { LobbyPlayerList } from '../components/LobbyPlayerList/LobbyPlayerList'
import { RoomJoinDetails } from '../components/RoomJoinDetails/RoomJoinDetails'
import { useOutletContext } from 'react-router'
import type { OutletContext } from '../App.tsx'

export default function LobbyPage() {
  const { lobby, actions } = useOutletContext<OutletContext>()

  return (
    <>
      <title>Lobby | AirConsole</title>
      <h1 className="console-heading">Player lobby</h1>
      <div className="lobby-layout">
        <LobbyPlayerList
          players={lobby?.players ?? []}
          masterControllerId={lobby?.masterControllerId ?? null}
          capacity={8}
          onKick={actions.kickPlayer}
          onPromote={actions.promotePlayer}
        />
        <RoomJoinDetails roomCode={lobby?.roomCode ?? null} />
      </div>
    </>
  )
}
