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

function createControllerRoom() {
  const gateway = new RealtimeGateway();
  const broadcast = vi.fn();
  const { socket: host, emitted: hostEvents } = createSocket('host');
  const socketMap = new Map<string, ReturnType<typeof createSocket>['socket']>([[host.id, host]]);
  Object.assign(gateway, {
    server: { sockets: socketMap, to: vi.fn(() => ({ emit: broadcast })) },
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
  return { gateway, host, join, payloadsOf, broadcast };
}

describe('RealtimeGateway', () => {
  it('freezes the latest scores at game end and clears them for a replay', () => {
    const { gateway, host, join, broadcast } = createControllerRoom();
    const alex = join('a', 'Alex');
    const sam = join('b', 'Sam');
    const start = () => gateway.handleStartGame(host as never, envelope({ gameId: 'test-game' }));
    const end = () => gateway.handleGameMessage(host as never, envelope({ type: 'lifecycle', phase: 'end' }));
    const latestState = () => broadcast.mock.calls.filter(([event]) => event === 'room:state').at(-1)?.[1].payload;
    start();
    for (const points of [2, 5]) {
      gateway.handleGameMessage(host as never, envelope({ type: 'score', playerId: sam.playerId, points }));
    }
    end();
    const results = [
      { playerId: sam.playerId, name: 'Sam', points: 5 },
      { playerId: alex.playerId, name: 'Alex', points: 0 },
    ];
    expect(latestState()).toMatchObject({ status: 'finished', results });
    join('c', 'Jo');
    expect(latestState().results).toEqual(results);
    start();
    expect(latestState().results).toBeUndefined();
    end();
    expect(latestState().results.map(({ points }: { points: number }) => points)).toEqual([0, 0, 0]);
  });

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

    expect(eventData(controllerEvents, 'game:layout')).toMatchObject({
      payload: {
        playerId: joined.payload.playerId,
        layout: { components: [{ kind: 'dpad' }, { kind: 'button', id: 'confirmButton' }] },
      },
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

  it('blocks gameplay input until the master controller resumes the game', () => {
    const gateway = new RealtimeGateway();
    const { socket: host, emitted } = createSocket('host');
    const { socket: phone } = createSocket('phone');
    Object.assign(gateway, {
      server: { sockets: new Map([[host.id, host], [phone.id, phone]]), to: () => ({ emit: vi.fn() }) },
    });
    gateway.handleConnection(host as never);
    gateway.handleHello(host as never, envelope({ role: 'console' }));
    gateway.handleCreateRoom(host as never, envelope({}));
    const { roomCode } = eventData<{ payload: { roomCode: string } }>(emitted, 'room:created').payload;
    gateway.handleConnection(phone as never);
    gateway.handleHello(phone as never, envelope({ role: 'controller' }));
    gateway.handleJoinRoom(phone as never, envelope({ roomCode, nickname: 'Ada' }));
    gateway.handleStartGame(host as never, envelope({ gameId: 'racer-game' }));

    gateway.handleGameMessage(host as never, envelope({
      type: 'set-controller', layout: { components: [{ id: 'left', kind: 'button', label: 'Left' }] },
    }));
    const steer = () => gateway.handleControllerInput(phone as never, envelope({
      type: 'action', action: { componentId: 'left', value: { kind: 'button', pressed: true } },
    }));
    gateway.handleControllerGameControl(phone as never, envelope({ action: 'pause' }));
    steer();
    expect(emitted.some(item => item.event === 'player:action')).toBe(false);
    gateway.handleControllerGameControl(phone as never, envelope({ action: 'resume' }));
    steer();
    expect(eventData(emitted, 'player:action')).toMatchObject({ payload: { action: { componentId: 'left' } } });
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
    gateway.handleStartGame(host as never, envelope({ gameId: 'test-game' }));
    gateway.handleGameMessage(host as never, envelope({
      type: 'set-controller',
      layout: { components: [{ kind: 'button', id: 'jump', label: 'Jump' }] },
    }));

    gateway.handleControllerGameControl(firstConnection as never, envelope({ action: 'pause' }));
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
    expect(eventData(resumedEvents, 'game:layout')).toMatchObject({
      payload: { layout: { components: [{ kind: 'dpad' }, { id: 'confirmButton' }] } },
    });
    gateway.handleControllerGameControl(resumed as never, envelope({ action: 'resume' }));
    expect(resumedEvents.at(-1)).toMatchObject({
      event: 'game:layout', data: { payload: { layout: { components: [{ id: 'jump' }] } } },
    });
  });

  it('keeps navigation separate from shared and personal game layouts across SDK pause and resume', () => {
    const { gateway, host, join, payloadsOf } = createControllerRoom();
    const alex = join('alex', 'Alex');
    const sam = join('sam', 'Sam');

    const game = (payload: unknown) => gateway.handleGameMessage(host as never, envelope(payload));
    const layout = (id: string) => ({ components: [{ id, kind: 'button', label: id }] });
    const lastLayout = (phone: typeof alex) => payloadsOf(phone.emitted, 'game:layout').at(-1);
    expect(lastLayout(sam)).toBeUndefined();
    gateway.handleStartGame(host as never, envelope({ gameId: 'race' }));
    game({ type: 'set-controller', layout: layout('left') });
    game({ type: 'set-controller', playerId: alex.playerId, layout: layout('right') });
    game({ type: 'lifecycle', phase: 'pause' });
    const navigation = lastLayout(alex);
    expect(navigation).toMatchObject({ layout: { components: [{ kind: 'dpad' }, { id: 'confirmButton' }] } });
    expect(lastLayout(sam)).toEqual({ layout: layout('left') });
    game({ type: 'set-controller', playerId: alex.playerId, layout: layout('boost') });
    expect(lastLayout(alex)).toBe(navigation);
    game({ type: 'lifecycle', phase: 'resume' });
    expect(lastLayout(alex)).toEqual({ playerId: alex.playerId, layout: layout('boost') });
    expect(lastLayout(sam)).toEqual({ layout: layout('left') });
    game({ type: 'lifecycle', phase: 'pause' });
    game({ type: 'set-controller', layout: layout('jump') });
    game({ type: 'lifecycle', phase: 'resume' });
    expect(lastLayout(alex)).toEqual({ layout: layout('jump') });
    game({ type: 'lifecycle', phase: 'end' });
    expect(lastLayout(alex)).toEqual(navigation);
    const count = payloadsOf(alex.emitted, 'game:layout').length;
    gateway.handleStartGame(host as never, envelope({ gameId: 'race' }));
    expect(payloadsOf(alex.emitted, 'game:layout')).toHaveLength(count);
  });

  it('gives the new master navigation during pause and discards old controls on game switch', () => {
    const { gateway, host, join, payloadsOf } = createControllerRoom();
    const master = join('alex', 'Alex');
    const other = join('sam', 'Sam');
    gateway.handleStartGame(host as never, envelope({ gameId: 'race' }));
    gateway.handleGameMessage(host as never, envelope({
      type: 'set-controller', layout: { components: [{ kind: 'button', id: 'go', label: 'Go' }] },
    }));
    gateway.handleGameMessage(host as never, envelope({ type: 'lifecycle', phase: 'pause' }));
    gateway.handleKick(host as never, envelope({ playerId: master.playerId }));
    const layouts = () => payloadsOf(other.emitted, 'game:layout');
    expect(layouts().at(-1)).toMatchObject({
      playerId: other.playerId, layout: { components: [{ kind: 'dpad' }, { id: 'confirmButton' }] },
    });
    const count = layouts().length;
    gateway.handleStartGame(host as never, envelope({ gameId: 'another-game' }));
    expect(layouts()).toHaveLength(count);
  });

  it('routes turns, achievements and vibrations privately to each controller', () => {
    const { gateway, host, join, payloadsOf } = createControllerRoom();
    const alex = join('alex', 'Alex');
    const sam = join('sam', 'Sam');

    gateway.handleGameMessage(host as never, envelope({ type: 'turn', playerId: sam.playerId }));
    gateway.handleGameMessage(host as never, envelope({ type: 'turn', playerId: 'nobody' }));
    gateway.handleGameMessage(host as never, envelope({ type: 'achievement', playerId: alex.playerId, achievementId: 'first-win' }));
    gateway.handleGameMessage(host as never, envelope({ type: 'vibrate', playerId: sam.playerId, pattern: [200, 100, 200] }));
    const late = join('late', 'Lou');

    expect(payloadsOf(alex.emitted, 'game:turn')).toEqual([{ isYourTurn: false }]);
    expect(payloadsOf(sam.emitted, 'game:turn')).toEqual([{ isYourTurn: true }]);
    expect(payloadsOf(late.emitted, 'game:turn')).toEqual([{ isYourTurn: false }]);
    expect(payloadsOf(alex.emitted, 'game:achievement')).toEqual([{ achievementId: 'first-win' }]);
    expect(payloadsOf(sam.emitted, 'game:achievement')).toEqual([]);
    expect(payloadsOf(sam.emitted, 'game:vibrate')).toEqual([{ pattern: [200, 100, 200] }]);
    expect(payloadsOf(alex.emitted, 'game:vibrate')).toEqual([]);
  });
});
