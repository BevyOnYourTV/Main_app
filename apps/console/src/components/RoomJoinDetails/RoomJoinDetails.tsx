import QRCode from 'react-qr-code'

type RoomJoinDetailsProps = {
  roomCode: string | null
}

function controllerJoinUrl(roomCode: string): string {
  const url = new URL('/join', window.location.origin)
  const host = import.meta.env.CONTROLLER_JOIN_HOST

  if (host && !['0.0.0.0', '::', '[::]'].includes(host)) {
    url.hostname = host.includes(':') && !host.startsWith('[') ? `[${host}]` : host
  }

  url.protocol = import.meta.env.CONTROLLER_JOIN_PROTOCOL
  url.port = '5174'
  url.searchParams.set('roomCode', roomCode)
  return url.href
}

export function RoomJoinDetails({ roomCode }: RoomJoinDetailsProps) {
  return (
    <aside className="room-join-details" aria-label="Room join details">
      <div className="room-qr">
        {roomCode ? (
          <QRCode
            value={controllerJoinUrl(roomCode)}
            role="img"
            aria-label="Scan to open the controller join page"
          />
        ) : (
          <p>Waiting for room code</p>
        )}
      </div>
      <dl className="room-code">
        <dt>Room code</dt>
        <dd>{roomCode ?? '—'}</dd>
      </dl>
    </aside>
  )
}
