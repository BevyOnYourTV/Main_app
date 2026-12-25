// import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import './index.css'
import App from './App.tsx'
import LobbyPage from './pages/LobbyPage.tsx'
import GamesLibraryPage from './pages/GamesLibraryPage.tsx'
import PlaceholderPage from './pages/PlaceholderPage.tsx'

createRoot(document.getElementById('root')!).render(
  // <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<App />}>
          <Route index element={<Navigate to="/lobby" replace />} />
          <Route path="library" element={<GamesLibraryPage />} />
          <Route path="lobby" element={<LobbyPage />} />
          <Route path="settings" element={<PlaceholderPage name="Settings" />} />
          <Route path="game" element={null} />
        </Route>
      </Routes>
    </BrowserRouter>
  // </StrictMode>,
)
