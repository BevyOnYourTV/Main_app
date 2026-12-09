import { io } from 'socket.io-client';
import { createEnvelope } from './envelop.js';
import type { Envelope } from './envelop.js';
import handleConsoleEvents from './console.js';
import type { ServerEventPayloads } from './events.js';

type Role = 'console' | 'controller';

const controllerJoinRetryLimit = 3;

const sessionTokenKeys = {
  console: 'realtimeConsoleSessionToken',
  controller: 'realtimeControllerSessionToken',
};

type ConnectionOptions = {
  /** Resume a saved controller's room and call this if the room cannot be restored. */
  onRoomResumeFailure?: () => void;
};

export type Connector = {
  connect: (role: Role, options?: ConnectionOptions) => void;
  closeConnection: () => void;
  /** Listen for a server event and return a function that removes this listener. */
  on: <Event extends keyof ServerEventPayloads>(
    event: Event,
    handler: (payload: ServerEventPayloads[Event]) => void,
  ) => () => void;
  joinRoom: (roomCode: string, nickname?: string, avatarUrl?: string | null) => void;
  sendEvent: (event: string, payload: unknown) => void;
};

/**
 * Creates a Socket.IO connector for the console or controller. Call
 * `connect('console')` or `connect('controller')` to open the connection.
 *
 * @param onRoomCodeChange Receives the room code on `room:state` and `null` on disconnect.
 * @param debug Enables logging of socket events and connection status. Defaults to `false`.
 * @param endpoint Socket.IO namespace URL. Defaults to `http://localhost:3000/realtime`.
 */
export function init_connector(
  onRoomCodeChange?: (roomCode: string | null) => void,
  debug: boolean = false,
  endpoint = 'http://localhost:3000/realtime',
) : Connector {
  const socket = io(endpoint, { autoConnect: false });
  let role: Role;
  let resumingSession = false;
  let sessionReady = false;
  let onRoomResumeFailure: (() => void) | undefined;
  let pendingJoin: { roomCode: string; nickname: string; avatarUrl: string | null } | undefined;

  function logEvent(direction: 'Received' | 'Sent', event: string, args: unknown[]) {
    const label = `[server-connector] ${direction} ${event}`;
    if (event === 'session:ready' || event === 'session:reconnect') {
      console.log(label);
    } else {
      console.log(label, ...args);
    }
  }

  if (debug) {
    socket.onAny((event: string, ...args: unknown[]) => logEvent('Received', event, args));
    socket.onAnyOutgoing((event: string, ...args: unknown[]) => logEvent('Sent', event, args));
    socket.on('connect', () => console.log('[server-connector] Connected as', role));
    socket.on('disconnect', (reason) => console.log('[server-connector] Disconnected', reason));
    socket.on('connect_error', (error) => console.log('[server-connector] Connection failed', error.message));
  }

  function startSession() {
    socket.emit('session:hello', createEnvelope({ role }));
  }

  function on<Event extends keyof ServerEventPayloads>(
    event: Event,
    handler: (payload: ServerEventPayloads[Event]) => void,
  ): () => void {
    const listener = ({ payload }: Envelope<ServerEventPayloads[Event]>) => handler(payload);
    socket.on<keyof ServerEventPayloads>(event, listener);
    return () => {
      socket.off<keyof ServerEventPayloads>(event, listener);
    };
  }

  function failRoomResume() {
    const notify = onRoomResumeFailure;
    closeConnection();
    notify?.();
  }

  socket.on('connect', () => {
    const sessionToken = sessionStorage.getItem(sessionTokenKeys[role]);
    resumingSession = Boolean(sessionToken);

    if (resumingSession) {
      socket.emit('session:reconnect', createEnvelope({ sessionToken }));
    } else if (onRoomResumeFailure) {
      failRoomResume();
    } else {
      startSession();
    }
  });

  socket.on('session:ready', ({ payload }: Envelope<{ sessionToken: string; playerId?: string }>) => {
    resumingSession = false;
    sessionReady = true;
    sessionStorage.setItem(sessionTokenKeys[role], payload.sessionToken);

    if (onRoomResumeFailure && !payload.playerId) {
      failRoomResume();
      return;
    }

    // The gateway includes the host's playerId when it restores the console's room.
    if (role === 'console' && !payload.playerId) {
      socket.emit('room:create', createEnvelope({}));
    }
    if (role === 'controller' && pendingJoin) {
      socket.emit('room:join', createEnvelope(pendingJoin));
      pendingJoin = undefined;
    }
  });

  socket.on('error', ({ payload }: Envelope<{ code: string }>) => {
    if (resumingSession && payload.code === 'UNAUTHORIZED') {
      resumingSession = false;
      sessionStorage.removeItem(sessionTokenKeys[role]);
      if (onRoomResumeFailure) {
        failRoomResume();
      } else {
        startSession();
      }
    } else if (!debug) {
      console.log('Socket error:', payload);
    }
  });

  socket.on('room:state', ({ payload }: Envelope<{ roomCode: string }>) => {
    if (role === 'controller') socket.io.reconnectionAttempts(Infinity);
    onRoomCodeChange?.(payload.roomCode);
  });

  socket.on('disconnect', (reason) => {
    sessionReady = false;
    onRoomCodeChange?.(null);
    if (onRoomResumeFailure && reason === 'io server disconnect') {
      socket.connect();
    }
  });

  socket.io.on('reconnect_failed', () => {
    // Disconnect to let the next explicit connect call start a fresh attempt.
    closeConnection();
    if (debug) console.warn('[server-connector] Connection retry limit reached');
  });

  function connect(nextRole: Role, options?: ConnectionOptions) {
    onRoomResumeFailure = nextRole === 'controller' ? options?.onRoomResumeFailure : undefined;
    if (onRoomResumeFailure) {
      if (!sessionStorage.getItem(sessionTokenKeys.controller)) {
        failRoomResume();
        return;
      }
      socket.io.reconnectionAttempts(Infinity);
    }
    if (socket.active) return;
    role = nextRole;
    socket.io.reconnectionAttempts(
      role === 'controller' && !onRoomResumeFailure ? controllerJoinRetryLimit : Infinity,
    );
    socket.connect();
  }

  function closeConnection() {
    onRoomResumeFailure = undefined;
    resumingSession = false;
    sessionReady = false;
    pendingJoin = undefined;
    socket.disconnect();
  }

  function joinRoom(roomCode: string, nickname: string = 'Player', avatarUrl: string | null = null) {
    if (role !== 'controller') {
      console.log('Only controllers can join rooms.');
      return;
    }
    const payload = { roomCode, nickname, avatarUrl };
    if (!sessionReady) {
      pendingJoin = payload;
      return;
    }
    socket.emit('room:join', createEnvelope(payload));
  }

  function sendEvent(event: string, payload: unknown) {
    if (!sessionReady) {
      console.log('Cannot send event, session not ready.');
      return;
    }
    socket.emit(event, createEnvelope(payload));
  }

  return { connect, closeConnection, on, joinRoom, sendEvent };
}
