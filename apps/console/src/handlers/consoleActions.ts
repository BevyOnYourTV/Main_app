import type { ScreenOutbound } from '@platform/sdk'
import type { Connector } from '@platform/server-connector'

export type ConsoleActions = {
  kickPlayer: (playerId: string) => void
  promotePlayer: (playerId: string) => void
  startGame: (gameId: string) => void
  sendGameMessage: (message: ScreenOutbound) => void
}

export function createConsoleActions(sendEvent: Connector['sendEvent']) : ConsoleActions {
  return {
    kickPlayer(playerId: string) {
      sendEvent('room:kick', { playerId })
    },
    promotePlayer(playerId: string) {
      sendEvent('room:promote', { playerId })
    },
    startGame(gameId: string) {
      sendEvent('game:start', { gameId })
    },
    sendGameMessage(message) {
      sendEvent('game:message', message)
    },
  }
}
