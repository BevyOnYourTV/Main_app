import { createContext, useContext } from 'react'
import type { Socket } from 'socket.io-client'

export type DeviceType = 'console' | 'controller'
export type ScreenCommand =
  | 'up'
  | 'down'
  | 'left'
  | 'right'
  | 'confirm'
  | 'back'

type Player = {
  id: string
  name: string
  avatar?: string
}

export type RoomState = {
  roomCode: string
  hostId: string
  masterControllerId: string | null
  players: Player[]
  status: 'waiting' | 'playing' | 'paused' | 'finished'
}

export type ServerError = {
  code: string
  message: string
}

export type ScreenCommandMessage = {
  controllerId: string
  command: ScreenCommand
}

export type RoomJoined = Omit<RoomState, 'status'> & {
  playerId: string
}

export type Envelope<T> = {
  v: 0.2
  timestamp: number
  payload: T
}

export type RealtimeSocket = Pick<
  Socket,
  'connect' | 'disconnect' | 'emit' | 'off' | 'on'
>

export type SdkContextType = {
  connectionStatus: 'connecting' | 'ready' | 'disconnected'
  error: ServerError | null
  joinRoom: (roomCode: string, nickname: string) => void
  lastScreenCommand: ScreenCommandMessage | null
  masterControllerId: string | null
  playerId: string | null
  roomCode: string | null
  roomState: RoomState | null
  sendScreenCommand: (command: ScreenCommand) => void
}

export const SdkContext = createContext<SdkContextType | undefined>(undefined)

export function useSdk() {
  const context = useContext(SdkContext)

  if (context === undefined) {
    throw new Error('useSdk must be used within an SdkProvider')
  }

  return context
}
