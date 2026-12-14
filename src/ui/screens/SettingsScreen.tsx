import { useState } from 'react';
import { BaccaratSettingsControls } from '../../baccarat/ui/BaccaratSettingsControls';
import { useApp } from '../../store/appStore';
import { useSettings } from '../../store/settingsStore';
import { DISCLAIMER, Segmented, Toggle } from '../components/Dialog';
import { TienLenSettingsControls } from '../components/TienLenSettingsControls';

type Tab = 'general' | 'tienlen' | 'baccarat';

/** Cài đặt chung (âm thanh, hiệu ứng, rung, tốc độ) + luật riêng từng game. */
export function SettingsScreen() {
  const go = useApp((s) => s.go);
  const s = useSettings();
  const [tab, setTab] = useState<Tab>('general');
  return (
    <div className="h-full overflow-y-auto bg-[radial-gradient(ellipse_at_top,#12402d_0%,#071a12_70%)] scroll-thin">
      <header className="sticky top-0 z-10 flex items-center gap-2 border-b border-amber-300/20 bg-black/40 px-3 py-2 backdrop-blur">
        <button type="button" className="btn-secondary min-h-[44px] rounded-full px-4 font-bold" onClick={() => go('lobby')}>
          ← Sảnh
        </button>
        <h1 className="text-xl font-extrabold text-amber-300">Cài đặt</h1>
      </header>
      <main className="mx-auto max-w-2xl space-y-4 px-3 py-4">
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: 'general', label: 'Chung' },
            { value: 'tienlen', label: 'Tiến Lên' },
            { value: 'baccarat', label: 'Baccarat' },
          ]}
        />
        {tab === 'general' && (
          <div className="space-y-2">
            <Toggle label="Âm thanh hiệu ứng" checked={s.sound} onChange={(v) => s.set({ sound: v })} />
            <Toggle label="Nhạc nền" checked={s.music} onChange={(v) => s.set({ music: v })} />
            <Toggle label="Rung" checked={s.vibrate} onChange={(v) => s.set({ vibrate: v })} hint="Khi chặt, đến lượt, thắng lớn (nếu máy hỗ trợ)" />
            <Toggle label="Giảm hiệu ứng" checked={s.reducedMotion} onChange={(v) => s.set({ reducedMotion: v })} hint="Tắt rung màn hình, pháo giấy; animation ngắn gọn" />
            <div className="rounded-xl bg-white/5 p-3">
              <div className="mb-2 font-semibold">Tốc độ máy (Tiến Lên)</div>
              <Segmented
                value={s.botSpeed}
                onChange={(v) => s.set({ botSpeed: v })}
                options={[
                  { value: 'slow', label: 'Chậm' },
                  { value: 'normal', label: 'Vừa' },
                  { value: 'fast', label: 'Nhanh' },
                ]}
              />
            </div>
          </div>
        )}
        {tab === 'tienlen' && <TienLenSettingsControls />}
        {tab === 'baccarat' && <BaccaratSettingsControls />}
        <footer className="pb-4 text-center text-sm text-white/60">{DISCLAIMER}</footer>
      </main>
    </div>
  );
}
