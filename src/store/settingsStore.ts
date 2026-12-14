import { create } from 'zustand';
import { syncSettingsToBackend } from '../api/client';
import { DEFAULT_RULES, type RulesConfig, TIMING, cloneRules } from '../engine/rules.config';
import { KEYS, loadJSON, saveJSON } from './storage';

export type BotSpeed = 'slow' | 'normal' | 'fast';

export interface Settings {
  rules: RulesConfig;
  botSpeed: BotSpeed;
  /** 0 = không giới hạn */
  turnSeconds: number;
  sound: boolean;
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
}

export type BacSpeed = 'suspense' | 'normal' | 'fast' | 'instant';

export const DEFAULT_SETTINGS: Settings = {
  rules: cloneRules(DEFAULT_RULES),
  botSpeed: 'normal',
  turnSeconds: TIMING.defaultTurnSeconds,
  sound: true,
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
};

function loadSettings(): Settings {
  const saved = loadJSON<Partial<Settings>>(KEYS.settings, {});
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
  hydrate: (patch) => {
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
  };
  saveJSON(KEYS.settings, data);
  if (sync) syncSettingsToBackend(data);
}
