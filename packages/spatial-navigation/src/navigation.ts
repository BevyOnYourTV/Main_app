/**
 * Container traversal, directional scrolling, and focus from CSS Spatial Navigation Level 1, §8.2 §8.3.
 * @see https://drafts.csswg.org/css-spatial-nav-1/#grouping
 * @see https://drafts.csswg.org/css-spatial-nav-1/#nav
 */

import { collectCandidates, comparePaintOrder, getInsideArea, getScrollStep, isHTMLElement, isNavigationContainer } from './dom.js'
import type { Direction } from './geometry.js'
import { selectNextCandidate } from './selection.js'

const arrowDirections = new Map<string, Direction>([
  ['ArrowLeft', 'left'], ['ArrowRight', 'right'], ['ArrowUp', 'up'], ['ArrowDown', 'down'],
])

interface FocusStep {
  readonly target: HTMLElement
}

interface ScrollStep {
  readonly container: HTMLElement
  readonly offset: ScrollToOptions
}

/** Use the document scroller when the application root is the document body. */
function scrollContainerFor(container: HTMLElement): HTMLElement {
  const document = container.ownerDocument
  const documentScroller = document.scrollingElement
  return container === document.body && isHTMLElement(documentScroller) ? documentScroller : container
}

/** Operations available after attaching navigation to a screen. */
export interface SpatialNavigation {
  /** Return the next focus target, or null if the next action would scroll or do nothing. */
  findNext(direction: Direction): HTMLElement | null
  /** Move focus or scroll in the given direction, returning whether the input was handled. */
  move(direction: Direction): boolean
  /** Handle a keyboard event after the focused widget has had a chance to use it. */
  handleKeyDown(event: KeyboardEvent): void
  /** Remove the screen's keyboard listener. */
  destroy(): void
}

/** Configure how the screen delivers keyboard input to the navigator. */
export interface SpatialNavigationOptions {
  /** Attach a native keydown listener by default. Set to false when forwarding events manually. */
  readonly listen?: boolean
}

/** Find the next local navigation container without crossing the screen or modal boundary. */
function nearestContainer(start: HTMLElement, boundary: HTMLElement): HTMLElement {
  for (let element: HTMLElement | null = start; element && element !== boundary; element = element.parentElement) {
    if (isNavigationContainer(element)) return element
  }
  return boundary
}

/** Return the next action for the current focus. This function does not move focus or scroll. */
function findStep(
  root: HTMLElement,
  direction: Direction,
  rejected: ReadonlySet<HTMLElement> = new Set(),
): FocusStep | ScrollStep | null {
  const active = root.ownerDocument.activeElement
  const origin = isHTMLElement(active) && root.contains(active) ? active : root
  const modal = origin.closest('dialog:modal')
  const boundary = isHTMLElement(modal) && root.contains(modal) ? modal : root
  const bounds = origin.getBoundingClientRect()
  const insideArea = getInsideArea(origin)
  const excluded = new Set([origin, ...rejected])

  // A focused scroller can scroll first. Otherwise, search near the focused element first.
  const originScroller = scrollContainerFor(origin)
  const originScroll = getScrollStep(originScroller, direction)
  if (originScroll) return { container: originScroller, offset: originScroll }

  let container = nearestContainer(origin, boundary)
  for (;;) {
    const target = selectNextCandidate({ bounds, insideArea }, collectCandidates(container, excluded), direction, {
      requireDirection: true,
      comparePaintOrder,
    })
    if (target) return { target: target.target }

    // At a group boundary, scroll locally before looking in the enclosing group.
    const scroller = scrollContainerFor(container)
    const offset = getScrollStep(scroller, direction)
    if (offset) return { container: scroller, offset }
    if (container === boundary || !container.parentElement) return null

    container = nearestContainer(container.parentElement, boundary)
  }
}

/** Leave arrows to native inputs, editable text, media, or an explicitly marked widget. */
function usesNativeArrows(target: HTMLElement): boolean {
  return target.isContentEditable || target.matches(
    'textarea, select, input:not([type="button"], [type="submit"], [type="reset"], [type="checkbox"]), audio, video',
  ) || target.closest('[data-spatial-navigation-native]') !== null
}

/**
 * Attach directional keyboard navigation to an application root. Mark logical groups
 * with `data-spatial-navigation-container`. Tab order and activation remain native.
 * Call `move` directly for other inputs, and `destroy` when the screen unmounts.
 * React callers can set `listen: false` and forward `event.nativeEvent` from the
 * screen's bubbling `onKeyDown` so descendant React handlers run first.
 */
export function createSpatialNavigation(root: HTMLElement, options: SpatialNavigationOptions = {}): SpatialNavigation {
  /** Find the target that a directional move would focus. */
  function findNext(direction: Direction): HTMLElement | null {
    const step = findStep(root, direction)
    return step && 'target' in step ? step.target : null
  }

  /** Perform a directional move and try the next candidate if the browser refuses focus. */
  function move(direction: Direction): boolean {
    const rejected = new Set<HTMLElement>()
    for (;;) {
      const step = findStep(root, direction, rejected)
      if (!step) return false
      if ('offset' in step) {
        step.container.scrollBy(step.offset)
        return true
      }

      step.target.focus()
      if (root.ownerDocument.activeElement === step.target) return true
      rejected.add(step.target)
    }
  }

  /** Give a focused widget the first chance to consume an arrow before moving focus. */
  function handleKeyDown(event: KeyboardEvent): void {
    if (event.defaultPrevented || event.isComposing || event.shiftKey || event.ctrlKey || event.altKey || event.metaKey) return
    const direction = arrowDirections.get(event.key)
    const active = root.ownerDocument.activeElement
    if (!direction || (isHTMLElement(active) && usesNativeArrows(active))) return
    if (move(direction)) event.preventDefault()
  }

  /** Remove the listener installed for this navigator. */
  function destroy(): void {
    root.removeEventListener('keydown', handleKeyDown)
  }

  if (options.listen !== false) root.addEventListener('keydown', handleKeyDown)
  return { findNext, move, handleKeyDown, destroy }
}
