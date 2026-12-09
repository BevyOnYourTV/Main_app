import type { ControllerAction } from '@platform/sdk';

export type ServerEventPayloads = {
  'screen:command': {
    controllerId: string;
    command: 'up' | 'down' | 'left' | 'right' | 'confirm' | 'back';
  };
  'host:changed': { hostId: string };
  'player:action': { playerId: string; action: ControllerAction };
  'game:started': { gameId: string };
  'game:paused': { gameId?: string };
  'game:ended': { gameId?: string };
  'player:joined': 	{ id: string, name: string, avatar?: string }
};
