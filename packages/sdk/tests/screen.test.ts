import { describe, expect, it, vi } from 'vitest'
import {
  createMemoryTransportPair,
  createScreenSdk,
  type ControllerLayout,
} from '../src'

const player = { id: 'p1', name: 'Ada' }
const layout: ControllerLayout = {
  components: [{ kind: 'button', id: 'fire', label: 'Fire' }],
}

function setup() {
  const [gameSide, platformSide] = createMemoryTransportPair()
  const onProtocolError = vi.fn()
  const sent = vi.fn()
  platformSide.onMessage(sent)
  const sdk = createScreenSdk(gameSide, { onProtocolError })
  sent.mockClear()
  return { onProtocolError, platformSide, sdk, sent }
}

describe('createScreenSdk', () => {
  it('announces that the game is ready', () => {
    const [gameSide, platformSide] = createMemoryTransportPair()
    const sent = vi.fn()
    platformSide.onMessage(sent)

    createScreenSdk(gameSide)

    expect(sent).toHaveBeenCalledWith({ type: 'ready' })
  })

  it('receives host pause state without echoing lifecycle messages', () => {
    const { platformSide, sdk, sent } = setup()
    const changed = vi.fn()
    const stop = sdk.onPauseChange(changed)
    platformSide.send({ type: 'pause-state', paused: true })
    platformSide.send({ type: 'pause-state', paused: false })
    stop()
    platformSide.send({ type: 'pause-state', paused: true })
    expect(changed.mock.calls).toEqual([[true], [false]])
    expect(sent).not.toHaveBeenCalled()
  })

  it('tracks initial and live settings without echoing them to the host', () => {
    const { sdk, platformSide, sent } = setup()
    const defaults = sdk.getSettings()
    expect(defaults.textSize).toBe('default')
    const initial = { ...defaults, textSize: 'large' }
    const updated = { ...initial, captions: true }
    const changed = vi.fn(() => sdk.getSettings())
    const stop = sdk.onSettingsChange(changed)

    platformSide.send({ type: 'settings', settings: initial })
    platformSide.send({ type: 'settings', settings: updated })
    expect(changed.mock.calls).toEqual([[initial], [updated]])
    expect(changed.mock.results.map(result => result.value)).toEqual([initial, updated])

    stop()
    platformSide.send({ type: 'settings', settings: defaults })
    expect(changed).toHaveBeenCalledTimes(2)
    expect(sdk.getSettings()).toEqual(defaults)
    expect(sent).not.toHaveBeenCalled()
  })

  it('preserves the last valid settings on invalid input and after disposal', () => {
    const { sdk, platformSide, onProtocolError } = setup()
    const settings = { ...sdk.getSettings(), slowGameplay: true }
    platformSide.send({ type: 'settings', settings })
    const changed = vi.fn()
    sdk.onSettingsChange(changed)
    platformSide.send({ type: 'settings', settings: { textSize: 'huge' } })
    expect(onProtocolError).toHaveBeenCalledOnce()
    sdk.dispose()
    platformSide.send({ type: 'settings', settings: {} })
    expect(sdk.getSettings()).toEqual(settings)
    expect(changed).not.toHaveBeenCalled()
  })

  it('answers latency pings', () => {
    const { platformSide, sent } = setup()

    platformSide.send({ type: 'ping', id: 7 })

    expect(sent).toHaveBeenCalledWith({ type: 'pong', id: 7 })
  })

  it('tracks players joining and leaving', () => {
    const { platformSide, sdk } = setup()
    const onJoin = vi.fn()
    const onLeave = vi.fn()
    sdk.onPlayerJoin(onJoin)
    sdk.onPlayerLeave(onLeave)

    platformSide.send({ type: 'player-joined', player })
    expect(sdk.getPlayers()).toEqual([player])
    expect(onJoin).toHaveBeenCalledWith(player)

    platformSide.send({ type: 'player-left', playerId: 'p1' })
    expect(sdk.getPlayers()).toEqual([])
    expect(onLeave).toHaveBeenCalledWith('p1')
  })

  it('replaces the player list on a snapshot', () => {
    const { platformSide, sdk } = setup()

    platformSide.send({ type: 'players', players: [player] })

    expect(sdk.getPlayers()).toEqual([player])
  })

  it('does not duplicate a player who rejoins', () => {
    const { platformSide, sdk } = setup()

    platformSide.send({ type: 'player-joined', player })
    platformSide.send({ type: 'player-joined', player })

    expect(sdk.getPlayers()).toHaveLength(1)
  })

  it('forwards player actions to the game', () => {
    const { platformSide, sdk } = setup()
    const onAction = vi.fn()
    sdk.onAction(onAction)
    const action = {
      componentId: 'fire',
      value: { kind: 'button', pressed: true },
    }

    platformSide.send({ type: 'action', playerId: 'p1', action })

    expect(onAction).toHaveBeenCalledWith({ action, playerId: 'p1' })
  })

  it('sets the controller for everyone or for one player', () => {
    const { sdk, sent } = setup()

    sdk.setController(layout)
    sdk.setController(layout, { playerId: 'p1' })

    expect(sent).toHaveBeenNthCalledWith(1, { type: 'set-controller', layout })
    expect(sent).toHaveBeenNthCalledWith(2, {
      type: 'set-controller',
      layout,
      playerId: 'p1',
    })
  })

  it('refuses an invalid controller layout', () => {
    const { sdk } = setup()

    expect(() => sdk.setController({ components: [] })).toThrow()
  })

  it('sends private data, scores and lifecycle changes', () => {
    const { sdk, sent } = setup()

    sdk.sendToPlayer('p1', { hand: ['a', 'b'] })
    sdk.recordScore('p1', 10)
    sdk.start()
    sdk.pause()
    sdk.resume()
    sdk.end()

    expect(sent.mock.calls.map(([message]) => message)).toEqual([
      { type: 'private', playerId: 'p1', data: { hand: ['a', 'b'] } },
      { type: 'score', playerId: 'p1', points: 10 },
      { type: 'lifecycle', phase: 'start' },
      { type: 'lifecycle', phase: 'pause' },
      { type: 'lifecycle', phase: 'resume' },
      { type: 'lifecycle', phase: 'end' },
    ])
  })

  it('reports malformed messages without crashing the game', () => {
    const { onProtocolError, platformSide, sdk } = setup()

    platformSide.send({ type: 'player-joined', player: { id: '' } })

    expect(onProtocolError).toHaveBeenCalledOnce()
    expect(sdk.getPlayers()).toEqual([])
  })

  it('stops listening after dispose', () => {
    const { platformSide, sdk } = setup()

    sdk.dispose()
    platformSide.send({ type: 'player-joined', player })

    expect(sdk.getPlayers()).toEqual([])
  })
})

describe('createScreenSdk turns, achievements and groups', () => {
  it('shows a controller to a group, one message per player', () => {
    const { sdk, sent } = setup()

    sdk.setController(layout, { playerIds: ['p1', 'p2'] })

    expect(sent.mock.calls.map(([message]) => message)).toEqual([
      { type: 'set-controller', layout, playerId: 'p1' },
      { type: 'set-controller', layout, playerId: 'p2' },
    ])
  })

  it('refuses an empty group', () => {
    const { sdk } = setup()

    expect(() => sdk.setController(layout, { playerIds: [] })).toThrow('at least one player')
  })

  it('sends the same data privately to every current player', () => {
    const { platformSide, sdk, sent } = setup()
    platformSide.send({ type: 'players', players: [player, { id: 'p2', name: 'Bob' }] })

    sdk.sendToAll({ round: 2 })

    expect(sent.mock.calls.map(([message]) => message)).toEqual([
      { type: 'private', playerId: 'p1', data: { round: 2 } },
      { type: 'private', playerId: 'p2', data: { round: 2 } },
    ])
  })

  it('gives the turn and unlocks achievements', () => {
    const { sdk, sent } = setup()

    sdk.setTurn('p1')
    sdk.setTurn(null)
    sdk.unlockAchievement('p1', 'first-win')

    expect(sent.mock.calls.map(([message]) => message)).toEqual([
      { type: 'turn', playerId: 'p1' },
      { type: 'turn', playerId: null },
      { type: 'achievement', playerId: 'p1', achievementId: 'first-win' },
    ])
  })
})

describe('createScreenSdk vibration', () => {
  it('vibrates a player phone', () => {
    const { sdk, sent } = setup()

    sdk.vibrate('p1', [200, 100, 200])

    expect(sent).toHaveBeenCalledWith({ type: 'vibrate', playerId: 'p1', pattern: [200, 100, 200] })
  })

  it('refuses a pattern over the limits', () => {
    const { sdk, sent } = setup()

    expect(() => sdk.vibrate('p1', [5000])).toThrow()
    expect(sent).not.toHaveBeenCalled()
  })
})
