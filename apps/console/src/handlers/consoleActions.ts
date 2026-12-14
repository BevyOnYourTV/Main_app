export type ConsoleActions = {
  kickPlayer: (playerId: string) => void
  startGame: (gameId: string) => void
}

// handlers/consoleActions.ts
import type { Connector } from '@platform/server-connector'

export function createConsoleActions(sendEvent: Connector['sendEvent']) : ConsoleActions {
  return {
    kickPlayer(playerId: string) {
      sendEvent('room:kick', { playerId })
    },
    startGame(gameId: string) {
      sendEvent('game:start', { gameId })
    },
  }
}