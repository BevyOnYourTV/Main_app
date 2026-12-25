import { createScreenSdk, createWindowTransport, type Player } from '@platform/sdk'
import { draw } from './draw'
import { advance, newRace, ROUND_SECONDS, steer } from './race'

const canvas = document.querySelector('canvas')!
const ctx = canvas.getContext('2d')!
const notice = document.querySelector<HTMLElement>('#notice')!
const clock = document.querySelector<HTMLElement>('#clock')!
const labels = [document.getElementById('left')!, document.getElementById('right')!]
const transport = createWindowTransport({ host: window, target: window.parent, targetOrigin: '*' })
const sdk = createScreenSdk(transport)
const race = newRace()
let pilots: readonly Player[] = []
let phase: 'waiting' | 'countdown' | 'racing' | 'finished' = 'waiting'
let paused = false
let countdown = 3
let previous: number | undefined
let remainder = 0
let frame = 0
let endTimer: number | undefined

const stopPause = sdk.onPauseChange((next) => {
  if (phase === 'finished' || paused === next) return
  paused = next
  if (paused) {
    cancelAnimationFrame(frame)
    notice.textContent = 'Paused'
  } else {
    previous = undefined
    notice.textContent = phase === 'waiting' ? 'Waiting for two pilots…' : ''
    frame = requestAnimationFrame(render)
  }
})

const stopInput = sdk.onAction(({ playerId, action }) => {
  if (paused || phase !== 'racing' || action.value.kind !== 'button' || !action.value.pressed) return
  const ship = race.ships[pilots.findIndex(player => player.id === playerId)]
  if (!ship) return
  if (action.componentId === 'left') steer(ship, -1)
  if (action.componentId === 'right') steer(ship, 1)
})

function finish() {
  phase = 'finished'
  const survivors = pilots.filter((_, i) => !race.ships[i].crashed)
  if (survivors.length === 1) notice.textContent = survivors[0].name + ' wins!'
  else notice.textContent = survivors.length ? 'Both ships cleared the belt · Draw' : 'Double impact · Draw'
  pilots.forEach((pilot, i) => sdk.recordScore(pilot.id, Number(!race.ships[i].crashed)))
  // The host removes the iframe when it receives end. Leave the result visible first.
  endTimer = window.setTimeout(() => sdk.end(), 4000)
}

function render(now: number) {
  const dt = Math.min((now - (previous ?? now)) / 1000, 0.1)
  previous = now
  if (phase === 'waiting' && sdk.getPlayers().length === 2) {
    pilots = [...sdk.getPlayers()]
    pilots.forEach((pilot, i) => { labels[i].textContent = 'P' + (i + 1) + ' · ' + pilot.name })
    sdk.setController({ components: [
      { id: 'left', kind: 'button', label: '← Left' },
      { id: 'right', kind: 'button', label: 'Right →' },
    ] })
    sdk.start()
    phase = 'countdown'
  }
  if (phase === 'countdown') {
    countdown -= dt
    notice.textContent = 'Dodge the asteroids · ' + Math.ceil(Math.max(countdown, 0))
    if (countdown <= 0) {
      phase = 'racing'
      notice.textContent = ''
    }
  } else if (phase === 'racing') {
    remainder += dt
    const step = 1 / 60
    while (remainder >= step) {
      remainder -= step
      if (advance(race, step)) {
        finish()
        break
      }
    }
    const seconds = Math.max(0, Math.ceil(ROUND_SECONDS - race.elapsed))
    clock.textContent = '0:' + String(seconds).padStart(2, '0')
  }
  draw(canvas, ctx, race)
  if (phase !== 'finished') frame = requestAnimationFrame(render)
}

frame = requestAnimationFrame(render)
window.addEventListener('pagehide', () => {
  cancelAnimationFrame(frame)
  window.clearTimeout(endTimer)
  stopPause()
  stopInput()
  sdk.dispose()
  transport.close()
}, { once: true })
