import { Outlet } from 'react-router';

export default function App() {
  return (
    <>
      <main id="main-content" className="console-content">
        <Outlet />
      </main>
    </>
  );
}
