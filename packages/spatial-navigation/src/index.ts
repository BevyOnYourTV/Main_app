/**
 * Public geometry and DOM navigation APIs based on CSS Spatial Navigation Level 1.
 * @see https://drafts.csswg.org/css-spatial-nav-1/
 */
export { directionalDistance } from './geometry.js'
export type { Direction, Rectangle } from './geometry.js'
export { createSpatialNavigation } from './navigation.js'
export type { SpatialNavigation, SpatialNavigationOptions } from './navigation.js'
export { selectNextCandidate } from './selection.js'
export type { Candidate, SearchOrigin, SelectionOptions } from './selection.js'
