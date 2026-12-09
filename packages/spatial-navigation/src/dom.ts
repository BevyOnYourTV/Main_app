/**
 * DOM focusable areas, visible regions, and scroll containers.
 * @see CSS Spatial Navigation Level 1, §8.1, §8.2, §8.4 and Appendix A.
 * @see https://drafts.csswg.org/css-spatial-nav-1/
 */

import { intersect } from './geometry.js'
import type { Direction, Rectangle } from './geometry.js'
import type { Candidate } from './selection.js'

const focusableSelector = [
  'a[href]', 'button', 'input:not([type="hidden"])', 'select', 'textarea', 'summary',
  '[tabindex]', '[contenteditable]:not([contenteditable="false"])', 'audio[controls]', 'video[controls]',
].join(', ')

/** Read computed styles in the element's own document. */
function styles(element: Element): CSSStyleDeclaration | undefined {
  return element.ownerDocument.defaultView?.getComputedStyle(element)
}

/** Check whether an overflow value establishes a scroll container on its axis. */
function isScrollOverflow(overflow: string): boolean {
  return overflow === 'auto' || overflow === 'scroll' || overflow === 'hidden'
}

/** Check for a marked group or a scroll container that groups its focusable descendants. */
export function isNavigationContainer(element: HTMLElement): boolean {
  if (element.hasAttribute('data-spatial-navigation-container')) return true
  const style = styles(element)
  return !!style && (isScrollOverflow(style.overflowX) || isScrollOverflow(style.overflowY))
}

/** Narrow an element to an HTMLElement, including when its document is in an iframe. */
export function isHTMLElement(element: Element | null): element is HTMLElement {
  const constructor = element?.ownerDocument.defaultView?.HTMLElement
  return !!constructor && element instanceof constructor
}

/** Check whether a current or previously focused element is still available. */
export function isAvailableFocusTarget(element: HTMLElement): boolean {
  return element.isConnected &&
    !element.matches(':disabled, input[type="hidden"]') &&
    !element.closest('dialog:not([open]), [hidden], [inert], [aria-hidden="true"], [aria-disabled="true"]') &&
    styles(element)?.visibility === 'visible' &&
    element.getClientRects().length > 0
}

/** Get the viewport bounds in client coordinates. */
function viewport(document: Document): Rectangle {
  return { left: 0, top: 0, right: document.documentElement.clientWidth, bottom: document.documentElement.clientHeight }
}

/** Measure the visible inner box of a scroll container, excluding borders and scrollbars. */
function scrollport(element: HTMLElement): Rectangle {
  if (element === element.ownerDocument.scrollingElement) return viewport(element.ownerDocument)

  const bounds = element.getBoundingClientRect()
  // Client dimensions are measured before transforms. Scale them to the rendered box.
  const scaleX = element.offsetWidth ? bounds.width / element.offsetWidth : 1
  const scaleY = element.offsetHeight ? bounds.height / element.offsetHeight : 1
  const left = bounds.left + element.clientLeft * scaleX
  const top = bounds.top + element.clientTop * scaleY
  return { left, top, right: left + element.clientWidth * scaleX, bottom: top + element.clientHeight * scaleY }
}

/** Get the area through which focus enters an element's contents. */
export function getInsideArea(element: HTMLElement): Rectangle {
  const style = styles(element)
  if (style && (isScrollOverflow(style.overflowX) || isScrollOverflow(style.overflowY))) return scrollport(element)
  return element.getBoundingClientRect()
}

/** Clip a fragment against ancestor overflow and the viewport to check partial visibility. */
function isFragmentVisible(element: HTMLElement, fragment: Rectangle): boolean {
  let visible = intersect(viewport(element.ownerDocument), fragment)

  for (let parent = element.parentElement; visible && isHTMLElement(parent); parent = parent.parentElement) {
    const style = styles(parent)
    const clipsX = style !== undefined && style.overflowX !== 'visible'
    const clipsY = style !== undefined && style.overflowY !== 'visible'
    if (!clipsX && !clipsY) continue

    const clip = scrollport(parent)
    visible = intersect(visible, {
      left: clipsX ? clip.left : visible.left,
      top: clipsY ? clip.top : visible.top,
      right: clipsX ? clip.right : visible.right,
      bottom: clipsY ? clip.bottom : visible.bottom,
    })
  }
  return visible !== null
}

/** Collect visible focusable fragments in document order within the given container. */
export function collectCandidates(
  container: HTMLElement,
  excluded: ReadonlySet<HTMLElement>,
): Candidate<HTMLElement>[] {
  const candidates: Candidate<HTMLElement>[] = []
  for (const element of container.querySelectorAll(focusableSelector)) {
    if (!isHTMLElement(element) || excluded.has(element)) continue
    if (element.matches(':disabled, input[type="hidden"]') || element.closest('[inert], [aria-disabled="true"]')) continue
    if (element.hasAttribute('tabindex') && element.tabIndex < 0) continue
    if (styles(element)?.visibility !== 'visible') continue

    // Measure fragments independently, but rank the original box even when partly clipped.
    for (const bounds of element.getClientRects()) {
      if (isFragmentVisible(element, bounds)) candidates.push({ target: element, bounds })
    }
  }
  return candidates
}

/** Compare overlapping targets by sampling the browser's hit-test order. */
export function comparePaintOrder(first: Candidate<HTMLElement>, second: Candidate<HTMLElement>): number {
  const overlap = intersect(first.bounds, second.bounds)
  if (!overlap || first.target === second.target) return 0

  // Sampling leaves document order as the fallback when either target is absent from hit testing.
  const hits = first.target.ownerDocument.elementsFromPoint(
    (overlap.left + overlap.right) / 2,
    (overlap.top + overlap.bottom) / 2,
  )
  const firstIndex = hits.indexOf(first.target)
  const secondIndex = hits.indexOf(second.target)
  return firstIndex < 0 || secondIndex < 0 ? 0 : secondIndex - firstIndex
}

/** Return the available directional scroll distance, limited to a portion of the scrollport. */
export function getScrollStep(element: HTMLElement, direction: Direction): ScrollToOptions | null {
  const style = styles(element)
  const horizontal = direction === 'left' || direction === 'right'
  const overflow = horizontal ? style?.overflowX : style?.overflowY
  const documentScroll = element === element.ownerDocument.scrollingElement
  // The document itself can scroll with visible overflow, unlike a regular element.
  if (overflow !== 'auto' && overflow !== 'scroll' && !(documentScroll && overflow === 'visible')) return null

  const portSize = horizontal ? element.clientWidth : element.clientHeight
  const contentSize = horizontal ? element.scrollWidth : element.scrollHeight
  const offset = horizontal ? element.scrollLeft : element.scrollTop
  const backward = direction === 'left' || direction === 'up'
  const extent = Math.max(0, contentSize - portSize)
  // Browsers use negative horizontal offsets for scroll containers starting at the right in RTL.
  const negativeOffset = horizontal && style?.direction === 'rtl'
  const remaining = backward
    ? offset + (negativeOffset ? extent : 0)
    : (negativeOffset ? 0 : extent) - offset
  if (remaining <= 1 || portSize === 0) return null

  const delta = Math.min(remaining, portSize * 0.8) * (backward ? -1 : 1)
  return horizontal ? { left: delta } : { top: delta }
}
