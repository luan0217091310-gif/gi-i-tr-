import { useApp } from '../../store/appStore';
import { AppShell, PageTitle } from '../../ui/kit/AppShell';
import { Icon } from '../../ui/kit/Icon';
import { LiveTableRow, ResultStrip, type Tone, useLiveTables } from '../../ui/kit/LiveTableList';

const OUT: Record<'tai' | 'xiu' | 'triple', { tone: Tone; label: string }> = {
  tai: { tone: 'son', label: 'Tài' },
  xiu: { tone: 'cham', label: 'Xỉu' },
  triple: { tone: 'vang', label: 'Bão' },
};

/** Các bàn Tài Xỉu chạy chung trên server. */
export function TaiXiuRooms() {
  const go = useApp((s) => s.go);
  const { tables, err } = useLiveTables('taixiu');

  return (
    <AppShell active="play">
      <button type="button" onClick={() => go('lobby')} className="btn-ghost -ml-3 mb-2 min-h-[44px] rounded-lg px-3 text-[15px] font-semibold text-tro">
        <Icon name="back" size={18} />
        Sảnh
      </button>
      <PageTitle title="Tài Xỉu" lead="Mỗi phiên có 15 giây đặt cửa, bát lắc 3 giây, rồi bạn tự kéo nắp để mở." />
      {err && (
        <p role="alert" className="mb-6 rounded-xl border border-son-sang/50 bg-son/15 px-4 py-3 text-[15px]">
          {err}
        </p>
      )}

      {tables === null ? (
        <p className="py-10 text-center text-tro">Đang tải danh sách bàn…</p>
      ) : (
        <ul className="surface divide-y divide-line/[0.07] overflow-hidden">
          {tables.map((item) => {
            const recent = item.recentTaiXiu;
            const count = (o: 'tai' | 'xiu' | 'triple') => recent.filter((r) => r.outcome === o).length;
            return (
              <LiveTableRow
                key={item.def.id}
                item={item}
                roundWord="Phiên"
                phaseLabels={{ betting: 'Nhận cược', action: 'Đang lắc bát', reveal: 'Đang mở bát' }}
                onEnter={() => go('taixiu-live', item.def.id)}
                strip={
                  <ResultStrip
                    label={`Kết quả gần nhất: Tài ${count('tai')}, Xỉu ${count('xiu')}, Bão ${count('triple')}`}
                    items={recent.map((r) => ({
                      key: r.roundInShoe,
                      tone: OUT[r.outcome].tone,
                      title: `Phiên ${r.roundInShoe}: ${r.dice.join(', ')} = ${r.total}`,
                    }))}
                    legend={(['tai', 'xiu', 'triple'] as const).map((o) => ({ tone: OUT[o].tone, label: OUT[o].label, count: count(o) }))}
                  />
                }
              />
            );
          })}
        </ul>
      )}

      <section className="mt-8 max-w-3xl" aria-labelledby="tx-xs">
        <h2 id="tx-xs" className="font-display text-[22px] font-bold text-trung">
          Kết quả trước không quyết định phiên sau
        </h2>
        <p className="mt-2 text-[15px] leading-relaxed text-tro">
          Ba viên xúc xắc có 216 cách rơi như nhau. Tài (tổng 11 đến 17) và Xỉu (4 đến 10) mỗi cửa có xác suất 48,61%; ba viên giống nhau (Bão) là 2,78% và khi đó cả Tài lẫn Xỉu đều thua. Một chuỗi Tài dài không làm Xỉu dễ ra hơn.
        </p>
      </section>
    </AppShell>
  );
}
