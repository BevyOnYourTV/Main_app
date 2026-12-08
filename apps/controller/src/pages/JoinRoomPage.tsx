import { useSearchParams } from 'react-router';
import { useEffect, useState } from 'react';
import { init_connector} from '@platform/server-connector';
import { useOutletContext, useNavigate } from 'react-router'
import type { outletContextType } from '../App.tsx'
import DebugConsole from '../debug/DebugConsole.tsx'

const digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
const roomCodeLength = 6;

export default function JoinRoomPage() {
  const [searchParams] = useSearchParams();
  const [roomCode, setRoomCode] = useState(() => {
    const code = searchParams.get('roomCode') ?? '';
    return /^[0-9]{1,6}$/.test(code) ? code : '';
  });
  const [nickname, setNickname] = useState('');
  const [joinedRoom, setJoinedRoom] = useState<string | null>(null);
  const { connector } : outletContextType = useOutletContext()
  const canJoin = roomCode.length === roomCodeLength;
  const navigate = useNavigate();

  function appendDigit(digit: string) {
    setRoomCode((code) => (code + digit).slice(0, roomCodeLength));
  }

  function validateCode() {
    if (!canJoin) return;
    connector.current ??= init_connector(
      setJoinedRoom,
      import.meta.env.DEV,
      import.meta.env.DEV ? '/realtime' : undefined,
    );
    connector.current.connect('controller');
    connector.current.joinRoom(roomCode, nickname.trim() || undefined);
  }

  useEffect(() => {
    if (joinedRoom) {
      navigate("/lobby");
    }
  }, [joinedRoom, navigate]);

  return (
    <div className="join-room">
      <title>Join Room | AirConsole</title>
      <h1>Join Room</h1>
      <label htmlFor="room-code">Room code (6 digits)</label>
      <input
        id="room-code"
        type="text"
        inputMode="numeric"
        autoComplete="off"
        className="join-room-code"
        value={roomCode}
        onChange={(event) => setRoomCode(event.target.value.replace(/[^0-9]/g, '').slice(0, roomCodeLength))}
      />
      <span className="join-room-announcement" role="status">
        {roomCode ? roomCode.split('').join(' ') : 'Room code is empty.'}
      </span>
      <label htmlFor="nickname">Nickname (optional)</label>
      <input
        id="nickname"
        type="text"
        autoComplete="nickname"
        maxLength={32}
        value={nickname}
        onChange={(event) => setNickname(event.target.value)}
      />
      <div className="join-keypad" role="group" aria-label="Room code keypad">
        {digits.map((digit) => (
          <button key={digit} type="button" onClick={() => appendDigit(digit)}>{digit}</button>
        ))}
        <button type="button" aria-label="X: Delete last digit" onClick={() => setRoomCode((code) => code.slice(0, -1))}>
          X
        </button>
        <button type="button" onClick={() => appendDigit('0')}>0</button>
        <button type="button" aria-label="V: Validate room code" disabled={!canJoin} onClick={validateCode}>
          OK
        </button>
      </div>
      <div role="status">{joinedRoom && `Joined room ${joinedRoom}.`}</div>
      {import.meta.env.DEV && <DebugConsole />}
    </div>
  );
}
