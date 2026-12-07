type RoomJoinDetailsProps = {
  roomCode: string
}

export function RoomJoinDetails({ roomCode }: RoomJoinDetailsProps) {
  return (
    <aside className="room-join-details" aria-label="Room join details">
      <p className="room-qr">QR code placeholder</p>
      <dl className="room-code">
        <dt>Room code</dt>
        <dd>{roomCode}</dd>
      </dl>
    </aside>
  )
}
