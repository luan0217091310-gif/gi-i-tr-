import { useLearning } from '../store/learningStore';
import { useSettings } from '../store/settingsStore';
import { useStats } from '../store/statsStore';
import { useWallet } from '../wallet/walletStore';
import { fetchBackendState, syncWalletToBackend } from './client';

/**
 * Tải và đồng bộ trạng thái người chơi từ Backend API (/api/state) khi mở app.
 * Không chặn hiển thị ban đầu; nếu offline sẽ dùng localStorage như bình thường.
 */
export async function hydrateFromBackend(): Promise<void> {
  const remote = await fetchBackendState();
  if (!remote) return;

  // Ví: ưu tiên phiên đang mở ở local (nếu có), ngược lại chọn lịch sử mới hơn
  const localWallet = useWallet.getState();
  if (localWallet.session) {
    syncWalletToBackend({
      version: 1,
      balance: localWallet.balance,
      session: localWallet.session,
      history: localWallet.history,
      series: localWallet.series,
      freeClaims: localWallet.freeClaims,
    });
  } else if (remote.wallet.history.length > localWallet.history.length || remote.wallet.balance !== 1_000_000) {
    useWallet.getState().hydrate(remote.wallet);
  } else if (localWallet.history.length > 0 || localWallet.balance !== 1_000_000) {
    syncWalletToBackend({
      version: 1,
      balance: localWallet.balance,
      session: localWallet.session,
      history: localWallet.history,
      series: localWallet.series,
      freeClaims: localWallet.freeClaims,
    });
  }

  if (remote.settings) {
    useSettings.getState().hydrate(remote.settings);
  }

  useStats.getState().hydrate(remote.tienLen.stats, remote.tienLen.records);
  useLearning.getState().hydrate(remote.learning);
}
