import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ConsoleRemoteNavigation } from '../../../src/console/components/ConsoleRemoteNavigation'

const mocks = vi.hoisted(() => ({
  lastScreenCommand: null as null | {
    controllerId: string
    command: 'up' | 'down' | 'left' | 'right' | 'confirm' | 'back'
  },
  navigateByDirection: vi.fn(),
}))

vi.mock('@noriginmedia/norigin-spatial-navigation-core', () => ({
  navigateByDirection: mocks.navigateByDirection,
}))

vi.mock('../../../src/shared/provider/sdk-context', () => ({
  useSdk: () => ({ lastScreenCommand: mocks.lastScreenCommand }),
}))

const mountedRoots: Array<{
  container: HTMLDivElement
  root: ReturnType<typeof createRoot>
}> = []

function renderRemote(initialEntries = ['/console']) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  mountedRoots.push({ container, root })

  act(() =>
    root.render(
      <MemoryRouter initialEntries={initialEntries} initialIndex={initialEntries.length - 1}>
        <ConsoleRemoteNavigation />
        <Routes>
          <Route path="/console" element={<p>Main menu</p>} />
          <Route path="/console/settings" element={<p>Settings</p>} />
        </Routes>
      </MemoryRouter>,
    ),
  )

  return container
}

afterEach(() => {
  while (mountedRoots.length) {
    const mounted = mountedRoots.pop()
    if (mounted) {
      act(() => mounted.root.unmount())
      mounted.container.remove()
    }
  }
  mocks.lastScreenCommand = null
  mocks.navigateByDirection.mockReset()
})

describe('ConsoleRemoteNavigation', () => {
  it('moves Norigin focus for directional server commands', () => {
    mocks.lastScreenCommand = { controllerId: 'player-1', command: 'right' }
    renderRemote()

    expect(mocks.navigateByDirection).toHaveBeenCalledWith('right')
  })

  it('turns confirm into an Enter press and release', () => {
    const keyEvents: string[] = []
    const recordKeyDown = () => keyEvents.push('down')
    const recordKeyUp = () => keyEvents.push('up')
    window.addEventListener('keydown', recordKeyDown)
    window.addEventListener('keyup', recordKeyUp)
    mocks.lastScreenCommand = { controllerId: 'player-1', command: 'confirm' }

    renderRemote()

    expect(keyEvents).toEqual(['down', 'up'])
    window.removeEventListener('keydown', recordKeyDown)
    window.removeEventListener('keyup', recordKeyUp)
  })

  it('returns to the previous console route for back commands', () => {
    mocks.lastScreenCommand = { controllerId: 'player-1', command: 'back' }
    const container = renderRemote(['/console', '/console/settings'])

    expect(container.textContent).toContain('Main menu')
  })
})
