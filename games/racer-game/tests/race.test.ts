import { describe, expect, it } from 'vitest'
import { advance, laneX, newRace, ROUND_SECONDS, SHIP_Y, steer } from '../src/race'

describe('Belt Run', () => {
  it('lets one pilot dodge while the other hits the same asteroid', () => {
    const race = newRace()
    steer(race.ships[0], -1)
    for (let i = 0; i < 240; i++) {
      if (advance(race, 1 / 60, () => 0.5)) break
    }
    expect(race.ships.map(ship => ship.crashed)).toEqual([false, true])
    expect(race.ships[0].x).toBe(laneX(0))
  })

  it('checks both ships before declaring a crash', () => {
    const race = newRace()
    race.rocks.push({ x: laneX(1), y: SHIP_Y, radius: 19 })
    expect(advance(race, 1 / 60)).toBe(true)
    expect(race.ships.every(ship => ship.crashed)).toBe(true)
  })

  it('ends when both ships cross the finish together', () => {
    const race = newRace()
    race.elapsed = ROUND_SECONDS - 0.01
    expect(advance(race, 1 / 60)).toBe(true)
    expect(race.ships.some(ship => ship.crashed)).toBe(false)
  })
})
