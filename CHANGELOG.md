# Changelog

## V 0.1

### Changes

- Split the multi-page `apps/web` workspace into separate React and Vite apps in `apps/console` and `apps/controller`. Each has its own entry point, routing, styling, TypeScript configuration, and Oxlint setup.
- Replaced the console's Norigin-based focus handling with `@platform/spatial-navigation`.
  - Uses DOM geometry, navigation groups, and scrolling to select directional targets.
  - Supports focus history and activation for remote commands and preserves native keyboard behavior on interactive controls.
- Reworked the console lobby and game selection.
  - Replaced mock lobby data and inert player actions with server-driven membership and a working Kick action.
  - Replaced the mock catalogue and separate game-lobby flow with a manifest-backed library, lobby-size checks, and a `/play` route that launches Tally Race in a sandboxed iframe.
- Replaced the standalone controller page with a room-entry and lobby flow.
  - Renders server-provided button, D-pad, and choice layouts.
  - Sends directional and confirm commands outside active gameplay and forwards SDK-shaped inputs while a game is playing.
- Changed game manifest validation.
  - Requires a description, duration, and package-relative entry path.
  - Accepts all SDK controller component kinds and restricts accessibility claims to a fixed list.
  - Allows optional splash images and motion or vibration permission declarations.

### Additions

- **Console**
  - Shows the server-generated room code and a QR link to the controller's join page.
  - Displays game descriptions, player ranges, and accessibility claims in the library.
  - Bridges the live roster and player actions to the game iframe and forwards validated SDK messages to the server.
  - Adds a placeholder Settings route.
- **Controller**
  - Adds a six-digit room-code form with a keypad, optional nickname, and QR-link prefilling through `roomCode`.
  - Adds a development browser log panel.
  - Supports optional local HTTPS and proxies Socket.IO traffic to the backend through Vite.
- **Realtime server**
  - Adds a NestJS and Socket.IO backend with a versioned `/realtime` protocol, shared SDK schemas, and role checks.
  - Manages in-memory rooms with six-digit codes, up to eight controllers, room creation and membership, kicks, and session recovery.
  - Supports master-controller assignment and reassignment, menu commands, and game start, pause, resume, and stop.
  - Validates inputs against the active layout, routes room-wide or per-player game messages, and clears stale per-player layouts on a room-wide update.
  - Exposes a development tester when enabled.
- **Server connector**
  - Adds a shared Socket.IO client with typed inbound subscriptions, unsubscribe callbacks, and configurable endpoints.
  - Stores role-specific session tokens and queues joins while the handshake completes.
  - Limits automatic retries before joining and allows ongoing retries after joining.
  - Supports optional event logging.
- **SDK**
  - Adds version 1 controller layouts with optional descriptions and extends the existing button, D-pad, and choice contracts with joystick, touchpad, text, and drawing.
  - Adds action validation, group-targeted layouts, and broadcast private data.
  - Supports turns and achievements.
  - Adds a catalogue loader that reports invalid and duplicate manifests.
  - Provides compiled exports for Node alongside source exports for bundlers.
- **Simulator**
  - Tracks current turns and achievements and delivers per-player turn and achievement messages.
  - Generates bot inputs for all seven SDK component kinds.
  - Adds simulator coverage for the new behavior.
- **Test game**
  - Adds Tally Race, an SDK-driven game where the first player to ten taps wins.
  - Builds the game into the console's public game directory before starting Vite or building for production.
  - Includes manifest, game logic, and end-to-end simulation tests.
- **Tooling and documentation**
  - Adds root scripts for starting the full development stack and individual services.
  - Adds shared environment defaults and Docker files for the backend.
  - Updates workspace dependencies and ignore rules.
  - Adds server protocol and lifecycle guides.
  - Adds package READMEs and updates the root README.
  - Adds architecture decision records for the original spatial navigation choice and its replacement.
  - Adds server HTTP and realtime tests and spatial navigation selection tests, and expands SDK tests.

### Deletions

- **Shared web workspace**
  - Removed the shared web landing page.
  - Removed the simulator-backed browser developer page with virtual controllers and message logs.
  - Removed the old shared app shell, theme, and UI components.
- **Console**
  - Removed the old main menu and fullscreen toggle.
  - Removed mock game rules and readiness panels, and session-stored game selection.
- **Tests and CI**
  - Removed the old web workspace's Playwright configuration, navigation spec, and dedicated GitHub Actions workflow.
  - Removed React unit tests for the console, controller, developer page, and shared UI.
