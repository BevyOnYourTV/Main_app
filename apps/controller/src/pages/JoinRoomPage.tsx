import { useSearchParams } from 'react-router';
import { useEffect, useState } from 'react';
import { init_connector } from '@platform/server-connector';

export default function JoinRoomPage() {
  const [searchParams] = useSearchParams();
  const [roomCode, setRoomCode] = useState<string | null>(searchParams.get('roomCode'));
  const { connect, closeConnection, joinRoom } = init_connector(() => {}, true);

  useEffect(() => {
    connect('controller');

    return () => {
      closeConnection();
    };
  }, []);

  useEffect(() => {
    if (roomCode) {
      joinRoom(roomCode, "testPlayer");
    }
  }, [joinRoom]);


  return (
    <div className="console-placeholder">
      <title>Join Room | AirConsole</title>
      <h1 className="controller-heading">Join Room</h1>
      <input type="text" placeholder="Enter Room Code" value={roomCode || ''} onChange={(e) => setRoomCode(e.target.value)} />
      <button onClick={() => roomCode && joinRoom(roomCode, "testPlayer")}>Join</button>
      <p>Coming soon.</p>
    </div>
  )
}
