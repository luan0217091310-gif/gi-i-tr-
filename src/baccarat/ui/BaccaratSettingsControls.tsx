import { type BacSpeed, useSettings } from '../../store/settingsStore';
import { Segmented, Toggle } from '../../ui/components/Dialog';

const SPEED_OPTIONS: { value: BacSpeed; label: string }[] = [
  { value: 'suspense', label: 'Hồi hộp' },
  { value: 'normal', label: 'Vừa' },
  { value: 'fast', label: 'Nhanh' },
  { value: 'instant', label: 'Tức thì' },
];

/** Tuỳ chọn riêng của bàn Baccarat (dùng chung trong Cài đặt và hộp thoại trên bàn). */
export function BaccaratSettingsControls() {
  const s = useSettings();
  return (
    <div className="space-y-2">
      <div className="rounded-xl bg-white/5 p-3">
        <div className="mb-2 font-semibold">Tốc độ chia bài</div>
        <Segmented value={s.bacSpeed} onChange={(v) => s.set({ bacSpeed: v })} options={SPEED_OPTIONS} cols={4} />
      </div>
      <Toggle
        label="Bàn live (tự động chia)"
        checked={s.bacLive}
        onChange={(v) => s.set({ bacLive: v })}
        hint="Đếm ngược 15 giây giữa mỗi ván rồi tự chia"
      />
      <Toggle
        label="Giải thích ván sau mỗi ván"
        checked={s.bacExplain}
        onChange={(v) => s.set({ bacExplain: v })}
        hint="Chế độ học: giải thích luật rút lá thứ ba và kết quả"
      />
      <Toggle
        label="Nặn bài (tự lật lá quyết định)"
        checked={s.bacSqueeze}
        onChange={(v) => s.set({ bacSqueeze: v })}
        hint="Kéo hoặc chạm để mở dần lá bài khi chia chậm"
      />
      <Toggle
        label="Bộ bài 4 màu"
        checked={s.fourColor}
        onChange={(v) => s.set({ fourColor: v })}
        hint="♠ đen · ♣ xanh lá · ♦ xanh dương · ♥ đỏ"
      />
    </div>
  );
}
