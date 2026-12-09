import type { Dispatch, SetStateAction } from 'react'
import type { Connector, ServerEventPayloads } from '@platform/server-connector'

export type LobbyState = ServerEventPayloads['room:state']

export function subscribeToLobbyEvents(
  connection: Connector,
  setLobby: Dispatch<SetStateAction<LobbyState | null>>,
) {
  const unsubscribeState = connection.on('room:state', setLobby)
  const unsubscribeJoined = connection.on('player:joined', ({ player }) => {
    setLobby((lobby) => {
      if (!lobby || lobby.players.some(({ id }) => id === player.id)) return lobby // guard against double join
      return { ...lobby, players: [...lobby.players, player] }
    })
  })
  const unsubscribeLeft = connection.on('player:left', ({ playerId }) => {
    setLobby((lobby) => {
      if (!lobby) return lobby
      return {
        ...lobby,
        players: lobby.players.filter(({ id }) => id !== playerId),
        masterControllerId: lobby.masterControllerId === playerId ? null : lobby.masterControllerId,
      }
    })
  })

  return () => {
    unsubscribeState()
    unsubscribeJoined()
    unsubscribeLeft()
  }
}
