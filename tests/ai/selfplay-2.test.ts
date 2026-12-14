import { describe, it } from 'vitest';
import { runSelfPlayBatch } from './selfplayHelpers';

// 4 tệp × 2.500 ván = 10.000 ván bot tự đấu (chạy song song).
describe('Bot tự đấu — phần 2/4', () => {
  it('2.500 ván (2–4 người, Tập sự/Trung bình/Khó): không sai luật, không treo, không lỗi', () => {
    runSelfPlayBatch(2027, 2500);
  });
});
