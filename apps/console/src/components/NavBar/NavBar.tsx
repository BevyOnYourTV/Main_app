import { useRef } from 'react';
import { NavLink } from 'react-router';

export default function Navbar() {
  const lobbyRef = useRef<HTMLAnchorElement>(null);

  lobbyRef.current?.focus();

  return (
    <nav className="console-nav" aria-label="Main navigation" data-snav="container">
      <NavLink to="/game" end>Game</NavLink>
      <NavLink to="/library" end>Library</NavLink>
      <NavLink to="/lobby" ref={lobbyRef} end>Lobby</NavLink>
      <NavLink to="/settings" end>Settings</NavLink>
    </nav>
  );
}
