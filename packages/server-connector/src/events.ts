import type { ControllerAction, Player, ControllerLayout } from '@platform/sdk';

export type ServerEventPayloads = {
  'session:ready': { role: 'console' | 'controller'; sessionToken: string; playerId?: string };
  'room:joined': { roomCode: string; playerId: string; hostId: string; masterControllerId: string | null; players: Player[] };
  'screen:command': {
    controllerId: string;
    command: 'up' | 'down' | 'left' | 'right' | 'confirm' | 'back';
  };
  'host:changed': { hostId: string };
  'player:action': { playerId: string; action: ControllerAction };
  'game:started': { gameId: string };
  'game:paused': { gameId?: string };
  'game:ended': { gameId?: string };
  'room:state': {
    roomCode: string;
    hostId: string;
    masterControllerId: string | null;
    players: Player[];
    gameId?: string;
    results?: { playerId: string; name: string; points: number }[];
    status: 'waiting' | 'playing' | 'paused' | 'finished';
  };
  'player:joined': { player: Player };
  'player:left': { playerId: string };
  'game:layout': { layout: ControllerLayout, playerId?: string };
};
