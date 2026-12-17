# Server connector

`@platform/server-connector` is a browser package for connecting a console or controller to the Socket.IO server. It handles the session handshake, attempts to resume a saved session, and reports the current room code to the app.

## Start the server

From `Main_app`, run:

```bash
npm run start-server
```

The connector uses `http://localhost:3000/realtime`. The endpoint is fixed in the package, so the browser must be able to reach the server at that address. On a phone or another computer, `localhost` refers to that device.

## Connect from a workspace app

Declare `@platform/server-connector` as a dependency in the consuming workspace. The console app already declares it.

```ts
import { init_connector } from '@platform/server-connector';

const connector = init_connector((roomCode) => {
  console.log('Current room code', roomCode);
});

connector.connect('console');

// Call connector.closeConnection() when the app is done with the connection.
```

| API | Behavior |
| --- | --- |
| `init_connector(onRoomCodeChange?, options?)` | Creates a connector and registers its listeners. The connection starts when you call `connect`. |
| `connect('console')` | Connects as a console. If the server does not restore a room for the session, the connector requests a new one. |
| `connect('controller')` | Connects as a controller and establishes or resumes its session. Joining a room by code requires a separate app flow. |
| `closeConnection()` | Disconnects the socket and stops automatic reconnection. Call it when the owner of the connection unmounts or is done using it. |

The optional callback receives a `string` whenever the server sends `room:state`, including after room creation and successful room restoration. The same code can arrive more than once as the room state changes. The callback receives `null` on disconnect.

Session tokens are stored in browser `sessionStorage` separately for consoles and controllers. On reconnect, the connector attempts to resume the saved session. If the server rejects the token as unauthorized, the connector clears it and starts a fresh session. Closing the connection keeps the saved token available for a later resume attempt.

## Trace connector events

The connector uses `console.log` in the browser developer console. Tracing is off by default. To enable it for the current tab, run this in the browser developer console and reload the page:

```js
sessionStorage.setItem('debugServerConnector', 'true');
```

Run `sessionStorage.removeItem('debugServerConnector')` and reload to turn tracing off. You can also override the browser setting by passing `{ debug: true }` or `{ debug: false }` as the second argument to `init_connector`.

Tracing covers incoming and outgoing Socket.IO events and connection lifecycle events for both roles. The connector logs the event names alone for `session:ready` and `session:reconnect` to keep session tokens private.
