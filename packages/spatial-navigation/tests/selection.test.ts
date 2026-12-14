/**
 * Examples of directional box selection from CSS Spatial Navigation Level 1, §8.4.
 * @see https://drafts.csswg.org/css-spatial-nav-1/
 */

import { describe, expect, it } from 'vitest'
import { directionalDistance, selectNextCandidate } from '../src/index.js'
import type { Direction, Rectangle } from '../src/index.js'

/** Create edge coordinates for the layout examples. */
function box(left: number, top: number, width: number, height: number): Rectangle {
  return { left, top, right: left + width, bottom: top + height }
}

describe('CSS spatial navigation candidate selection', () => {
  const origin = { bounds: box(100, 100, 40, 40) }
  const candidates = [
    { target: 'left', bounds: box(50, 100, 30, 40) },
    { target: 'right', bounds: box(140, 100, 30, 40) },
    { target: 'up', bounds: box(100, 50, 40, 30) },
    { target: 'down', bounds: box(100, 160, 40, 30) },
  ]

  it.each<Direction>(['left', 'right', 'up', 'down'])('selects the box to the %s', direction => {
    expect(selectNextCandidate(origin, candidates, direction)?.target).toBe(direction)
  })

  it('excludes a diagonal whose primary span straddles the origin', () => {
    const straddling = { target: 'straddling', bounds: box(130, 170, 80, 30) }
    expect(selectNextCandidate(origin, [straddling, candidates[1]], 'right')?.target).toBe('right')
  })

  it('uses the draft singleton rule unless strict directional navigation is requested', () => {
    expect(selectNextCandidate(origin, [candidates[0]], 'right')?.target).toBe('left')
    expect(selectNextCandidate(origin, [candidates[0]], 'right', { requireDirection: true })).toBeNull()
  })

  it('prefers the aligned box and calculates the full geometry score', () => {
    const aligned = { target: 'aligned', bounds: box(220, 100, 40, 40) }
    const diagonal = { target: 'diagonal', bounds: box(160, 150, 40, 40) }
    expect(directionalDistance(origin.bounds, aligned.bounds, 'right')).toBe(675)
    expect(directionalDistance(origin.bounds, diagonal.bounds, 'right')).toBeCloseTo(900 + Math.hypot(20, 10))
    expect(selectNextCandidate(origin, [diagonal, aligned], 'right')?.target).toBe('aligned')
  })

  it('gives insiders priority and uses the matching inside-area edge to enter', () => {
    const panel = { bounds: box(0, 0, 120, 120), insideArea: box(10, 10, 100, 100) }
    const near = { target: 'near', bounds: box(30, 15, 20, 30) }
    const far = { target: 'far', bounds: box(30, 55, 20, 30) }
    const outside = { target: 'outside', bounds: box(30, 130, 20, 30) }
    expect(selectNextCandidate(panel, [outside, far, near], 'down')?.target).toBe('near')
    expect(selectNextCandidate(panel, [outside, near, far], 'up')?.target).toBe('far')
  })

  it('excludes a partial overlap that begins in the opposite direction', () => {
    const partial = { target: 'partial', bounds: box(90, 110, 30, 20) }
    const eligible = { target: 'eligible', bounds: box(130, 110, 30, 20) }
    expect(selectNextCandidate(origin, [partial, eligible, candidates[1]], 'right')?.target).toBe('eligible')
  })

  it('uses document order for ties unless an overlapping target paints above it', () => {
    const first = { target: 'first', bounds: box(160, 100, 40, 40) }
    const higher = { target: 'higher', bounds: first.bounds }
    expect(selectNextCandidate(origin, [first, higher], 'right')?.target).toBe('first')
    expect(selectNextCandidate(origin, [first, higher], 'right', {
      comparePaintOrder: candidate => candidate.target === 'higher' ? 1 : -1,
    })?.target).toBe('higher')
  })

  it('returns no target when all boxes are outside the requested direction', () => {
    expect(selectNextCandidate(origin, [candidates[1], candidates[3]], 'left')).toBeNull()
  })
})
