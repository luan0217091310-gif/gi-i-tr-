import { Suspense, lazy } from 'react';
import { AuthModal } from '../auth/AuthModal';
import { BaccaratLiveTable } from '../baccarat/ui/BaccaratLiveTable';
import { BaccaratRooms } from '../baccarat/ui/BaccaratRooms';
import { BaccaratScreen } from '../baccarat/ui/BaccaratScreen';
import { LandingPage } from '../landing/LandingPage';
import { Lobby } from '../lobby/Lobby';
import { useApp } from '../store/appStore';
import { TaiXiuLiveTable } from '../taixiu/ui/TaiXiuLiveTable';
import { TaiXiuRooms } from '../taixiu/ui/TaiXiuRooms';
import { SessionSummary } from '../wallet/SessionSummary';
import { WalletHistory } from '../wallet/WalletHistoryScreen';
import { useWallet } from '../wallet/walletStore';
import { PortraitHint } from './components/PortraitHint';
import { useApplyPreferences } from './kit/preferences';
import { Toaster } from './kit/Toast';
import { DailyRewardsScreen } from './screens/DailyRewardsScreen';
import { LeaderboardScreen } from './screens/LeaderboardScreen';
import { NotFoundScreen } from './screens/NotFoundScreen';
import { ProfileScreen } from './screens/ProfileScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { StatsScreen } from './screens/StatsScreen';
import { TienLenOnlineTable } from './screens/TienLenOnlineTable';
import { TienLenRoomsScreen } from './screens/TienLenRoomsScreen';
import { TienLenScreen } from './screens/TienLenScreen';

const LessonsScreen = lazy(() => import('./screens/LessonsScreen').then((m) => ({ default: m.LessonsScreen })));
const PuzzlesScreen = lazy(() => import('./screens/PuzzlesScreen').then((m) => ({ default: m.PuzzlesScreen })));
const ReviewScreen = lazy(() => import('./screens/ReviewScreen').then((m) => ({ default: m.ReviewScreen })));

function LoadingFallback() {
  return (
    <div className="flex h-full items-center justify-center bg-then text-[15px] text-tro" role="status">
      Đang tải…
    </div>
  );
}

/** Bộ điều hướng toàn ứng dụng. */
export function App() {
  const screen = useApp((s) => s.screen);
  const param = useApp((s) => s.param);
  const lastRecord = useWallet((w) => w.lastRecord);
  const dismiss = useWallet((w) => w.dismissSummary);
  useApplyPreferences();

  return (
    <>
      {screen === 'landing' && <LandingPage />}
      {screen === 'lobby' && <Lobby />}
      {screen === 'tienlen' && <TienLenScreen />}
      {screen === 'tienlen-rooms' && <TienLenRoomsScreen />}
      {screen === 'tienlen-online' && <TienLenOnlineTable code={param ?? 'TL5000'} />}
      {screen === 'baccarat' && <BaccaratScreen />}
      {screen === 'baccarat-rooms' && <BaccaratRooms />}
      {screen === 'baccarat-live' && <BaccaratLiveTable tableId={param ?? 'bac-hall'} />}
      {screen === 'taixiu-rooms' && <TaiXiuRooms />}
      {screen === 'taixiu-live' && <TaiXiuLiveTable tableId={param ?? 'tx-classic'} />}
      {screen === 'wallet' && <WalletHistory />}
      {screen === 'settings' && <SettingsScreen />}
      {screen === 'stats' && <StatsScreen />}
      {screen === 'profile' && <ProfileScreen />}
      {screen === 'leaderboard' && <LeaderboardScreen />}
      {screen === 'rewards' && <DailyRewardsScreen />}
      {screen === 'notfound' && <NotFoundScreen />}
      {(screen === 'lessons' || screen === 'puzzles' || screen === 'review') && (
        <Suspense fallback={<LoadingFallback />}>
          {screen === 'lessons' && <LessonsScreen />}
          {screen === 'puzzles' && <PuzzlesScreen />}
          {screen === 'review' && <ReviewScreen />}
        </Suspense>
      )}
      {(screen === 'tienlen' || screen === 'baccarat') && <PortraitHint />}
      {lastRecord && screen !== 'tienlen' && screen !== 'baccarat' && <SessionSummary record={lastRecord} onClose={dismiss} />}
      <AuthModal />
      <Toaster />
    </>
  );
}
