import React, { Suspense, lazy, useEffect } from 'react';
import { GameProvider, useGame } from './store/useGameStore';
// 3D 장면은 따로 받아서 로비 화면이 먼저 뜨게
const GameScene = lazy(() => import('./components/scene/GameScene').then((m) => ({ default: m.GameScene })));
import { LobbyOverlay } from './components/ui/LobbyOverlay';
import { MobileHUD } from './components/ui/MobileHUD';
import { InstallAppBanner } from './components/ui/InstallAppBanner';
import { AdPopupModal } from './components/ui/AdPopupModal';
import { BirthdayModal } from './components/ui/BirthdayModal';
import { AboutPage } from './components/ui/AboutPage';
import { sound } from './utils/sound';
import { trackPageViewOnce } from './utils/track';

const SnowPartyApp: React.FC = () => {
  const { joined, aboutOpen } = useGame();

  // Unlock Christmas BGM & winter audio seamlessly on the very first touch/click/key
  useEffect(() => {
    trackPageViewOnce();
  }, []);

  useEffect(() => {
    const wakeAudio = () => {
      sound.unlock();
    };
    window.addEventListener('pointerdown', wakeAudio, { passive: true });
    window.addEventListener('touchstart', wakeAudio, { passive: true });
    window.addEventListener('keydown', wakeAudio, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', wakeAudio);
      window.removeEventListener('touchstart', wakeAudio);
      window.removeEventListener('keydown', wakeAudio);
    };
  }, []);

  return (
    <div className="app-shell">
      <Suspense fallback={null}>
        <GameScene />
      </Suspense>
      {joined ? <MobileHUD /> : <LobbyOverlay />}
      <AdPopupModal />
      <BirthdayModal />
      <AboutPage />
      {!aboutOpen && <InstallAppBanner />}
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
