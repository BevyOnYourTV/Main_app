import { describe, expect, it, vi } from 'vitest';
import { RealtimeGateway } from './realtime.gateway.js';
import { PROTOCOL_VERSION } from '../protocol/realtime-protocol.schema.js';

function createSocket(id: string) {
  const emitted: Array<{ event: string; data: unknown }> = [];
  const socket = {
    id,
    data: {} as Record<string, unknown>,
    emit: vi.fn((event: string, data: unknown) => {
      emitted.push({ event, data });
      return true;
    }),
    join: vi.fn(async () => undefined),
    leave: vi.fn(async () => undefined),
    disconnect: vi.fn(),
    onAny: vi.fn(),
    to: vi.fn(() => ({ emit: vi.fn() })),
  };
  return { socket, emitted };
}

const envelope = (payload: unknown) => ({
  v: PROTOCOL_VERSION,
  timestamp: Date.now(),
  payload,
});

function eventData<T>(events: Array<{ event: string; data: unknown }>, event: string): T {
  const item = events.find((candidate) => candidate.event === event);
  if (!item) throw new Error(`Expected ${event} event`);
  return item.data as T;
}

describe('RealtimeGateway', () => {
  it('authenticates console and controller, creates a room, and routes validated input', () => {
    const gateway = new RealtimeGateway();
    const { socket: consoleSocket, emitted: consoleEvents } = createSocket('console-1');
    const { socket: controllerSocket, emitted: controllerEvents } = createSocket('controller-1');
    const socketMap = new Map([
      [consoleSocket.id, consoleSocket],
      [controllerSocket.id, controllerSocket],
    ]);
    const broadcast = vi.fn();
    const debug = vi.fn();
    const warn = vi.fn();
    Object.assign(gateway, {
      logger: { debug, warn },
      server: {
        sockets: socketMap,
        to: vi.fn(() => ({ emit: (event: string, data: unknown) => broadcast(event, data) })),
      },
    });

    gateway.handleConnection(consoleSocket as never);
    gateway.handleHello(consoleSocket as never, envelope({ role: 'console' }));
    gateway.handleCreateRoom(consoleSocket as never, envelope({}));
    const created = consoleEvents.find(({ event }) => event === 'room:created')?.data as {
      payload: { roomCode: string };
    };
    const roomCode = created.payload.roomCode;
    expect(roomCode).toMatch(/^[0-9]{6}$/);

    gateway.handleConnection(controllerSocket as never);
    gateway.handleHello(controllerSocket as never, envelope({ role: 'controller' }));
    gateway.handleJoinRoom(controllerSocket as never, envelope({ roomCode, nickname: '  Alex  ' }));
    const joined = controllerEvents.find(({ event }) => event === 'room:joined')?.data as {
      payload: { playerId: string };
    };
    expect(joined.payload.playerId).toBeTruthy();
    expect(broadcast).toHaveBeenCalledWith('room:state', expect.objectContaining({ payload: expect.objectContaining({ roomCode }) }));

    gateway.handleGameMessage(consoleSocket as never, envelope({
      type: 'set-controller',
      playerId: joined.payload.playerId,
      layout: {
        components: [
          { kind: 'dpad', id: 'dpad1', label: 'D-Pad 1' },
          { kind: 'button', id: 'confirmButton', label: 'Confirm' },
        ],
      },
    }));
    expect(eventData(controllerEvents, 'game:layout')).toMatchObject({
      payload: { playerId: joined.payload.playerId },
    });

    gateway.handleStartGame(consoleSocket as never, envelope({ gameId: 'test-game' }));
    gateway.handleGameMessage(consoleSocket as never, envelope({
      type: 'set-controller',
      layout: {
        components: [
          { kind: 'button', id: 'tap', label: 'Tap' },
          { kind: 'dpad', id: 'move', label: 'Move' },
        ],
      },
    }));
    expect(controllerEvents.some(({ event }) => event === 'game:layout')).toBe(true);
    gateway.handleControllerInput(controllerSocket as never, envelope({
      type: 'action',
      action: { componentId: 'tap', value: { kind: 'button', pressed: true } },
    }));

    expect(eventData(consoleEvents, 'player:action')).toMatchObject({
      payload: { playerId: joined.payload.playerId, action: { componentId: 'tap' } },
    });
    gateway.handleControllerInput(controllerSocket as never, envelope({
      type: 'action',
      action: { componentId: 'confirmButton', value: { kind: 'button', pressed: true } },
    }));
    expect(warn).toHaveBeenCalledWith(
      `[CTR] Rejected controller action room=${roomCode} player=${joined.payload.playerId} reason=unknown-component componentId="confirmButton" activeComponentIds=["tap","move"]`,
    );
    expect(debug).toHaveBeenCalledWith('Socket connected socket=console-');
    expect(debug).toHaveBeenCalledWith(expect.stringMatching(/^\[CSL\] Room created/));
    expect(debug).toHaveBeenCalledWith(expect.stringMatching(/^\[CTR\] Controller joined/));
    expect(debug).toHaveBeenCalledWith(
      `[CSL] Controller layout updated room=${roomCode} target=all recipients=1 componentIds=["tap","move"]`,
    );
  });

  it('rejects unauthenticated and malformed messages with a versioned error', () => {
    const gateway = new RealtimeGateway();
    const { socket, emitted } = createSocket('untrusted');
    Object.assign(gateway, {
      server: { sockets: new Map([[socket.id, socket]]), to: vi.fn(() => ({ emit: vi.fn() })) },
    });
    gateway.handleConnection(socket as never);
    gateway.handleCreateRoom(socket as never, envelope({}));
    const error = emitted.find(({ event }) => event === 'error')?.data as {
      v: number;
      payload: { code: string };
    };
    expect(error.v).toBe(PROTOCOL_VERSION);
    expect(error.payload.code).toBe('UNAUTHORIZED');
  });

  it('resumes the authenticated session and restores its room after a transport drop', () => {
    const gateway = new RealtimeGateway();
    const { socket: host, emitted: hostEvents } = createSocket('host');
    const { socket: firstConnection, emitted: firstEvents } = createSocket('player-old');
    const socketMap = new Map<string, ReturnType<typeof createSocket>['socket']>([
      [host.id, host],
      [firstConnection.id, firstConnection],
    ]);
    Object.assign(gateway, {
      server: { sockets: socketMap, to: vi.fn(() => ({ emit: vi.fn() })) },
    });

    gateway.handleConnection(host as never);
    gateway.handleHello(host as never, envelope({ role: 'console' }));
    gateway.handleCreateRoom(host as never, envelope({}));
    const roomCode = eventData<{ payload: { roomCode: string } }>(hostEvents, 'room:created').payload.roomCode;

    gateway.handleConnection(firstConnection as never);
    gateway.handleHello(firstConnection as never, envelope({ role: 'controller' }));
    gateway.handleJoinRoom(firstConnection as never, envelope({ roomCode, nickname: 'Alex' }));
    const playerId = eventData<{ payload: { playerId: string } }>(firstEvents, 'room:joined').payload.playerId;
    const token = eventData<{ payload: { sessionToken: string } }>(firstEvents, 'session:ready').payload.sessionToken;
    gateway.handleGameMessage(host as never, envelope({
      type: 'set-controller',
      layout: { components: [{ kind: 'button', id: 'jump', label: 'Jump' }] },
    }));

    gateway.handleDisconnect(firstConnection as never);
    socketMap.delete(firstConnection.id);
    const { socket: resumed, emitted: resumedEvents } = createSocket('player-new');
    socketMap.set(resumed.id, resumed);
    gateway.handleConnection(resumed as never);
    gateway.handleReconnect(resumed as never, envelope({ sessionToken: token }));

    const resumedSession = resumedEvents.find(({ event }) => event === 'session:ready')?.data as {
      payload: { sessionToken: string; playerId?: string };
    };
    expect(resumedSession.payload.sessionToken).toBe(token);
    expect(resumedSession.payload.playerId).toBe(playerId);
    expect(resumed.join).toHaveBeenCalledWith(roomCode);
    expect(resumedEvents.some(({ event }) => event === 'game:layout')).toBe(true);
  });

  describe('room:promote', () => {
    function setupRoom() {
      const gateway = new RealtimeGateway();
      const host = createSocket('host');
      const sockets = new Map([[host.socket.id, host.socket]]);
      const broadcast = vi.fn();
      Object.assign(gateway, { server: { sockets, to: () => ({ emit: broadcast }) } });
      gateway.handleConnection(host.socket as never);
      gateway.handleHello(host.socket as never, envelope({ role: 'console' }));
      gateway.handleCreateRoom(host.socket as never, envelope({}));
      const { roomCode, hostId } = eventData<{ payload: { roomCode: string; hostId: string } }>(
        host.emitted, 'room:created',
      ).payload;

      function join(nickname: string) {
        const { socket, emitted } = createSocket(nickname);
        sockets.set(socket.id, socket);
        gateway.handleConnection(socket as never);
        gateway.handleHello(socket as never, envelope({ role: 'controller' }));
        gateway.handleJoinRoom(socket as never, envelope({ roomCode, nickname }));
        const { playerId } = eventData<{ payload: { playerId: string } }>(emitted, 'room:joined').payload;
        return { socket, playerId };
      }

      const first = join('Alex');
      const second = join('Sam');
      broadcast.mockClear();
      return { gateway, host, sockets, broadcast, first, second, hostId, roomCode };
    }

    it('transfers command authority without changing the host or removing a player', () => {
      const { gateway, host, broadcast, first, second, hostId, roomCode } = setupRoom();
      gateway.handlePromote(host.socket as never, envelope({ playerId: second.playerId }));
      expect(broadcast).toHaveBeenCalledExactlyOnceWith('room:state', expect.objectContaining({
        v: PROTOCOL_VERSION,
        payload: {
          roomCode, hostId, masterControllerId: second.playerId, status: 'waiting',
          players: [{ id: first.playerId, name: 'Alex' }, { id: second.playerId, name: 'Sam' }],
        },
      }));

      const command = envelope({ command: 'confirm' });
      gateway.handleControllerCommand(first.socket as never, command);
      expect(first.socket.emit).toHaveBeenLastCalledWith('error', expect.objectContaining({
        payload: expect.objectContaining({ code: 'UNAUTHORIZED' }),
      }));
      gateway.handleControllerCommand(second.socket as never, command);
      expect(host.socket.emit).toHaveBeenLastCalledWith('screen:command', expect.objectContaining({
        payload: { controllerId: second.playerId, command: 'confirm' },
      }));
      gateway.handlePromote(second.socket as never, envelope({ playerId: first.playerId }));
      expect(broadcast).toHaveBeenLastCalledWith('room:state', expect.objectContaining({
        payload: expect.objectContaining({ masterControllerId: first.playerId }),
      }));
    });

    it('keeps the promoted master on reconnect and re-elects on departure', () => {
      const { gateway, host, sockets, broadcast, first, second } = setupRoom();
      gateway.handlePromote(host.socket as never, envelope({ playerId: second.playerId }));
      const sessionToken = second.socket.data.sessionToken;
      gateway.handleDisconnect(second.socket as never);
      sockets.delete(second.socket.id);
      const { socket: resumed } = createSocket('resumed');
      sockets.set(resumed.id, resumed);
      gateway.handleConnection(resumed as never);
      gateway.handleReconnect(resumed as never, envelope({ sessionToken }));
      gateway.handleControllerCommand(resumed as never, envelope({ command: 'left' }));
      expect(host.socket.emit).toHaveBeenLastCalledWith('screen:command', expect.objectContaining({
        payload: { controllerId: second.playerId, command: 'left' },
      }));

      gateway.handleLeaveRoom(resumed as never, envelope({}));
      expect(broadcast).toHaveBeenLastCalledWith('room:state', expect.objectContaining({
        payload: expect.objectContaining({ masterControllerId: first.playerId }),
      }));
    });

    it('rejects unauthorized, unknown and disconnected targets and ignores repeat promotions', () => {
      const { gateway, host, broadcast, sockets, first, second } = setupRoom();
      gateway.handlePromote(second.socket as never, envelope({ playerId: second.playerId }));
      expect(second.socket.emit).toHaveBeenLastCalledWith('error', expect.objectContaining({
        payload: expect.objectContaining({ code: 'UNAUTHORIZED' }),
      }));
      gateway.handlePromote(host.socket as never, envelope({ playerId: first.playerId }));
      gateway.handlePromote(host.socket as never, envelope({ playerId: 'not-in-room' }));
      expect(host.socket.emit).toHaveBeenLastCalledWith('error', expect.objectContaining({
        payload: expect.objectContaining({ code: 'ROOM_NOT_FOUND' }),
      }));
      sockets.delete(second.socket.id);
      gateway.handlePromote(first.socket as never, envelope({ playerId: second.playerId }));
      expect(first.socket.emit).toHaveBeenLastCalledWith('error', expect.objectContaining({
        payload: expect.objectContaining({ code: 'CONFLICT' }),
      }));
      expect(broadcast).not.toHaveBeenCalled();
    });
  });

  it('routes turns and achievements privately to each controller', () => {
    const gateway = new RealtimeGateway();
    const { socket: host, emitted: hostEvents } = createSocket('host');
    const socketMap = new Map<string, ReturnType<typeof createSocket>['socket']>([[host.id, host]]);
    Object.assign(gateway, {
      server: { sockets: socketMap, to: vi.fn(() => ({ emit: vi.fn() })) },
    });
    gateway.handleConnection(host as never);
    gateway.handleHello(host as never, envelope({ role: 'console' }));
    gateway.handleCreateRoom(host as never, envelope({}));
    const roomCode = eventData<{ payload: { roomCode: string } }>(hostEvents, 'room:created').payload.roomCode;
    const join = (id: string, nickname: string) => {
      const { socket, emitted } = createSocket(id);
      socketMap.set(socket.id, socket);
      gateway.handleConnection(socket as never);
      gateway.handleHello(socket as never, envelope({ role: 'controller' }));
      gateway.handleJoinRoom(socket as never, envelope({ roomCode, nickname }));
      const playerId = eventData<{ payload: { playerId: string } }>(emitted, 'room:joined').payload.playerId;
      return { emitted, playerId };
    };
    const payloadsOf = (events: Array<{ event: string; data: unknown }>, event: string) =>
      events.filter((item) => item.event === event).map((item) => (item.data as { payload: unknown }).payload);
    const alex = join('alex', 'Alex');
    const sam = join('sam', 'Sam');

    gateway.handleGameMessage(host as never, envelope({ type: 'turn', playerId: sam.playerId }));
    gateway.handleGameMessage(host as never, envelope({ type: 'turn', playerId: 'nobody' }));
    gateway.handleGameMessage(host as never, envelope({ type: 'achievement', playerId: alex.playerId, achievementId: 'first-win' }));
    const late = join('late', 'Lou');

    expect(payloadsOf(alex.emitted, 'game:turn')).toEqual([{ isYourTurn: false }]);
    expect(payloadsOf(sam.emitted, 'game:turn')).toEqual([{ isYourTurn: true }]);
    expect(payloadsOf(late.emitted, 'game:turn')).toEqual([{ isYourTurn: false }]);
    expect(payloadsOf(alex.emitted, 'game:achievement')).toEqual([{ achievementId: 'first-win' }]);
    expect(payloadsOf(sam.emitted, 'game:achievement')).toEqual([]);
  });
});
