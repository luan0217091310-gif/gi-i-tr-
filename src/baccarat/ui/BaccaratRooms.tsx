import { useState } from 'react';
import { BaccaratSetup } from '../../lobby/BaccaratSetup';
import { useApp } from '../../store/appStore';
import { AppShell, PageTitle } from '../../ui/kit/AppShell';
import { Icon } from '../../ui/kit/Icon';
import { LiveTableRow, ResultStrip, type Tone, useLiveTables } from '../../ui/kit/LiveTableList';
import { enterBaccarat } from '../../wallet/sessionController';

const WIN: Record<'B' | 'P' | 'T', { tone: Tone; label: string }> = {
  B: { tone: 'son', label: 'Cái' },
  P: { tone: 'cham', label: 'Con' },
  T: { tone: 'ngoc', label: 'Hòa' },
};

/** Các bàn Baccarat chung cầu trên server, cộng bàn học tự chia. */
export function BaccaratRooms() {
  const go = useApp((s) => s.go);
  const { tables, err } = useLiveTables('baccarat');
  const [soloSetup, setSoloSetup] = useState(false);
  const [enterErr, setEnterErr] = useState<string | null>(null);

  return (
    <AppShell active="play">
      <button type="button" onClick={() => go('lobby')} className="btn-ghost -ml-3 mb-2 min-h-[44px] rounded-lg px-3 text-[15px] font-semibold text-tro">
        <Icon name="back" size={18} />
        Sảnh
      </button>
      <PageTitle
        title="Baccarat"
        lead="Ở bàn chung, mọi người cùng xem một cầu: 15 giây đặt cửa, rồi bài được chia và lật. Muốn tự chia theo nhịp của mình thì vào bàn học."
      />
      {(err || enterErr) && (
        <p role="alert" className="mb-6 rounded-xl border border-son-sang/50 bg-son/15 px-4 py-3 text-[15px]">
          {enterErr ?? err}
        </p>
      )}

      {tables === null ? (
        <p className="py-10 text-center text-tro">Đang tải danh sách bàn…</p>
      ) : (
        <ul className="surface divide-y divide-line/[0.07] overflow-hidden">
          {tables.map((item) => {
            const recent = item.recentBaccarat;
            const count = (w: 'B' | 'P' | 'T') => recent.filter((r) => r.winner === w).length;
            return (
              <LiveTableRow
                key={item.def.id}
                item={item}
                badge={item.def.tableType === 'noCommission' ? 'Không hoa hồng' : 'Có hoa hồng'}
                roundWord="Ván"
                phaseLabels={{ betting: 'Nhận cược', action: 'Đang chia bài', reveal: 'Đang trả thưởng' }}
                onEnter={() => go('baccarat-live', item.def.id)}
                strip={
                  <ResultStrip
                    label={`Kết quả gần nhất: Cái ${count('B')}, Con ${count('P')}, Hòa ${count('T')}`}
                    items={recent.map((r, i) => ({ key: i, tone: WIN[r.winner].tone, title: WIN[r.winner].label }))}
                    legend={(['B', 'P', 'T'] as const).map((w) => ({ tone: WIN[w].tone, label: WIN[w].label, count: count(w) }))}
                  />
                }
              />
            );
          })}
        </ul>
      )}

      <section className="tray khay-van mt-8 flex flex-wrap items-center justify-between gap-5 p-6 sm:p-7" aria-labelledby="bac-hoc">
        <div className="max-w-xl">
          <h2 id="bac-hoc" className="font-display text-[28px] font-bold leading-none text-trung">
            Bàn học
          </h2>
          <p className="mt-2 text-[15px] leading-relaxed text-trung/80">
            Bạn tự bấm chia, không giới hạn thời gian. Mỗi ván có giải thích vì sao bên nào rút lá thứ ba, và bạn có thể nặn bài.
          </p>
        </div>
        <button type="button" onClick={() => setSoloSetup(true)} className="btn-secondary min-h-[50px] rounded-xl px-6 font-semibold">
          Mở bàn học
        </button>
      </section>

      {soloSetup && (
        <BaccaratSetup
          onCancel={() => setSoloSetup(false)}
          onEnter={(tableType, amount) => {
            try {
              enterBaccarat(tableType, amount);
              setSoloSetup(false);
            } catch (e) {
              setEnterErr(e instanceof Error ? e.message : 'Không vào bàn được.');
              setSoloSetup(false);
            }
          }}
        />
      )}
    </AppShell>
  );
}
