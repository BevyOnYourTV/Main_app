import type { Socket } from "socket.io-client";


export default function handleControllerEvents(socket: Socket) {
  socket.on('host:changed', ({ payload }) => console.log(payload))
}