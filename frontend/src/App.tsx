/**
 * Root application component. Switches between lobby and game board.
 */

import { useEffect, useState } from "react";
import { RoomProvider } from "./context/RoomContext";
import { GameBoard } from "./components/GameBoard";
import { RoomLobby } from "./components/RoomLobby";
import { Sidebar } from "./components/Sidebar";

type Screen = "lobby" | "game";

/**
 * Renders either the lobby or the game screen based on session state.
 */
function AppContent() {
  const [screen, setScreen] = useState<Screen>("lobby");
  const [hint, setHint] = useState(false);

  useEffect(() => {
    if (!hint) return;
    const timer = setTimeout(() => setHint(false), 3000);
    return () => clearTimeout(timer);
  }, [hint]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setHint(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  if (screen === "lobby") {
    return <RoomLobby onEnter={() => setScreen("game")} />;
  }

  return (
    <div className="app-layout">
      <Sidebar onAddMarker={() => setHint(true)} />
      <main className="board-area">
        <GameBoard />
        {hint && (
          <div className="placing-hint">Double-click the board to place a marker</div>
        )}
      </main>
    </div>
  );
}

/**
 * Application root with context providers.
 */
export function App() {
  return (
    <RoomProvider>
      <AppContent />
    </RoomProvider>
  );
}
