/**
 * Box geometry for CSS Spatial Navigation Level 1, §8.1 and §8.4.
 * @see https://drafts.csswg.org/css-spatial-nav-1/
 */

/** Physical movement direction, independent of writing mode. */
export type Direction = 'left' | 'right' | 'up' | 'down'

/** Edges of a rendered box in a shared coordinate space. */
export interface Rectangle {
  readonly left: number
  readonly top: number
  readonly right: number
  readonly bottom: number
}

/** Express a rectangle along the forward and sideways axes of a move. */
function project(box: Rectangle, direction: Direction) {
  switch (direction) {
    case 'right':
      return { near: box.left, far: box.right, sideStart: box.top, sideEnd: box.bottom }
    case 'left':
      return { near: -box.right, far: -box.left, sideStart: box.top, sideEnd: box.bottom }
    case 'down':
      return { near: box.top, far: box.bottom, sideStart: box.left, sideEnd: box.right }
    case 'up':
      return { near: -box.bottom, far: -box.top, sideStart: box.left, sideEnd: box.right }
  }
}

/** Return the positive-area intersection of two rectangles, if any. */
export function intersect(first: Rectangle, second: Rectangle): Rectangle | null {
  const left = Math.max(first.left, second.left)
  const top = Math.max(first.top, second.top)
  const right = Math.min(first.right, second.right)
  const bottom = Math.min(first.bottom, second.bottom)
  return left < right && top < bottom ? { left, top, right, bottom } : null
}

/** Check whether the candidate is fully inside the given area. */
export function contains(area: Rectangle, candidate: Rectangle): boolean {
  return candidate.left >= area.left && candidate.top >= area.top
    && candidate.right <= area.right && candidate.bottom <= area.bottom
}

/** Get the distance between the edges facing the start of the move. */
export function entryEdgeDistance(origin: Rectangle, candidate: Rectangle, direction: Direction): number {
  return Math.abs(project(candidate, direction).near - project(origin, direction).near)
}

/** Check whether the candidate starts farther along the move than the origin starts. */
export function startsForward(origin: Rectangle, candidate: Rectangle, direction: Direction): boolean {
  return project(candidate, direction).near > project(origin, direction).near
}

/** Check whether the entire candidate is beyond the origin, allowing a shared edge. */
export function isBeyond(origin: Rectangle, candidate: Rectangle, direction: Direction): boolean {
  return project(candidate, direction).near >= project(origin, direction).far
}

/** Return the gap between two intervals, or zero when their projections overlap. */
function intervalGap(firstStart: number, firstEnd: number, secondStart: number, secondEnd: number): number {
  return Math.max(0, firstStart - secondEnd, secondStart - firstEnd)
}

/**
 * Score a candidate using the draft's shortest-distance formula. Lower scores rank first.
 * Both axis gaps can be minimized by the same pair of points on axis-aligned boxes.
 */
export function directionalDistance(origin: Rectangle, candidate: Rectangle, direction: Direction): number {
  const from = project(origin, direction)
  const to = project(candidate, direction)
  const forwardGap = intervalGap(from.near, from.far, to.near, to.far)
  const sidewaysGap = intervalGap(from.sideStart, from.sideEnd, to.sideStart, to.sideEnd)
  const projectedOverlap = Math.max(0, Math.min(from.sideEnd, to.sideEnd) - Math.max(from.sideStart, to.sideStart))
  const originSpan = from.sideEnd - from.sideStart
  const sidewaysWeight = direction === 'left' || direction === 'right' ? 30 : 2
  const displacement = (sidewaysGap + originSpan / 2) * sidewaysWeight

  // A point origin has no sideways extent and contributes no alignment bonus.
  const alignment = originSpan > 0 ? 5 * projectedOverlap / originSpan : 0
  const overlap = intersect(origin, candidate)
  const overlapArea = overlap ? (overlap.right - overlap.left) * (overlap.bottom - overlap.top) : 0

  return Math.hypot(forwardGap, sidewaysGap) + displacement - alignment - Math.sqrt(overlapArea)
}
