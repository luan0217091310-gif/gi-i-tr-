import { BaccaratSettingsControls } from '../../baccarat/ui/BaccaratSettingsControls';
import { useApp } from '../../store/appStore';
import { useSettings } from '../../store/settingsStore';
import { Segmented, Toggle } from '../components/Dialog';
import { TienLenSettingsControls } from '../components/TienLenSettingsControls';
import { AppShell, PageTitle } from '../kit/AppShell';
import { Icon, type IconName } from '../kit/Icon';
import { TableSettingsBody } from '../kit/TableChrome';

function LinkRow({ icon, title, desc, onClick }: { icon: IconName; title: string; desc: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="surface flex w-full items-center gap-4 p-5 text-left transition hover:bg-then-3">
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-then text-vang">
        <Icon name={icon} size={22} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-display text-[20px] font-bold text-trung">{title}</span>
        <span className="mt-0.5 block text-[14px] text-tro">{desc}</span>
      </span>
      <Icon name="chevronRight" size={20} />
    </button>
  );
}

function Block({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="surface p-5 sm:p-6">
      <h2 id={id} className="mb-3 font-display text-[22px] font-bold text-trung">
        {title}
      </h2>
      {children}
    </section>
  );
}

/** Cài đặt: lịch sử và thống kê ở đầu; âm thanh, hiển thị; rồi tuỳ chọn riêng từng trò. */
export function SettingsScreen() {
  const go = useApp((s) => s.go);
  const s = useSettings();
  return (
    <AppShell active="me">
      <PageTitle title="Cài đặt" />
      <div className="grid gap-4 pb-6 lg:grid-cols-2">
        <div className="grid gap-3 md:grid-cols-2 lg:col-span-2">
          <LinkRow icon="history" title="Lịch sử đã chơi" desc="Các phiên, số dư theo thời gian, sổ giao dịch vàng." onClick={() => go('wallet')} />
          <LinkRow icon="chart" title="Thống kê lãi lỗ" desc="Lãi lỗ từng trò, kỹ năng Tiến Lên, xem lại ván." onClick={() => go('stats')} />
        </div>

        <Block id="cd-chung" title="Âm thanh và hiển thị">
          <TableSettingsBody />
          <Toggle label="Rung" hint="Khi chặt, tới lượt, thắng lớn (nếu máy hỗ trợ)." checked={s.vibrate} onChange={(v) => s.set({ vibrate: v })} />
        </Block>

        <Block id="cd-tl" title="Tiến Lên">
          <TienLenSettingsControls />
        </Block>

        <Block id="cd-bac" title="Baccarat">
          <div className="mb-3">
            <Segmented
              label="Cách mở bài ở bàn chung"
              value={s.bacSqueeze ? 'nan' : 'auto'}
              onChange={(v) => s.set({ bacSqueeze: v === 'nan' })}
              options={[
                { value: 'auto', label: 'Tự động mở' },
                { value: 'nan', label: 'Tự nặn' },
              ]}
            />
          </div>
          <BaccaratSettingsControls />
        </Block>

        <Block id="cd-tx" title="Tài Xỉu">
          <Segmented
            label="Cách mở bát"
            value={s.txManual ? 'tay' : 'auto'}
            onChange={(v) => s.set({ txManual: v === 'tay' })}
            options={[
              { value: 'auto', label: 'Bát tự mở' },
              { value: 'tay', label: 'Tự nặn bát' },
            ]}
          />
        </Block>

      </div>
    </AppShell>
  );
}
