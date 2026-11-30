import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { describe, expect, it, vi } from 'vitest'
import { ConsoleNavigationControls } from '../../../src/controller/components/ConsoleNavigationControls'

describe('ConsoleNavigationControls', () => {
  it('maps the direction, OK, and Back buttons to screen commands', () => {
    const onCommand = vi.fn()
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)

    flushSync(() =>
      root.render(<ConsoleNavigationControls onCommand={onCommand} />),
    )

    container
      .querySelector<HTMLButtonElement>('[aria-label="Navigate console: up"]')
      ?.click()
    const buttons = Array.from(container.querySelectorAll('button'))
    buttons.find((button) => button.textContent === 'OK')?.click()
    buttons.find((button) => button.textContent === 'Back')?.click()

    expect(onCommand.mock.calls).toEqual([['up'], ['confirm'], ['back']])

    flushSync(() => root.unmount())
    container.remove()
  })
})
