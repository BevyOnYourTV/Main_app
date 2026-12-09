import type { Socket } from "socket.io-client";

export default function handleConsoleEvents(socket: Socket, callbackfn?: (event: string, payload: unknown) => void) {
  socket.on('screen:command', ({ payload }) => callbackfn && callbackfn("screen:command", payload))
}