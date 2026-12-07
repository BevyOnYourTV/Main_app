import { io } from 'socket.io-client';
import { createEnvelope } from './envelop.js';
import type { Envelope } from './envelop.js';

type Role = 'console' | 'controller';

const sessionTokenKeys = {
  console: 'realtimeConsoleSessionToken',
  controller: 'realtimeControllerSessionToken',
};

export function init_connector(onRoomCodeChange?: (roomCode: string | null) => void) {
  const socket = io('http://localhost:3000/realtime', { autoConnect: false });
  let role: Role;
  let resumingSession = false;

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
    } else {
      console.error('Socket error:', payload.code);
    }
  });

  socket.on('room:created', ({ payload }: Envelope<{ roomCode: string }>) => {
    console.log('Room code:', payload.roomCode);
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

  return { connect, closeConnection };
}
