import { INSTANT_WIN_LABELS, type InstantWinKind } from '../../engine/rules.config';
import { useSettings } from '../../store/settingsStore';
import { Segmented, Toggle } from './Dialog';

/** Tuỳ chọn Tiến Lên dùng chung giữa màn Cài đặt và hộp thoại trên bàn. */
export function TienLenSettingsControls({ compact = false }: { compact?: boolean }) {
  const s = useSettings();
  const iw = s.rules.instantWin;
  return (
    <div className="space-y-2">
      <div className="rounded-xl bg-then p-4">
        <div className="mb-2 font-semibold">Tốc độ máy</div>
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
      <div className="rounded-xl bg-then p-4">
        <div className="mb-1 font-semibold">Thời gian mỗi lượt</div>
        <p className="mb-2 text-[13px] text-tro">Hết giờ thì tự bỏ lượt. Nếu đang đi đầu vòng (không được bỏ), tự đánh lá nhỏ nhất.</p>
        <Segmented
          value={s.turnSeconds}
          onChange={(v) => s.set({ turnSeconds: v })}
          options={[10, 15, 20, 30, 45].map((x) => ({ value: x, label: `${x} giây` }))}
          cols={5}
        />
      </div>
      {!compact && (
        <>
          <Toggle label="Bắt buộc đánh 3♠ ở ván đầu" checked={s.rules.mustPlayLowestFirst} onChange={(v) => s.setRules({ mustPlayLowestFirst: v })} />
          <Toggle
            label="Đánh ngược chiều kim đồng hồ"
            checked={s.rules.direction === 'ccw'}
            onChange={(v) => s.setRules({ direction: v ? 'ccw' : 'cw' })}
            hint="Mặc định: Bạn → Trái → Trên → Phải"
          />
          <Toggle
            label="4 đôi thông được chặt cả khi đã bỏ lượt"
            checked={s.rules.pairSeqInterrupt}
            onChange={(v) => s.setRules({ pairSeqInterrupt: v })}
            hint="Có cửa sổ 3 giây để chen ngang khi heo/hàng được đánh"
          />
          <div className="rounded-xl bg-then p-4">
            <div className="mb-2 font-semibold">Tới trắng</div>
            <div className="grid gap-2 sm:grid-cols-2">
              {(Object.keys(INSTANT_WIN_LABELS) as InstantWinKind[]).map((k) => (
                <Toggle
                  key={k}
                  label={INSTANT_WIN_LABELS[k] + (k === 'quadThrees' ? ' (ván đầu)' : '')}
                  checked={iw[k]}
                  onChange={(v) => s.setRules({ instantWin: { ...iw, [k]: v } })}
                />
              ))}
            </div>
          </div>
        </>
      )}
      <Toggle label="Bộ bài 4 màu" checked={s.fourColor} onChange={(v) => s.set({ fourColor: v })} hint="♠ đen · ♣ xanh lá · ♦ xanh dương · ♥ đỏ" />
      <Toggle label="Tự bỏ lượt khi không có bài đè" checked={s.autoPass} onChange={(v) => s.set({ autoPass: v })} />
      <Toggle label="Hiện tư duy máy (Luyện tập)" checked={s.showBotThinking} onChange={(v) => s.set({ showBotThinking: v })} />
      <Toggle label="Chấm nước đi (Luyện tập)" checked={s.rateMoves} onChange={(v) => s.set({ rateMoves: v })} />
      <Toggle label="Bảng theo dõi bài" checked={s.showTracker} onChange={(v) => s.set({ showTracker: v })} />
      <Toggle label="Mở bài máy (Luyện tập)" checked={s.revealBots} onChange={(v) => s.set({ revealBots: v })} />
      <Toggle label="Giảm hiệu ứng" checked={s.reducedMotion} onChange={(v) => s.set({ reducedMotion: v })} />
      {!compact && (
        <button type="button" className="btn-secondary min-h-[44px] w-full rounded-xl font-bold" onClick={() => s.reset()}>
          Khôi phục mặc định
        </button>
      )}
    </div>
  );
}
