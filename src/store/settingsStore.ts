import { create } from 'zustand';
import { syncSettingsToBackend } from '../api/client';
import { DEFAULT_RULES, type RulesConfig, TIMING, cloneRules } from '../engine/rules.config';
import { KEYS, loadJSON, saveJSON } from './storage';

export type BotSpeed = 'slow' | 'normal' | 'fast';
export type ThemeChoice = 'dark' | 'light' | 'system';

export interface Settings {
  rules: RulesConfig;
  botSpeed: BotSpeed;
  /** Giây cho mỗi lượt Tiến Lên (luôn có giờ; hết giờ thì tự bỏ lượt). */
  turnSeconds: number;
  sound: boolean;
  /** Âm lượng hiệu ứng và nhạc, 0–100. */
  volume: number;
  music: boolean;
  vibrate: boolean;
  fourColor: boolean;
  reducedMotion: boolean;
  /** Hiện tư duy máy (chế độ Luyện tập). */
  showBotThinking: boolean;
  /** Chấm nước đi (chế độ Luyện tập). */
  rateMoves: boolean;
  autoPass: boolean;
  showTracker: boolean;
  /** Mở bài máy (chế độ Luyện tập). */
  revealBots: boolean;
  /** Baccarat: tốc độ chia. */
  bacSpeed: BacSpeed;
  /** Baccarat: giả lập bàn live (đếm ngược 15 giây rồi tự chia). */
  bacLive: boolean;
  /** Baccarat: giải thích ván sau mỗi ván. */
  bacExplain: boolean;
  /** Baccarat: nặn bài. */
  bacSqueeze: boolean;
  /** Tài Xỉu: tự kéo nắp bát để mở (false = bát tự mở). */
  txManual: boolean;
  /** Giao diện: tối (sơn mài), sáng (men ngọc) hoặc theo hệ điều hành. Bàn chơi luôn tối. */
  theme: ThemeChoice;
  /** Phiên bản cài đặt. Bản 2: Tiến Lên mặc định đánh ngược chiều kim đồng hồ. */
  settingsVersion: number;
}

/** Tăng khi cần chuyển đổi cài đặt cũ một lần. */
export const SETTINGS_VERSION = 3;

/** Cài đặt lưu trước bản 2 ghi chiều 'cw' chỉ vì đó là mặc định cũ → chuyển sang ngược chiều kim đồng hồ. */
export function migrateSettings(saved: Partial<Settings>): Partial<Settings> {
  const v = saved.settingsVersion ?? 1;
  if (v >= SETTINGS_VERSION) return saved;
  let out: Partial<Settings> = { ...saved };
  // Bản 2: chiều đánh cũ 'cw' chỉ là mặc định cũ → ngược chiều kim đồng hồ.
  if (v < 2 && out.rules) out = { ...out, rules: { ...out.rules, direction: 'ccw' } };
  // Bản 3: bỏ "không giới hạn" giờ mỗi lượt; lượt nào cũng có đồng hồ.
  if (v < 3 && (out.turnSeconds === undefined || out.turnSeconds <= 0)) out = { ...out, turnSeconds: TIMING.defaultTurnSeconds };
  return { ...out, settingsVersion: SETTINGS_VERSION };
}

export type BacSpeed = 'suspense' | 'normal' | 'fast' | 'instant';

export const DEFAULT_SETTINGS: Settings = {
  rules: cloneRules(DEFAULT_RULES),
  botSpeed: 'normal',
  turnSeconds: TIMING.defaultTurnSeconds,
  sound: true,
  volume: 70,
  music: false,
  vibrate: true,
  fourColor: false,
  reducedMotion: false,
  showBotThinking: true,
  rateMoves: true,
  autoPass: false,
  showTracker: true,
  revealBots: false,
  bacSpeed: 'normal',
  bacLive: false,
  bacExplain: true,
  bacSqueeze: false,
  txManual: false,
  theme: 'dark',
  settingsVersion: SETTINGS_VERSION,
};

function loadSettings(): Settings {
  const saved = migrateSettings(loadJSON<Partial<Settings>>(KEYS.settings, {}));
  const rules = { ...DEFAULT_RULES, ...(saved.rules ?? {}) };
  rules.instantWin = { ...DEFAULT_RULES.instantWin, ...(saved.rules?.instantWin ?? {}) };
  rules.instantWinPriority = saved.rules?.instantWinPriority ?? [...DEFAULT_RULES.instantWinPriority];
  return { ...DEFAULT_SETTINGS, ...saved, rules };
}

interface SettingsStore extends Settings {
  set: (patch: Partial<Settings>) => void;
  setRules: (patch: Partial<RulesConfig>) => void;
  hydrate: (patch: Partial<Settings>) => void;
  reset: () => void;
}

export const useSettings = create<SettingsStore>((set, get) => ({
  ...loadSettings(),
  set: (patch) => {
    set(patch);
    persist(get());
  },
  setRules: (patch) => {
    set({ rules: { ...get().rules, ...patch } });
    persist(get());
  },
  hydrate: (incoming) => {
    const patch = migrateSettings(incoming);
    const rules = { ...get().rules, ...(patch.rules ?? {}) };
    rules.instantWin = { ...get().rules.instantWin, ...(patch.rules?.instantWin ?? {}) };
    set({ ...patch, rules });
    persist(get(), false);
  },
  reset: () => {
    set({ ...DEFAULT_SETTINGS, rules: cloneRules(DEFAULT_RULES) });
    persist(get());
  },
}));

function persist(s: Settings, sync = true): void {
  const data: Settings = {
    rules: s.rules,
    botSpeed: s.botSpeed,
    turnSeconds: s.turnSeconds,
    sound: s.sound,
    volume: s.volume,
    music: s.music,
    vibrate: s.vibrate,
    fourColor: s.fourColor,
    reducedMotion: s.reducedMotion,
    showBotThinking: s.showBotThinking,
    rateMoves: s.rateMoves,
    autoPass: s.autoPass,
    showTracker: s.showTracker,
    revealBots: s.revealBots,
    bacSpeed: s.bacSpeed,
    bacLive: s.bacLive,
    bacExplain: s.bacExplain,
    bacSqueeze: s.bacSqueeze,
    txManual: s.txManual,
    theme: s.theme,
    settingsVersion: SETTINGS_VERSION,
  };
  saveJSON(KEYS.settings, data);
  if (sync) syncSettingsToBackend(data);
}
