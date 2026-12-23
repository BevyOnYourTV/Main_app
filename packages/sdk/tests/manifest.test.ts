import { describe, expect, it } from 'vitest'
import { loadCatalogue, parseGameManifest } from '../src'

const validManifest = {
  id: 'test-game',
  name: 'Test Game',
  description: 'A game for testing the SDK.',
  version: '1.0.0',
  entry: 'index.html',
  minPlayers: 1,
  maxPlayers: 8,
  duration: { min: 2, max: 5 },
  controllerComponents: ['button'],
  permissions: ['vibration'],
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

describe('parseGameManifest fields', () => {
  it('defaults permissions to none', () => {
    const withoutPermissions: Record<string, unknown> = { ...validManifest }
    delete withoutPermissions.permissions
    expect(parseGameManifest(withoutPermissions).permissions).toEqual([])
  })

  it('rejects a duration minimum above the maximum', () => {
    expect(() =>
      parseGameManifest({ ...validManifest, duration: { min: 10, max: 5 } }),
    ).toThrow('duration.min must not exceed duration.max')
  })

  it('rejects an unknown permission', () => {
    expect(() =>
      parseGameManifest({ ...validManifest, permissions: ['camera'] }),
    ).toThrow()
  })

  it('rejects an unknown accessibility claim', () => {
    expect(() =>
      parseGameManifest({ ...validManifest, accessibility: ['accessible'] }),
    ).toThrow()
  })

  it.each(['/index.html', '../index.html', 'https://example.com/game.html'])(
    'rejects the entry %s outside the package',
    (entry) => {
      expect(() => parseGameManifest({ ...validManifest, entry })).toThrow()
    },
  )
})

describe('loadCatalogue', () => {
  it('keeps valid games and rejects the others with a reason', () => {
    const catalogue = loadCatalogue([
      validManifest,
      { ...validManifest, id: 'broken', maxPlayers: 9 },
      'not a manifest',
    ])
    expect(catalogue.games.map((game) => game.id)).toEqual(['test-game'])
    expect(catalogue.rejected).toEqual([
      { index: 1, id: 'broken', reason: expect.stringContaining('maxPlayers:') },
      { index: 2, id: undefined, reason: expect.stringContaining('manifest:') },
    ])
  })

  it('rejects a second game with the same id', () => {
    const catalogue = loadCatalogue([validManifest, validManifest])
    expect(catalogue.games).toHaveLength(1)
    expect(catalogue.rejected).toEqual([
      { index: 1, id: 'test-game', reason: 'id: duplicate game id "test-game"' },
    ])
  })
})

describe('parseGameManifest motion', () => {
  it('requires the motion permission for the motion component', () => {
    expect(() =>
      parseGameManifest({ ...validManifest, controllerComponents: ['motion'], permissions: [] }),
    ).toThrow('the motion component needs the motion permission')
    expect(() =>
      parseGameManifest({ ...validManifest, controllerComponents: ['motion'], permissions: ['motion'] }),
    ).not.toThrow()
  })
})
