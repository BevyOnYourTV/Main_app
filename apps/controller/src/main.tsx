// import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import JoinRoomPage from './pages/JoinRoomPage.tsx'
import SettingsPage from './pages/SettingsPage.tsx'
import LobbyPage from './pages/LobbyPage.tsx'
import App from './App.tsx'
import './index.css'

createRoot(document.getElementById('root')!).render(
  // <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<App />}>
          <Route index element={<Navigate to="/join" replace />} />
          <Route path="join" element={<JoinRoomPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="lobby" element={<LobbyPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  // </StrictMode>,
)
