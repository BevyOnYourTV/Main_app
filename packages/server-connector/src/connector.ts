import { io } from 'socket.io-client';
import { createEnvelope } from './envelop.js';
import type { Envelope } from './envelop.js';

type Role = 'console' | 'controller';

const sessionTokenKeys = {
  console: 'realtimeConsoleSessionToken',
  controller: 'realtimeControllerSessionToken',
};

export function init_connector(
  onRoomCodeChange?: (roomCode: string | null) => void,
  debug: boolean = false,
) {
  const socket = io('http://localhost:3000/realtime', { autoConnect: false });
  let role: Role;
  let resumingSession = false;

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

  socket.on('connect', () => {
    const sessionToken = sessionStorage.getItem(sessionTokenKeys[role]);
    resumingSession = Boolean(sessionToken);

    if (resumingSession) {
      socket.emit('session:reconnect', createEnvelope({ sessionToken }));
    } else {
      startSession();
    }
  });

  socket.on('session:ready', ({ payload }: Envelope<{ sessionToken: string; playerId?: string }>) => {
    resumingSession = false;
    sessionStorage.setItem(sessionTokenKeys[role], payload.sessionToken);

    // The gateway includes the host's playerId when it restores the console's room.
    if (role === 'console' && !payload.playerId) {
      socket.emit('room:create', createEnvelope({}));
    }
  });

  socket.on('error', ({ payload }: Envelope<{ code: string }>) => {
    if (resumingSession && payload.code === 'UNAUTHORIZED') {
      resumingSession = false;
      sessionStorage.removeItem(sessionTokenKeys[role]);
      startSession();
    } else if (!debug) {
      console.log('Socket error:', payload);
    }
  });

  socket.on('room:state', ({ payload }: Envelope<{ roomCode: string }>) => {
    onRoomCodeChange?.(payload.roomCode);
  });

  socket.on('disconnect', () => {
    onRoomCodeChange?.(null);
  });

  function connect(nextRole: Role) {
    if (socket.active) return;
    role = nextRole;
    socket.connect();
  }

  function closeConnection() {
    resumingSession = false;
    socket.disconnect();
  }

  function joinRoom(roomCode: string, nickname: string = 'Player', avatarUrl: string | null = null) {
    if (role !== 'controller') {
      console.log('Only controllers can join rooms.');
      return;
    }
    socket.emit('room:join', createEnvelope({ roomCode, nickname, avatarUrl }));
  }

  return { connect, closeConnection, joinRoom };
}
