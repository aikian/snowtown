import React from 'react';
import { GameProvider, useGame } from './store/useGameStore';
import { GameScene } from './components/scene/GameScene';
import { LobbyOverlay } from './components/ui/LobbyOverlay';
import { MobileHUD } from './components/ui/MobileHUD';
import { InstallAppBanner } from './components/ui/InstallAppBanner';

const SnowPartyApp: React.FC = () => {
  const { joined } = useGame();
  return (
    <div className="app-shell">
      <GameScene />
      {joined ? <MobileHUD /> : <LobbyOverlay />}
      <InstallAppBanner />
    </div>
  );
};

export function App() {
  return (
    <GameProvider>
      <SnowPartyApp />
    </GameProvider>
  );
}

export default App;
