import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { io } from 'socket.io-client'
import {
  SdkContext,
  type DeviceType,
  type Envelope,
  type RealtimeSocket,
  type RoomJoined,
  type RoomState,
  type ScreenCommand,
  type ScreenCommandMessage,
  type SdkContextType,
  type ServerError,
} from './sdk-context'

const realtimeUrl =
  import.meta.env.VITE_REALTIME_SERVER_URL ?? 'http://localhost:3000/realtime'
const defaultSocket = io(realtimeUrl, { autoConnect: false })

type SdkProps = {
  children: ReactNode
  deviceType: DeviceType
  socketClient?: RealtimeSocket
}

const envelope = <T,>(payload: T): Envelope<T> => ({
  v: 0.2,
  timestamp: Date.now(),
  payload,
})

export function SdkProvider({
  children,
  deviceType,
  socketClient = defaultSocket,
}: SdkProps) {
  const [connectionStatus, setConnectionStatus] =
    useState<SdkContextType['connectionStatus']>('connecting')
  const [error, setError] = useState<ServerError | null>(null)
  const [lastScreenCommand, setLastScreenCommand] =
    useState<ScreenCommandMessage | null>(null)
  const [masterControllerId, setMasterControllerId] = useState<string | null>(
    null,
  )
  const [playerId, setPlayerId] = useState<string | null>(null)
  const [roomCode, setRoomCode] = useState<string | null>(null)
  const [roomState, setRoomState] = useState<RoomState | null>(null)

  useEffect(() => {
    const handleConnect = () => {
      setConnectionStatus('connecting')
      socketClient.emit('session:hello', envelope({ role: deviceType }))
    }
    const handleDisconnect = () => setConnectionStatus('disconnected')
    const handleSessionReady = ({
      payload,
    }: Envelope<{ sessionToken: string }>) => {
      sessionStorage.setItem('sessionToken', payload.sessionToken)
      setConnectionStatus('ready')

      if (deviceType === 'console') {
        socketClient.emit('room:create', envelope({}))
      }
    }
    const handleRoomCreated = ({
      payload,
    }: Envelope<{ roomCode: string; hostId: string }>) => {
      setRoomCode(payload.roomCode)
    }
    const handleRoomJoined = ({
      payload,
    }: Envelope<RoomJoined>) => {
      setPlayerId(payload.playerId)
      setRoomCode(payload.roomCode)
      setMasterControllerId(payload.masterControllerId)
      setError(null)
    }
    const handleRoomState = ({ payload }: Envelope<RoomState>) => {
      setRoomCode(payload.roomCode)
      setRoomState(payload)
      setMasterControllerId(payload.masterControllerId)
    }
    const handleScreenCommand = ({
      payload,
    }: Envelope<ScreenCommandMessage>) => {
      setLastScreenCommand(payload)
    }
    const handleError = ({ payload }: Envelope<ServerError>) => {
      setError(payload)
    }

    socketClient.on('connect', handleConnect)
    socketClient.on('disconnect', handleDisconnect)
    socketClient.on('session:ready', handleSessionReady)
    socketClient.on('room:created', handleRoomCreated)
    socketClient.on('room:joined', handleRoomJoined)
    socketClient.on('room:state', handleRoomState)
    socketClient.on('screen:command', handleScreenCommand)
    socketClient.on('error', handleError)
    socketClient.connect()

    return () => {
      socketClient.off('connect', handleConnect)
      socketClient.off('disconnect', handleDisconnect)
      socketClient.off('session:ready', handleSessionReady)
      socketClient.off('room:created', handleRoomCreated)
      socketClient.off('room:joined', handleRoomJoined)
      socketClient.off('room:state', handleRoomState)
      socketClient.off('screen:command', handleScreenCommand)
      socketClient.off('error', handleError)
      socketClient.disconnect()
    }
  }, [deviceType, socketClient])

  const joinRoom = useCallback(
    (nextRoomCode: string, nickname: string) => {
      setError(null)
      socketClient.emit(
        'room:join',
        envelope({ roomCode: nextRoomCode, nickname }),
      )
    },
    [socketClient],
  )

  const sendScreenCommand = useCallback(
    (command: ScreenCommand) => {
      socketClient.emit('controller:command', envelope({ command }))
    },
    [socketClient],
  )

  const value = useMemo(
    () => ({
      connectionStatus,
      error,
      joinRoom,
      lastScreenCommand,
      masterControllerId,
      playerId,
      roomCode,
      roomState,
      sendScreenCommand,
    }),
    [
      connectionStatus,
      error,
      joinRoom,
      lastScreenCommand,
      masterControllerId,
      playerId,
      roomCode,
      roomState,
      sendScreenCommand,
    ],
  )

  return <SdkContext.Provider value={value}>{children}</SdkContext.Provider>
}
