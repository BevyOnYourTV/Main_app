// Each half-screen uses the same course coordinates.
export const WIDTH = 300
export const HEIGHT = 360
export const SHIP_Y = 290
export const SPEED = 125
export const ROUND_SECONDS = 45
export const laneX = (lane: number) => 50 + lane * 100

export type Ship = { lane: number; x: number; crashed: boolean }
export type Rock = { x: number; y: number; radius: number }
export type Race = { ships: Ship[]; rocks: Rock[]; elapsed: number; untilWave: number }

export function newRace(): Race {
  return {
    ships: Array.from({ length: 2 }, () => ({ lane: 1, x: laneX(1), crashed: false })),
    rocks: [], elapsed: 0, untilWave: 0,
  }
}

export function steer(ship: Ship, direction: -1 | 1) {
  ship.lane = Math.min(2, Math.max(0, ship.lane + direction))
}

// Called at a fixed timestep. Both ships encounter each wave on the same tick.
export function advance(race: Race, dt: number, random = Math.random): boolean {
  race.elapsed += dt
  race.untilWave -= dt
  if (race.untilWave <= 0) {
    const first = Math.floor(random() * 3)
    const lanes = [first]
    if (race.elapsed > 10) lanes.push((first + 1 + Math.floor(random() * 2)) % 3)
    for (const lane of lanes) race.rocks.push({ x: laneX(lane), y: -25, radius: 19 })
    race.untilWave += 1.35
  }
  for (const rock of race.rocks) rock.y += SPEED * dt
  race.rocks = race.rocks.filter(rock => rock.y < HEIGHT + rock.radius)
  for (const ship of race.ships) {
    const dx = laneX(ship.lane) - ship.x
    ship.x += Math.sign(dx) * Math.min(Math.abs(dx), 430 * dt)
    ship.crashed = race.rocks.some(rock => Math.hypot(ship.x - rock.x, SHIP_Y - rock.y) < rock.radius + 9)
  }
  return race.ships.some(ship => ship.crashed) || race.elapsed >= ROUND_SECONDS
}
