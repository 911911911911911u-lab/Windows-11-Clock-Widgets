export type ClockStyle = 'fluent-digital' | 'analog-modern' | 'flip-retro' | 'minimal-clean' | 'cyber-oled';

export type AccentColor = 'blue' | 'purple' | 'emerald' | 'amber' | 'rose' | 'slate';

export type ClockFontId =
  | 'outfit'
  | 'jakarta'
  | 'orbitron'
  | 'rajdhani'
  | 'russo'
  | 'montserrat'
  | 'comfortaa'
  | 'bebas'
  | 'exo'
  | 'playfair';

export interface ClockFontOption {
  id: ClockFontId;
  name: string;
  cssFamily: string;
  category: string;
}

export interface ClockPosition {
  x: number;
  y: number;
}

export interface FloatingScreenConfig {
  visible: boolean;
  position: ClockPosition;
  scale: number; // 0.5 to 2.0
  bgColor: string; // hex
  bgOpacity: number; // 0 (fully transparent) to 1 (opaque)
  textColor: string; // hex
  accentColor: string; // hex for seconds
  showSeconds: boolean;
  showDate: boolean;
  fontId: ClockFontId;
  alwaysOnTop: boolean;
  isLocked: boolean;
}

export interface ClockConfig {
  style: ClockStyle;
  is24Hour: boolean;
  fontId: ClockFontId;
  accentColor: AccentColor;
  desktopWallpaper: 'bloom-dark' | 'bloom-light' | 'sunrise' | 'flow' | 'minimal-slate';
  soundVolume: number; // 0 to 1
  autoSyncNtp: boolean;
  floatingScreen: FloatingScreenConfig;
}

export interface WorldCity {
  id: string;
  name: string;
  nameEn: string;
  country: string;
  capital: boolean;
  timezone: string;
  flag: string;
  lat?: number;
  lng?: number;
}

export interface WorldClockItem {
  id: string;
  cityId: string;
  cityName: string;
  country: string;
  timezone: string;
  flag: string;
}

export type AlarmSound = 'chime' | 'bell' | 'harp' | 'radar' | 'digital';

export interface AlarmItem {
  id: string;
  time: string; // "07:30"
  label: string;
  enabled: boolean;
  days: number[]; // 0=Sun, 1=Mon, ..., 6=Sat
  sound: AlarmSound;
}

export type ShutdownAction = 'shutdown' | 'restart' | 'sleep' | 'lock';

export interface ShutdownTask {
  active: boolean;
  action: ShutdownAction;
  targetTimestamp: number;
  initialSeconds: number;
  warningPromptShown: boolean;
}

export interface NtpSyncState {
  isSyncing: boolean;
  lastSyncTimestamp: number | null;
  driftMs: number;
  latencyMs: number;
  status: 'synced' | 'local' | 'error';
  serverName: string;
}
