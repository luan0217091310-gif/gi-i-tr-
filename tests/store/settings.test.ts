import { describe, expect, it } from 'vitest';
import { DEFAULT_RULES } from '../../src/engine';
import { SETTINGS_VERSION, migrateSettings } from '../../src/store/settingsStore';

describe('Chuyển cài đặt cũ', () => {
  it('cài đặt lưu trước bản 2 (chiều kim đồng hồ là mặc định cũ) → chuyển sang ngược chiều', () => {
    const old = { rules: { ...DEFAULT_RULES, direction: 'cw' as const }, sound: false };
    const m = migrateSettings(old);
    expect(m.rules?.direction).toBe('ccw');
    expect(m.sound).toBe(false);
    expect(m.settingsVersion).toBe(SETTINGS_VERSION);
  });

  it('người chơi đã chọn chiều kim đồng hồ sau khi nâng cấp thì giữ nguyên lựa chọn', () => {
    const chosen = { rules: { ...DEFAULT_RULES, direction: 'cw' as const }, settingsVersion: SETTINGS_VERSION };
    expect(migrateSettings(chosen).rules?.direction).toBe('cw');
  });

  it('không có luật đã lưu thì không tạo thêm luật', () => {
    expect(migrateSettings({}).rules).toBeUndefined();
  });

  it('bản 3: giờ mỗi lượt "không giới hạn" (0) đổi về mặc định, giữ chiều đánh người chơi đã chọn ở bản 2', () => {
    const v2 = { rules: { ...DEFAULT_RULES, direction: 'cw' as const }, turnSeconds: 0, settingsVersion: 2 };
    const m = migrateSettings(v2);
    expect(m.turnSeconds).toBeGreaterThan(0);
    expect(m.rules?.direction).toBe('cw');
    expect(m.settingsVersion).toBe(SETTINGS_VERSION);
  });

  it('bản 3: giờ mỗi lượt đã chọn (vd 30 giây) giữ nguyên', () => {
    expect(migrateSettings({ turnSeconds: 30, settingsVersion: 2 }).turnSeconds).toBe(30);
  });
});
