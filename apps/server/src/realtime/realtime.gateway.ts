import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Injectable, Logger } from '@nestjs/common';
import { randomInt, randomUUID } from 'node:crypto';
import { Namespace, Socket } from 'socket.io';
import { z } from 'zod';
import type { ControllerLayout, Player, ScreenOutbound } from '../protocol/realtime-protocol.schema.js';
import { validateAction } from '@platform/sdk';
import {
  PROTOCOL_VERSION,
  realtimeClientSchemas,
  realtimeServerSchemas,
  type RealtimeClientEvent,
  type RealtimeServerEvent,
} from '../protocol/realtime-protocol.schema.js';
import { ROOM_CODE_DIGITS } from './realtime.types.js';

type Role = 'console' | 'controller';
type RoomStatus = 'waiting' | 'playing' | 'paused' | 'finished';
type SessionData = {
  role?: Role;
  sessionToken?: string;
  roomCode?: string;
  playerId?: string;
  authTimer?: ReturnType<typeof setTimeout>;
};
type ClientSocket = Socket & { data: SessionData };
type RoomPlayer = Player & { socketId: string };
type Room = {
  code: string;
  hostId: string;
  hostSocketId: string;
  masterControllerId?: string;
  players: Map<string, RoomPlayer>;
  status: RoomStatus;
  gameId?: string;
  navigationLayout: ControllerLayout;
  layout?: ControllerLayout;
  scores: Map<string, number>;
  results?: { playerId: string; name: string; points: number }[];
  playerLayouts: Map<string, ControllerLayout>;
  /** Player whose turn it is, or null when the game uses no turns or it is nobody's turn. */
  turnPlayerId: string | null;
};

const MAX_PLAYERS = 8;
const DISCONNECT_GRACE_MS = 30_000;
const CLIENT_EVENTS = new Set<string>([
  'session:hello', 'session:reconnect', 'room:create', 'room:join', 'room:leave',
  'room:kick', 'game:start', 'game:input', 'game:message', 'controller:command', 'controller:game-control', 'ping',
]);

@Injectable()
@WebSocketGateway({
  namespace: '/realtime',
  cors: {
    origin: process.env.CLIENT_ORIGINS?.trim()
      ? process.env.CLIENT_ORIGINS.split(',').map((origin) => origin.trim()).filter(Boolean)
      : true,
    credentials: true,
  },
  maxHttpBufferSize: 64 * 1024,
})
export class RealtimeGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  private server!: Namespace;

  private readonly logger = new Logger(RealtimeGateway.name);
  private readonly rooms = new Map<string, Room>();
  private readonly sessions = new Map<string, { role: Role; socketId: string }>();
  private readonly disconnectTimers = new Map<string, ReturnType<typeof setTimeout>>();

  handleConnection(client: Socket): void {
    const socket = client as ClientSocket;
    socket.data = {};
    socket.data.authTimer = setTimeout(() => {
      if (!socket.data.role) socket.disconnect(true);
    }, 5_000);
    socket.data.authTimer.unref?.();
    socket.onAny((event: string) => {
      if (!CLIENT_EVENTS.has(event)) {
        this.logger.warn(`${this.roleLogPrefix(socket)}Rejected unknown event event=${event.slice(0, 64)} socket=${this.socketTag(socket.id)}`);
        this.sendError(socket, 'error', 'INVALID_PAYLOAD', `Unknown event: ${event.slice(0, 64)}`);
      }
    });
    this.logger.debug(`Socket connected socket=${this.socketTag(socket.id)}`);
  }

  handleDisconnect(client: Socket): void {
    const socket = client as ClientSocket;
    if (socket.data.authTimer) clearTimeout(socket.data.authTimer);
    const sessionToken = socket.data.sessionToken;
    if (sessionToken) {
      const roomCode = socket.data.roomCode;
      const timer = setTimeout(() => {
        if (roomCode) this.removeFromRoom(socket);
        this.sessions.delete(sessionToken);
        this.disconnectTimers.delete(socket.id);
        this.logger.debug(`${this.roleLogPrefix(socket)}Session expired after disconnect grace period role=${socket.data.role ?? 'unknown'} room=${roomCode ?? 'none'} socket=${this.socketTag(socket.id)}`);
      }, DISCONNECT_GRACE_MS);
      timer.unref?.();
      this.disconnectTimers.set(socket.id, timer);
    }
    this.logger.debug(`${this.roleLogPrefix(socket)}Socket disconnected role=${socket.data.role ?? 'unauthenticated'} room=${socket.data.roomCode ?? 'none'} socket=${this.socketTag(socket.id)}`);
  }

  @SubscribeMessage('session:hello')
  handleHello(@ConnectedSocket() client: Socket, @MessageBody() input: unknown): void {
    const socket = client as ClientSocket;
    const parsed = realtimeClientSchemas['session:hello'].safeParse(input);
    if (!parsed.success) {
      this.logger.warn(`${this.roleLogPrefix(socket)}Rejected invalid handshake socket=${this.socketTag(socket.id)}`);
      this.sendError(socket, 'error', 'PROTOCOL_ERROR', 'Invalid or unsupported protocol version', this.details(parsed.error));
      return;
    }
    if (socket.data.role) {
      this.logger.warn(`${this.roleLogPrefix(socket)}Rejected duplicate authentication role=${socket.data.role} socket=${this.socketTag(socket.id)}`);
      return this.sendError(socket, 'error', 'CONFLICT', 'Session is already authenticated');
    }

    const role = parsed.data.payload.role;
    const sessionToken = randomUUID() + randomUUID();
    if (socket.data.authTimer) clearTimeout(socket.data.authTimer);
    socket.data = { role, sessionToken };
    this.sessions.set(sessionToken, { role, socketId: socket.id });
    this.emit(socket, 'session:ready', { role, sessionToken });
    this.logger.debug(`${this.roleLogPrefix(socket)}Session authenticated role=${role} socket=${this.socketTag(socket.id)}`);
  }

  @SubscribeMessage('room:create')
  handleCreateRoom(@ConnectedSocket() client: Socket, @MessageBody() input: unknown): void {
    const socket = client as ClientSocket;
    if (!this.parseClientEvent(socket, 'room:create', input)) return;
    if (socket.data.role !== 'console') return this.sendError(socket, 'error', 'UNAUTHORIZED', 'Only a console can create a room');

    this.leaveRoom(socket);
    const code = this.generateRoomCode();
    const hostId = randomUUID();
    const room: Room = {
      code,
      hostId,
      hostSocketId: socket.id,
      players: new Map(),
      navigationLayout: {
        components: [
          { id: 'dpad1', kind: 'dpad', label: 'D-Pad 1' },
          { id: 'confirmButton', kind: 'button', label: 'confirm' },
        ],
      },
      scores: new Map(),
      playerLayouts: new Map(),
      status: 'waiting',
      turnPlayerId: null,
    };
    this.rooms.set(code, room);
    socket.data.roomCode = code;
    socket.data.playerId = hostId;
    void socket.join(code);
    this.emit(socket, 'room:created', { roomCode: code, hostId });
    this.broadcastRoomState(room);
    this.logger.debug(`${this.roleLogPrefix(socket)}Room created room=${code} host=${this.socketTag(socket.id)}`);
  }

  @SubscribeMessage('room:join')
  handleJoinRoom(@ConnectedSocket() client: Socket, @MessageBody() input: unknown): void {
    const socket = client as ClientSocket;
    const parsed = this.parseClientEvent(socket, 'room:join', input);
    if (!parsed) return;
    if (socket.data.role !== 'controller') return this.sendError(socket, 'error', 'UNAUTHORIZED', 'Only a controller can join as a player');

    const room = this.rooms.get(parsed.payload.roomCode);
    if (!room) return this.sendError(socket, 'error', 'ROOM_NOT_FOUND', 'Room not found');
    if (room.players.size >= MAX_PLAYERS) return this.sendError(socket, 'error', 'ROOM_FULL', 'Room is full');
    this.leaveRoom(socket);

    const player: RoomPlayer = {
      id: randomUUID(),
      name: this.filterNickname(parsed.payload.nickname),
      ...(parsed.payload.avatar ? { avatar: parsed.payload.avatar } : {}),
      socketId: socket.id,
    };
    if (!player.name) return this.sendError(socket, 'error', 'INVALID_PAYLOAD', 'Nickname is empty after filtering');
    room.players.set(player.id, player);
    if (!room.masterControllerId) room.masterControllerId = player.id;
    socket.data.roomCode = room.code;
    socket.data.playerId = player.id;
    void socket.join(room.code);

    this.emit(socket, 'room:joined', {
      roomCode: room.code,
      playerId: player.id,
      hostId: room.hostId,
      masterControllerId: room.masterControllerId ?? null,
      players: this.publicPlayers(room),
    });
    socket.to(room.code).emit('player:joined', this.envelope('player:joined', { player: this.publicPlayer(player) }));
    this.broadcastRoomState(room);
    if (room.turnPlayerId !== null) this.emit(socket, 'game:turn', { isYourTurn: room.turnPlayerId === player.id });
    this.logger.debug(`${this.roleLogPrefix(socket)}Controller joined room=${room.code} player=${player.id} players=${room.players.size}/${MAX_PLAYERS}`);
  }

  @SubscribeMessage('session:reconnect')
  handleReconnect(@ConnectedSocket() client: Socket, @MessageBody() input: unknown): void {
    const socket = client as ClientSocket;
    const parsed = this.parseClientEvent(socket, 'session:reconnect', input, false);
    if (!parsed) return;
    const session = this.sessions.get(parsed.payload.sessionToken);
    if (!session) return this.sendError(socket, 'error', 'UNAUTHORIZED', 'Session cannot be resumed');
    if (this.server.sockets.has(session.socketId)) {
      return this.sendError(socket, 'error', 'CONFLICT', 'Session is still connected');
    }
    const timer = this.disconnectTimers.get(session.socketId);
    if (timer) clearTimeout(timer);
    this.disconnectTimers.delete(session.socketId);
    if (socket.data.authTimer) clearTimeout(socket.data.authTimer);
    socket.data = { role: session.role, sessionToken: parsed.payload.sessionToken };
    this.sessions.set(parsed.payload.sessionToken, { ...session, socketId: socket.id });
    let restoredRoom: Room | undefined;
    let restoredPlayerId: string | undefined;
    const room = [...this.rooms.values()].find((candidate) =>
      candidate.hostSocketId === session.socketId ||
      [...candidate.players.values()].some((player) => player.socketId === session.socketId),
    );
    if (room) {
      socket.data.roomCode = room.code;
      const player = [...room.players.values()].find((candidate) => candidate.socketId === session.socketId);
      if (player) {
        player.socketId = socket.id;
        socket.data.playerId = player.id;
        restoredPlayerId = player.id;
      } else if (room.hostSocketId === session.socketId) {
        room.hostSocketId = socket.id;
        socket.data.playerId = room.hostId;
      }
      void socket.join(room.code);
      restoredRoom = room;
    }
    this.emit(socket, 'session:ready', {
      role: session.role,
      sessionToken: parsed.payload.sessionToken,
      ...(socket.data.playerId ? { playerId: socket.data.playerId } : {}),
    });
    if (restoredRoom) {
      this.broadcastRoomState(restoredRoom);
      if (restoredPlayerId) {
        if (restoredRoom.turnPlayerId !== null) {
          this.emit(socket, 'game:turn', { isYourTurn: restoredRoom.turnPlayerId === restoredPlayerId });
        }
      }
    }
    this.logger.debug(`${this.roleLogPrefix(socket)}Session resumed role=${session.role} room=${restoredRoom?.code ?? 'none'} player=${restoredPlayerId ?? 'host'} socket=${this.socketTag(socket.id)}`);
  }

  @SubscribeMessage('room:leave')
  handleLeaveRoom(@ConnectedSocket() client: Socket, @MessageBody() input: unknown): void {
    const socket = client as ClientSocket;
    if (!this.parseClientEvent(socket, 'room:leave', input)) return;
    this.leaveRoom(socket);
  }

  @SubscribeMessage('room:kick')
  handleKick(@ConnectedSocket() client: Socket, @MessageBody() input: unknown): void {
    const socket = client as ClientSocket;
    const parsed = this.parseClientEvent(socket, 'room:kick', input);
    if (!parsed) return;
    const room = this.roomForManager(socket);
    if (!room) return this.sendError(socket, 'error', 'UNAUTHORIZED', 'Only the screen host or master controller can remove a player');
    const player = room.players.get(parsed.payload.playerId);
    if (!player) return this.sendError(socket, 'error', 'ROOM_NOT_FOUND', 'Player not found');
    if (player.socketId === room.hostSocketId) {
      return this.sendError(socket, 'error', 'CONFLICT', 'The current screen host cannot be removed from the room');
    }
    const target = this.server.sockets.get(player.socketId) as ClientSocket | undefined;
    if (target) {
      target.data.roomCode = undefined;
      target.data.playerId = undefined;
      void target.leave(room.code);
      this.sendError(target, 'error', 'UNAUTHORIZED', 'You were removed from the room', undefined, socket);
    }
    room.players.delete(player.id);
    room.scores.delete(player.id);
    room.playerLayouts.delete(player.id);
    if (room.masterControllerId === player.id) {
      room.masterControllerId = room.players.keys().next().value;
    }
    this.server.to(room.code).emit('player:left', this.envelope('player:left', { playerId: player.id }));
    this.broadcastRoomState(room);
    this.logger.warn(`${this.roleLogPrefix(socket)}Player kicked room=${room.code} player=${player.id} by=${this.socketTag(socket.id)} remaining=${room.players.size}`);
  }

  @SubscribeMessage('game:start')
  handleStartGame(@ConnectedSocket() client: Socket, @MessageBody() input: unknown): void {
    const socket = client as ClientSocket;
    const parsed = this.parseClientEvent(socket, 'game:start', input);
    if (!parsed) return;
    const room = this.roomForManager(socket);
    if (!room) return this.sendError(socket, 'error', 'UNAUTHORIZED', 'Only the screen host or master controller can start a game');
    if (room.gameId !== parsed.payload.gameId || room.status === 'finished') {
      room.scores.clear();
      room.results = undefined;
      room.layout = undefined;
      room.playerLayouts.clear();
    }
    room.gameId = parsed.payload.gameId;
    room.status = 'playing';
    this.server.to(room.code).emit('game:started', this.envelope('game:started', { gameId: room.gameId }));
    this.broadcastRoomState(room);
    this.logger.debug(`${this.roleLogPrefix(socket)}Game started room=${room.code} game=${room.gameId} players=${room.players.size}`);
  }

  @SubscribeMessage('controller:command')
  handleControllerCommand(@ConnectedSocket() client: Socket, @MessageBody() input: unknown): void {
    const socket = client as ClientSocket;
    const parsed = this.parseClientEvent(socket, 'controller:command', input);
    if (!parsed) return;
    const room = this.roomForMasterController(socket);
    if (!room || !socket.data.playerId) {
      return this.sendError(socket, 'error', 'UNAUTHORIZED', 'Only the master controller can send screen commands');
    }
    const screenHost = this.server.sockets.get(room.hostSocketId);
    if (!screenHost) return this.sendError(socket, 'error', 'CONFLICT', 'The screen host is not connected');
    this.emit(screenHost, 'screen:command', {
      controllerId: socket.data.playerId,
      command: parsed.payload.command,
    });
  }

  @SubscribeMessage('controller:game-control')
  handleControllerGameControl(@ConnectedSocket() client: Socket, @MessageBody() input: unknown): void {
    const socket = client as ClientSocket;
    const parsed = this.parseClientEvent(socket, 'controller:game-control', input);
    if (!parsed) return;
    const room = this.roomForMasterController(socket);
    if (!room) return this.sendError(socket, 'error', 'UNAUTHORIZED', 'Only the master controller can control the game lifecycle');

    const { action } = parsed.payload;
    if (action === 'pause') {
      if (room.status !== 'playing' || !room.gameId) {
        return this.sendError(socket, 'error', 'CONFLICT', 'Only a running game can be paused');
      }
      room.status = 'paused';
      this.server.to(room.code).emit('game:paused', this.envelope('game:paused', { gameId: room.gameId }));
      this.broadcastRoomState(room);
      return;
    }

    if (action === 'resume') {
      if (room.status !== 'paused' || !room.gameId) {
        return this.sendError(socket, 'error', 'CONFLICT', 'Only a paused game can be resumed');
      }
      room.status = 'playing';
      this.server.to(room.code).emit('game:started', this.envelope('game:started', { gameId: room.gameId }));
      this.broadcastRoomState(room);
      return;
    }

    if ((room.status !== 'playing' && room.status !== 'paused') || !room.gameId) {
      return this.sendError(socket, 'error', 'CONFLICT', 'Only an active game can be stopped');
    }
    this.finishGame(room);
  }

  private finishGame(room: Room): void {
    if (room.status === 'finished') return;
    room.results = Array.from(room.players.values(), ({ id, name }) => ({
      playerId: id, name, points: room.scores.get(id) ?? 0,
    })).sort((a, b) => b.points - a.points);
    room.status = 'finished';
    this.server.to(room.code).emit('game:ended', this.envelope('game:ended', { gameId: room.gameId }));
    this.broadcastRoomState(room);
  }

  @SubscribeMessage('game:input')
  handleControllerInput(@ConnectedSocket() client: Socket, @MessageBody() input: unknown): void {
    const socket = client as ClientSocket;
    const parsed = this.parseClientEvent(socket, 'game:input', input);
    if (!parsed) return;
    if (socket.data.role !== 'controller') return this.sendError(socket, 'error', 'UNAUTHORIZED', 'Only controllers can send input');
    const room = socket.data.roomCode ? this.rooms.get(socket.data.roomCode) : undefined;
    const playerId = socket.data.playerId;
    if (!room || !playerId || room.status !== 'playing') return this.sendError(socket, 'error', 'CONFLICT', 'No active game session');
    const action = parsed.payload.action;
    const activeLayout = room.playerLayouts.get(playerId) ?? room.layout ?? null;
    const validation = validateAction(activeLayout, action);
    if (!validation.ok) {
      const activeComponentIds = activeLayout?.components.map(({ id }) => id) ?? [];
      this.logger.warn(
        `${this.roleLogPrefix(socket)}Rejected controller action room=${room.code} player=${playerId} reason=${validation.reason} componentId=${JSON.stringify(action.componentId)} activeComponentIds=${JSON.stringify(activeComponentIds)}`,
      );
      return this.sendError(socket, 'error', 'INVALID_PAYLOAD', `Action rejected: ${validation.reason}`);
    }
    const host = this.server.sockets.get(room.hostSocketId);
    host?.emit('player:action', this.envelope('player:action', { playerId, action }));
  }

  @SubscribeMessage('game:message')
  handleGameMessage(@ConnectedSocket() client: Socket, @MessageBody() input: unknown): void {
    const socket = client as ClientSocket;
    const parsed = this.parseClientEvent(socket, 'game:message', input);
    if (!parsed) return;
    const room = this.roomForHost(socket);
    if (!room) return this.sendError(socket, 'error', 'UNAUTHORIZED', 'Only the room host can send game messages');
    this.routeGameMessage(socket, room, parsed.payload);
  }

  @SubscribeMessage('ping')
  handlePing(@ConnectedSocket() client: Socket, @MessageBody() input: unknown): void {
    const socket = client as ClientSocket;
    const parsed = this.parseClientEvent(socket, 'ping', input);
    if (parsed) this.emit(socket, 'pong', { id: parsed.payload.id, serverTimestamp: Date.now() });
  }

  private parseClientEvent<K extends RealtimeClientEvent>(
    socket: ClientSocket,
    event: K,
    input: unknown,
    requireAuthentication = true,
  ): z.infer<(typeof realtimeClientSchemas)[K]> | undefined {
    if (requireAuthentication && !socket.data.role) {
      this.sendError(socket, 'error', 'UNAUTHORIZED', 'Send session:hello before other events');
      return undefined;
    }
    const result = realtimeClientSchemas[event].safeParse(input);
    if (!result.success) {
      const protocolError = result.error.issues.some((issue) => issue.path[0] === 'v');
      this.logger.warn(`${this.roleLogPrefix(socket)}Rejected client event event=${event} code=${protocolError ? 'PROTOCOL_ERROR' : 'INVALID_PAYLOAD'} socket=${this.socketTag(socket.id)}`);
      this.sendError(socket, 'error', protocolError ? 'PROTOCOL_ERROR' : 'INVALID_PAYLOAD', protocolError ? 'Invalid or unsupported protocol version' : 'Message validation failed', this.details(result.error));
      return undefined;
    }
    return result.data as z.infer<(typeof realtimeClientSchemas)[K]>;
  }

  private routeGameMessage(sender: ClientSocket, room: Room, message: ScreenOutbound): void {
    switch (message.type) {
      case 'ready':
      case 'pong':
        return;
      case 'set-controller': {
        if (message.playerId) {
          room.playerLayouts.set(message.playerId, message.layout);
        } else {
          room.layout = message.layout;
          room.playerLayouts.clear();
        }
        const recipients = room.status === 'playing' ? this.sendLayouts(room, message.playerId) : 0;
        const componentIds = message.layout.components.map(({ id }) => id);
        this.logger.debug(
          `${this.roleLogPrefix(sender)}Controller layout updated room=${room.code} target=${message.playerId ?? 'all'} recipients=${recipients} componentIds=${JSON.stringify(componentIds)}`,
        );
        return;
      }
      case 'private': {
        const player = room.players.get(message.playerId);
        if (!player) return;
        this.server.sockets.get(player.socketId)?.emit('game:private', this.envelope('game:private', { data: message.data }));
        this.logger.debug(`${this.roleLogPrefix(sender)}Private game message routed room=${room.code} player=${player.id}`);
        return;
      }
      case 'lifecycle':
        if (room.status === 'finished') return;
        if (message.phase === 'end') {
          this.finishGame(room);
          this.logger.debug(`${this.roleLogPrefix(sender)}Game ended room=${room.code} game=${room.gameId ?? 'unknown'}`);
        } else if (message.phase === 'start' || message.phase === 'resume') {
          if (!room.gameId) return;
          room.status = 'playing';
          this.server.to(room.code).emit('game:started', this.envelope('game:started', { gameId: room.gameId }));
          this.broadcastRoomState(room);
          this.logger.debug(`${this.roleLogPrefix(sender)}Game resumed room=${room.code} game=${room.gameId}`);
        } else if (message.phase === 'pause') {
          room.status = 'paused';
          this.server.to(room.code).emit('game:paused', this.envelope('game:paused', { gameId: room.gameId }));
          this.broadcastRoomState(room);
          this.logger.debug(`${this.roleLogPrefix(sender)}Game paused room=${room.code} game=${room.gameId ?? 'unknown'}`);
        }
        return;
      case 'score':
        if (room.players.has(message.playerId) && (room.status === 'playing' || room.status === 'paused')) {
          room.scores.set(message.playerId, message.points);
          this.server.to(room.code).emit('game:score', this.envelope('game:score', {
            playerId: message.playerId,
            points: message.points,
          }));
          this.logger.debug(`${this.roleLogPrefix(sender)}Score broadcast room=${room.code} player=${message.playerId} points=${message.points}`);
        }
        return;
      case 'turn': {
        if (message.playerId !== null && !room.players.has(message.playerId)) {
          this.logger.warn(`${this.roleLogPrefix(sender)}Turn ignored for unknown player room=${room.code} player=${message.playerId}`);
          return;
        }
        room.turnPlayerId = message.playerId;
        for (const player of room.players.values()) {
          const socket = this.server.sockets.get(player.socketId);
          if (socket) this.emit(socket, 'game:turn', { isYourTurn: player.id === message.playerId });
        }
        this.logger.debug(`${this.roleLogPrefix(sender)}Turn given room=${room.code} player=${message.playerId ?? 'none'}`);
        return;
      }
      case 'achievement': {
        const player = room.players.get(message.playerId);
        if (!player) return;
        const socket = this.server.sockets.get(player.socketId);
        if (socket) this.emit(socket, 'game:achievement', { achievementId: message.achievementId });
        this.logger.debug(`${this.roleLogPrefix(sender)}Achievement routed room=${room.code} player=${player.id} achievement=${message.achievementId}`);
        return;
      }
      case 'vibrate': {
        const player = room.players.get(message.playerId);
        if (!player) return;
        const socket = this.server.sockets.get(player.socketId);
        if (socket) this.emit(socket, 'game:vibrate', { pattern: message.pattern });
        return;
      }
      default:
        throw new Error(`Unhandled game message: ${JSON.stringify(message satisfies never)}`);
    }
  }

  private leaveRoom(socket: ClientSocket): void {
    const roomCode = socket.data.roomCode;
    const playerId = socket.data.playerId;
    if (!roomCode || !playerId) return;
    const timer = this.disconnectTimers.get(socket.id);
    if (timer) clearTimeout(timer);
    this.disconnectTimers.delete(socket.id);
    const room = this.rooms.get(roomCode);
    socket.data.roomCode = undefined;
    socket.data.playerId = undefined;
    void socket.leave(roomCode);
    if (!room) return;

    const wasHost = room.hostSocketId === socket.id;
    const wasController = socket.data.role === 'controller';
    if (wasController) {
      room.players.delete(playerId);
      room.scores.delete(playerId);
      room.playerLayouts.delete(playerId);
      if (room.masterControllerId === playerId) {
        room.masterControllerId = room.players.keys().next().value;
      }
      this.server.to(room.code).emit('player:left', this.envelope('player:left', { playerId }));
      this.logger.debug(`${this.roleLogPrefix(socket)}Player left room=${room.code} player=${playerId} remaining=${room.players.size}`);
    }
    if (wasHost) {
      const nextHost = room.players.values().next().value as RoomPlayer | undefined;
      if (!nextHost) {
        this.rooms.delete(room.code);
        this.server.to(room.code).emit('room:state', this.envelope('room:state', {
          roomCode: room.code,
          hostId: room.hostId,
          masterControllerId: room.masterControllerId ?? null,
          players: [],
          status: 'finished',
        }));
        this.logger.debug(`${this.roleLogPrefix(socket)}Room closed after host departure room=${room.code}`);
        return;
      }
      room.hostId = nextHost.id;
      room.hostSocketId = nextHost.socketId;
      this.server.to(room.code).emit('host:changed', this.envelope('host:changed', { hostId: room.hostId }));
      this.logger.warn(`${this.roleLogPrefix(socket)}Host migrated room=${room.code} newHost=${room.hostId}`);
    }
    this.broadcastRoomState(room);
  }

  private removeFromRoom(socket: ClientSocket): void {
    this.disconnectTimers.delete(socket.id);
    this.leaveRoom(socket);
  }

  private roomForHost(socket: ClientSocket): Room | undefined {
    const room = socket.data.roomCode ? this.rooms.get(socket.data.roomCode) : undefined;
    return room?.hostSocketId === socket.id ? room : undefined;
  }

  private roomForMasterController(socket: ClientSocket): Room | undefined {
    if (socket.data.role !== 'controller' || !socket.data.roomCode || !socket.data.playerId) return undefined;
    const room = this.rooms.get(socket.data.roomCode);
    if (!room || room.masterControllerId !== socket.data.playerId) return undefined;
    return room.players.get(socket.data.playerId)?.socketId === socket.id ? room : undefined;
  }

  private roomForManager(socket: ClientSocket): Room | undefined {
    return this.roomForHost(socket) ?? this.roomForMasterController(socket);
  }

  private sendLayouts(room: Room, targetId?: string): number {
    let recipients = 0;
    for (const player of room.players.values()) {
      if (targetId && targetId !== player.id) continue;
      const socket = this.server.sockets.get(player.socketId);
      if (!socket) continue;

      const navigating = room.status !== 'playing';
      if (navigating && player.id !== room.masterControllerId) continue;
      const personal = navigating ? room.navigationLayout : room.playerLayouts.get(player.id);
      const layout = personal ?? room.layout;
      if (!layout) continue;
      this.emit(socket, 'game:layout', { layout, ...(personal ? { playerId: player.id } : {}) });
      recipients++;
    }
    return recipients;
  }

  private broadcastRoomState(room: Room): void {
    this.server.to(room.code).emit('room:state', this.envelope('room:state', {
      roomCode: room.code,
      hostId: room.hostId,
      masterControllerId: room.masterControllerId ?? null,
      players: this.publicPlayers(room),
      ...(room.gameId ? { gameId: room.gameId } : {}),
      status: room.status,
      ...(room.results ? { results: room.results } : {}),
    }));
    this.sendLayouts(room);
  }

  private publicPlayers(room: Room): Player[] {
    return [...room.players.values()].map((player) => this.publicPlayer(player));
  }

  private publicPlayer(player: RoomPlayer): Player {
    const { socketId: _socketId, ...publicPlayer } = player;
    return publicPlayer;
  }

  private generateRoomCode(): string {
    for (let attempt = 0; attempt < 20; attempt += 1) {
      let code = '';
      for (let index = 0; index < 6; index += 1) code += ROOM_CODE_DIGITS[randomInt(ROOM_CODE_DIGITS.length)];
      if (!this.rooms.has(code)) return code;
    }
    throw new Error('Unable to allocate a unique room code');
  }

  private filterNickname(value: string): string {
    return value.normalize('NFKC').replace(/[\p{Cc}<>]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 32);
  }

  private roleLogPrefix(socket: ClientSocket): string {
    switch (socket.data.role) {
      case 'console': return '[CSL] ';
      case 'controller': return '[CTR] ';
      default: return '';
    }
  }

  private socketTag(socketId: string): string {
    return socketId.slice(0, 8);
  }

  private emit<K extends RealtimeServerEvent>(socket: Socket, event: K, payload: unknown): void {
    const result = realtimeServerSchemas[event].safeParse(this.envelope(event, payload));
    if (result.success) socket.emit(event, result.data);
    else this.logger.error(`Outgoing ${event} payload failed validation`);
  }

  private envelope<K extends RealtimeServerEvent>(event: K, payload: unknown): unknown {
    return { v: PROTOCOL_VERSION, timestamp: Date.now(), payload };
  }

  private sendError(
    socket: ClientSocket,
    _event: RealtimeServerEvent,
    code: string,
    message: string,
    details?: string[],
    sender = socket,
  ): void {
    this.emit(socket, 'error', { code, message, ...(details?.length ? { details } : {}) });
    this.logger.warn(`${this.roleLogPrefix(sender)}Server error sent code=${code} socket=${this.socketTag(socket.id)}`);
  }

  private details(error: { issues: Array<{ path: PropertyKey[]; message: string }> }): string[] {
    return error.issues.slice(0, 16).map(({ path, message }) => `${path.map(String).join('.') || 'root'}: ${message}`);
  }
}
