// import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import './index.css'
import App from './App.tsx'
import LobbyPage from './pages/LobbyPage.tsx'
import GamesLibraryPage from './pages/GamesLibraryPage.tsx'
import PlaceholderPage from './pages/PlaceholderPage.tsx'
import GamePage from './pages/GamePage.tsx'

createRoot(document.getElementById('root')!).render(
  // <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<App />}>
          <Route index element={<Navigate to="/lobby" replace />} />
          <Route path="games" element={<GamesLibraryPage />} />
          <Route path="lobby" element={<LobbyPage />} />
          <Route path="settings" element={<PlaceholderPage name="Settings" />} />
          <Route path="play" element={<GamePage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  // </StrictMode>,
)
