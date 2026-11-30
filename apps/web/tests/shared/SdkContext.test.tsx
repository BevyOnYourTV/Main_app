import { act } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it } from 'vitest'
import { SdkProvider } from '../../src/shared/provider/SdkContext'
import {
  useSdk,
  type Envelope,
  type RealtimeSocket,
} from '../../src/shared/provider/sdk-context'

type Handler = (message?: unknown) => void

class FakeSocket {
  emitted: Array<{ event: string; message: unknown }> = []
  handlers = new Map<string, Set<Handler>>()

  connect() {
    return this
  }

  disconnect() {
    return this
  }

  emit(event: string, message: unknown) {
    this.emitted.push({ event, message })
    return this
  }

  off(event: string, handler: Handler) {
    this.handlers.get(event)?.delete(handler)
    return this
  }

  on(event: string, handler: Handler) {
    const eventHandlers = this.handlers.get(event) ?? new Set<Handler>()
    eventHandlers.add(handler)
    this.handlers.set(event, eventHandlers)
    return this
  }

  trigger(event: string, message?: unknown) {
    this.handlers.get(event)?.forEach((handler) => handler(message))
  }
}

function Probe() {
  const {
    connectionStatus,
    joinRoom,
    lastScreenCommand,
    masterControllerId,
    playerId,
    sendScreenCommand,
  } = useSdk()

  return (
    <div>
      <span data-status>{connectionStatus}</span>
      <span data-player>{playerId}</span>
      <span data-master>{masterControllerId}</span>
      <span data-command>{lastScreenCommand?.command}</span>
      <button onClick={() => joinRoom('ABC123', 'Alex')} type="button">
        Join
      </button>
      <button onClick={() => sendScreenCommand('right')} type="button">
        Right
      </button>
    </div>
  )
}

const mountedRoots: Array<{
  container: HTMLDivElement
  root: ReturnType<typeof createRoot>
}> = []

function renderProvider(deviceType: 'console' | 'controller') {
  const socket = new FakeSocket()
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  mountedRoots.push({ container, root })

  flushSync(() =>
    root.render(
      <SdkProvider
        deviceType={deviceType}
        socketClient={socket as unknown as RealtimeSocket}
      >
        <Probe />
      </SdkProvider>,
    ),
  )

  return { container, socket }
}

afterEach(() => {
  while (mountedRoots.length) {
    const mounted = mountedRoots.pop()
    if (mounted) {
      act(() => mounted.root.unmount())
      mounted.container.remove()
    }
  }
  sessionStorage.clear()
})

describe('SdkProvider', () => {
  it('creates a room only after a console session is ready', () => {
    const { socket } = renderProvider('console')

    act(() => socket.trigger('connect'))
    expect(socket.emitted[0]).toMatchObject({
      event: 'session:hello',
      message: { v: 0.2, payload: { role: 'console' } },
    })

    act(() =>
      socket.trigger('session:ready', {
        v: 0.2,
        timestamp: 1,
        payload: { sessionToken: 'console-token' },
      } satisfies Envelope<{ sessionToken: string }>),
    )

    expect(socket.emitted.at(-1)).toMatchObject({
      event: 'room:create',
      message: { v: 0.2, payload: {} },
    })
  })

  it('joins controllers and sends the server controller-command envelope', () => {
    const { container, socket } = renderProvider('controller')

    act(() => socket.trigger('connect'))
    act(() =>
      socket.trigger('session:ready', {
        v: 0.2,
        timestamp: 1,
        payload: { sessionToken: 'controller-token' },
      }),
    )

    expect(socket.emitted.some(({ event }) => event === 'room:create')).toBe(
      false,
    )

    container.querySelector<HTMLButtonElement>('button')?.click()
    expect(socket.emitted.at(-1)).toMatchObject({
      event: 'room:join',
      message: {
        v: 0.2,
        payload: { roomCode: 'ABC123', nickname: 'Alex' },
      },
    })

    act(() =>
      socket.trigger('room:joined', {
        v: 0.2,
        timestamp: 2,
        payload: {
          roomCode: 'ABC123',
          hostId: 'host-1',
          masterControllerId: 'player-1',
          playerId: 'player-1',
          players: [{ id: 'player-1', name: 'Alex' }],
        },
      }),
    )
    expect(container.querySelector('[data-player]')?.textContent).toBe(
      'player-1',
    )
    expect(container.querySelector('[data-master]')?.textContent).toBe(
      'player-1',
    )

    Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent === 'Right')
      ?.click()
    expect(socket.emitted.at(-1)).toMatchObject({
      event: 'controller:command',
      message: { v: 0.2, payload: { command: 'right' } },
    })
  })

  it('exposes screen commands received by the console', () => {
    const { container, socket } = renderProvider('console')

    act(() =>
      socket.trigger('screen:command', {
        v: 0.2,
        timestamp: 3,
        payload: { controllerId: 'player-1', command: 'down' },
      }),
    )

    expect(container.querySelector('[data-command]')?.textContent).toBe('down')
  })
})
