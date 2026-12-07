# Spatial navigation

`@platform/spatial-navigation` moves focus between controls with the arrow keys. It uses their rendered positions, searches the nearest navigation group first, and can scroll that group before looking outside it. Tab, Shift+Tab, and native button and link activation keep their browser behavior. The selection algorithm follows the [CSS Spatial Navigation Level 1 draft](https://drafts.csswg.org/css-spatial-nav-1/).

## Set up the workspace dependency

Add the package to the consuming workspace’s `package.json`.

```json
{
  "dependencies": {
    "@platform/spatial-navigation": "*"
  }
}
```

From `Main_app`, link the workspaces and build the package.

```sh
npm install
npm run build --workspace @platform/spatial-navigation
```

The default import resolves to the compiled package in `dist/`. A bundler configured to use the custom `source` export condition can load the TypeScript directly.

## Use it in a browser

Use native buttons and links as focus targets. Mark a navbar, row, or grid with `data-spatial-navigation-container` to give its own controls priority before an arrow can move focus to another group.

```html
<main id="tv-screen">
  <nav aria-label="Main navigation" data-spatial-navigation-container>
    <a id="games-link" href="/games">Games</a>
    <a href="/settings">Settings</a>
  </nav>
  <section aria-label="Games" data-spatial-navigation-container>
    <button type="button">Play</button>
    <button type="button">Details</button>
  </section>
</main>
```

```js
import { createSpatialNavigation } from '@platform/spatial-navigation'

const screen = document.querySelector('#tv-screen')
const navigation = createSpatialNavigation(screen)

// Give a TV screen an initial target so the remote can be used immediately.
screen.querySelector('#games-link').focus()

// When the screen is removed, call navigation.destroy().
```

Style the focused control with `:focus-visible`. To preserve the Tab-first experience on an ordinary web page, omit the initial focus call. Scrollable elements act as navigation groups. To let a custom widget handle all its own arrow keys, add `data-spatial-navigation-native` to the widget. Text inputs, editable content, selects, and media controls already keep their native arrow behavior.

## Use it in React

Create the navigator in an effect and clean it up when the screen unmounts. Set `listen: false` and forward the bubbling React event so child widgets can claim arrows with `event.preventDefault()` before the navigator runs.

```tsx
import { useEffect, useRef } from 'react'
import { createSpatialNavigation } from '@platform/spatial-navigation'
import type { SpatialNavigation } from '@platform/spatial-navigation'

export function GameScreen() {
  const screen = useRef<HTMLElement>(null)
  const navigation = useRef<SpatialNavigation | null>(null)

  useEffect(() => {
    if (!screen.current) return

    const navigator = createSpatialNavigation(screen.current, { listen: false })
    navigation.current = navigator
    return () => {
      navigator.destroy()
      navigation.current = null
    }
  }, [])

  return (
    <main ref={screen} onKeyDown={event => navigation.current?.handleKeyDown(event.nativeEvent)}>
      <section aria-label="Games" data-spatial-navigation-container="">
        <button type="button">Play</button>
        <button type="button">Details</button>
      </section>
    </main>
  )
}
```

## API

| API | Behavior |
| --- | --- |
| `createSpatialNavigation(root, options?)` | Installs a scoped keyboard listener by default and returns a navigator. |
| `navigation.findNext(direction)` | Returns the next focus target without changing focus. Returns `null` if the next action would scroll or do nothing. |
| `navigation.move(direction)` | Moves focus or scrolls and returns whether it handled the input. Call this from an adapter for a gamepad or a remote that supplies its own events. |
| `navigation.handleKeyDown(event)` | Handles a forwarded native keyboard event. |
| `navigation.destroy()` | Removes the installed listener. |

Directions are `'left'`, `'right'`, `'up'`, and `'down'`. The package also exports `selectNextCandidate` and `directionalDistance` for callers that supply their own rectangles. The DOM navigator applies the direction check even for a single remaining candidate. With the standalone selector, pass `{ requireDirection: true }` to get that behavior.
