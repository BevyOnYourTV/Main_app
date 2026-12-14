import { describe, expect, it } from 'vitest'
import { parseGameManifest } from '../src'

const validManifest = {
  id: 'test-game',
  name: 'Test Game',
  description: 'A game for testing the SDK.',
  version: '1.0.0',
  entry: 'index.html',
  minPlayers: 1,
  maxPlayers: 8,
  controllerComponents: ['button'],
  accessibility: ['screen-reader'],
}

describe('parseGameManifest', () => {
  it('accepts a valid manifest', () => {
    expect(parseGameManifest(validManifest)).toEqual(validManifest)
  })

  it('accepts an optional splash image inside the game package', () => {
    const manifest = { ...validManifest, splashImage: 'images/splash.webp' }
    expect(parseGameManifest(manifest)).toEqual(manifest)
  })

  it('rejects a blank description', () => {
    expect(() => parseGameManifest({ ...validManifest, description: ' ' })).toThrow()
  })

  it('rejects a splash image outside the game package', () => {
    expect(() => parseGameManifest({ ...validManifest, splashImage: '../splash.webp' })).toThrow()
  })

  it('rejects more players than a room can hold', () => {
    expect(() =>
      parseGameManifest({ ...validManifest, maxPlayers: 9 }),
    ).toThrow()
  })

  it('rejects a minimum above the maximum', () => {
    expect(() =>
      parseGameManifest({ ...validManifest, minPlayers: 4, maxPlayers: 2 }),
    ).toThrow('minPlayers must not exceed maxPlayers')
  })

  it('rejects a non-semantic version', () => {
    expect(() =>
      parseGameManifest({ ...validManifest, version: 'latest' }),
    ).toThrow()
  })

  it('rejects an unknown controller component', () => {
    expect(() =>
      parseGameManifest({
        ...validManifest,
        controllerComponents: ['steering-wheel'],
      }),
    ).toThrow()
  })
})

describe('parseGameManifest components', () => {
  it('accepts every controller component kind', () => {
    expect(() =>
      parseGameManifest({ ...validManifest, controllerComponents: ['joystick', 'touchpad', 'text', 'drawing'] }),
    ).not.toThrow()
  })
})
