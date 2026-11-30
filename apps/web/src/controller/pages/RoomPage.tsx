import { useState, type FormEvent } from 'react'
import { useParams } from 'react-router'
import { Button } from '@/components/ui/button'
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { AppShell } from '../../shared/components/AppShell'
import { useSdk } from '../../shared/provider/sdk-context'
import { ConsoleNavigationControls } from '../components/ConsoleNavigationControls'

export function RoomPage() {
  const { roomCode } = useParams<{ roomCode: string }>()
  const {
    connectionStatus,
    error,
    joinRoom,
    masterControllerId,
    playerId,
    sendScreenCommand,
  } = useSdk()
  const [nickname, setNickname] = useState('')

  if (!roomCode) {
    return <p>Room code is missing.</p>
  }

  const handleJoin = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const normalizedNickname = nickname.trim()

    if (normalizedNickname) {
      joinRoom(roomCode, normalizedNickname)
    }
  }

  const isMasterController =
    playerId !== null && playerId === masterControllerId

  return (
    <AppShell surface="Controller">
      <section
        aria-labelledby="room-heading"
        className="grid w-full max-w-lg gap-6"
      >
        <header>
          <p className="text-sm font-semibold uppercase tracking-widest text-air-muted">
            Room {roomCode.toUpperCase()}
          </p>
          <h1 id="room-heading" className="text-3xl font-bold">
            {playerId ? 'Console remote' : 'Join the console'}
          </h1>
        </header>

        {!playerId ? (
          <form onSubmit={handleJoin}>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="nickname">Player name</FieldLabel>
                <Input
                  id="nickname"
                  autoComplete="nickname"
                  className="min-h-12"
                  maxLength={32}
                  onChange={(event) => setNickname(event.target.value)}
                  required
                  value={nickname}
                />
              </Field>
              <Field>
                <Button
                  disabled={connectionStatus !== 'ready'}
                  size="lg"
                  type="submit"
                >
                  {connectionStatus === 'ready' ? 'Join room' : 'Connecting…'}
                </Button>
              </Field>
            </FieldGroup>
          </form>
        ) : isMasterController ? (
          <ConsoleNavigationControls onCommand={sendScreenCommand} />
        ) : (
          <p role="status">
            Connected. The room's first controller currently controls console
            navigation.
          </p>
        )}

        {error ? (
          <Field data-invalid>
            <FieldError>{error.message}</FieldError>
          </Field>
        ) : null}
      </section>
    </AppShell>
  )
}
