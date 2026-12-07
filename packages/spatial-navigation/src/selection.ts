/**
 * Candidate selection from CSS Spatial Navigation Level 1, §8.4.
 * @see https://drafts.csswg.org/css-spatial-nav-1/#heuristics
 */

import { contains, directionalDistance, entryEdgeDistance, intersect, isBeyond, startsForward } from './geometry.js'
import type { Direction, Rectangle } from './geometry.js'

/** A focus target and one rendered box for that target. */
export interface Candidate<T> {
  readonly target: T
  readonly bounds: Rectangle
}

/** The origin's boundary and, for containers, the distinct region used for entering it. */
export interface SearchOrigin {
  readonly bounds: Rectangle
  readonly insideArea?: Rectangle
}

/** Options for directional eligibility and ties. */
export interface SelectionOptions<T> {
  /** Apply direction checks to a sole candidate as well. Defaults to the draft's shortcut. */
  readonly requireDirection?: boolean
  /** Return a positive value when the first overlapping candidate paints above the second. */
  readonly comparePaintOrder?: (first: Candidate<T>, second: Candidate<T>) => number
}

/** Prefer document order and follow any overlapping candidates painted above that winner. */
function breakTie<T>(tied: Candidate<T>[], comparePaintOrder?: SelectionOptions<T>['comparePaintOrder']): Candidate<T> | null {
  let winner = tied.shift()
  if (!winner || !comparePaintOrder) return winner ?? null

  while (winner) {
    const current = winner
    const higher = tied.findIndex(candidate =>
      intersect(candidate.bounds, current.bounds) && comparePaintOrder(candidate, current) > 0,
    )
    if (higher < 0) return current

    // Remove each promoted candidate so even an inconsistent paint comparison terminates.
    winner = tied.splice(higher, 1)[0]
  }
  return null
}

/** Find the lowest-scoring candidate, retaining document order for equal scores. */
function selectByScore<T>(
  candidates: readonly Candidate<T>[],
  score: (candidate: Candidate<T>) => number,
  comparePaintOrder?: SelectionOptions<T>['comparePaintOrder'],
): Candidate<T> | null {
  let best = Infinity
  const tied: Candidate<T>[] = []
  for (const candidate of candidates) {
    const distance = score(candidate)
    if (distance < best) {
      best = distance
      tied.length = 0
    }
    if (distance === best) tied.push(candidate)
  }
  return breakTie(tied, comparePaintOrder)
}

/**
 * Select the next candidate from a list ordered by document position.
 * Pass one candidate per rendered fragment if a target has multiple boxes.
 */
export function selectNextCandidate<T>(
  origin: SearchOrigin,
  candidates: readonly Candidate<T>[],
  direction: Direction,
  options: SelectionOptions<T> = {},
): Candidate<T> | null {
  if (candidates.length === 0) return null
  if (candidates.length === 1 && !options.requireDirection) return candidates[0]

  const inside = origin.insideArea ?? origin.bounds
  const insiders = candidates.filter(({ bounds }) =>
    contains(inside, bounds) || (
      intersect(inside, bounds) !== null && startsForward(origin.bounds, bounds, direction)
    ),
  )

  // Entry into a container uses its opening edge before considering external targets.
  if (insiders.length > 0) {
    return selectByScore(insiders, ({ bounds }) => entryEdgeDistance(inside, bounds, direction), options.comparePaintOrder)
  }

  const outside = candidates.filter(({ bounds }) =>
    !intersect(origin.bounds, bounds) && isBeyond(origin.bounds, bounds, direction),
  )
  return selectByScore(outside, ({ bounds }) => directionalDistance(origin.bounds, bounds, direction), options.comparePaintOrder)
}
