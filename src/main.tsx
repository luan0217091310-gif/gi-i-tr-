import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { wrap } from 'comlink';
import '@fontsource/be-vietnam-pro/400.css';
import '@fontsource/be-vietnam-pro/500.css';
import '@fontsource/be-vietnam-pro/600.css';
import '@fontsource/be-vietnam-pro/700.css';
import '@fontsource/be-vietnam-pro/800.css';
import '@fontsource-variable/phudu';
import './index.css';
import { type AiApi, setAiApi } from './ai/client';
import './audio/sound';
import { useAuth } from './auth/authStore';
import { initRouter } from './store/appStore';
import { App } from './ui/App';
import { bootstrapSession } from './wallet/sessionController';

// Khi chạy dev cục bộ, chỉ gỡ Service Worker thuộc đúng origin ứng dụng này để tránh kẹt bản cũ
if (import.meta.env.DEV && typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  void navigator.serviceWorker.getRegistrations().then((regs) => {
    for (const r of regs) {
      if (r.scope.startsWith(window.location.origin)) void r.unregister();
    }
  });
}

if (typeof Worker !== 'undefined') {
  try {
    const worker = new Worker(new URL('./ai/ai.worker.ts', import.meta.url), { type: 'module' });
    setAiApi(Promise.resolve(wrap<AiApi>(worker) as unknown as AiApi));
  } catch {
    /* dự phòng chạy trực tiếp nếu trình duyệt không hỗ trợ module worker */
  }
}

// Đường dẫn #/… ↔ màn hình, nút Back của trình duyệt.
initRouter();
// Khôi phục phiên đang ở bàn (hoặc trả vàng về ví) trước khi vẽ giao diện.
bootstrapSession();
void useAuth.getState().hydrateFromServer();

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
