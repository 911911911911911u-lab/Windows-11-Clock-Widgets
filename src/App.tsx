import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  ClockConfig,
  FloatingScreenConfig,
  WorldClockItem,
  WorldCity,
  AlarmItem,
  ShutdownTask,
  ShutdownAction,
  NtpSyncState
} from './types/clock';
import { FloatingScreenWidget } from './components/FloatingScreenWidget';
import { MainWindow } from './components/MainWindow';
import { TrayBar } from './components/TrayBar';
import { ActiveShutdownToast } from './components/ActiveShutdownToast';
import { AlarmRingingModal } from './components/AlarmRingingModal';
import {
  checkAlarmTrigger,
  calculateRemainingSeconds,
  syncInternetTime,
  playSynthesizedSound
} from './utils/clockUtils';
import { Monitor, Sliders, Bell, Power } from 'lucide-react';

const DEFAULT_FLOATING_SCREEN: FloatingScreenConfig = {
  visible: true,
  position: { x: 80, y: 80 },
  scale: 1.0,
  bgColor: '#000000',
  bgOpacity: 0.0, // 0% opacity = pure transparent background with 100% visible digits!
  textColor: '#ffffff',
  accentColor: '#38bdf8',
  showSeconds: true,
  showDate: true,
  fontId: 'outfit',
  alwaysOnTop: true,
  isLocked: false
};

const DEFAULT_CONFIG: ClockConfig = {
  style: 'fluent-digital',
  is24Hour: true,
  fontId: 'outfit',
  accentColor: 'blue',
  desktopWallpaper: 'bloom-dark',
  soundVolume: 0.8,
  autoSyncNtp: true,
  floatingScreen: DEFAULT_FLOATING_SCREEN
};

const DEFAULT_WORLD_CLOCKS: WorldClockItem[] = [
  { id: '1', cityId: 'moscow', cityName: 'Москва', country: 'Россия', timezone: 'Europe/Moscow', flag: '🇷🇺' },
  { id: '2', cityId: 'london', cityName: 'Лондон', country: 'Великобритания', timezone: 'Europe/London', flag: '🇬🇧' },
  { id: '3', cityId: 'tokyo', cityName: 'Токио', country: 'Япония', timezone: 'Asia/Tokyo', flag: '🇯🇵' },
  { id: '4', cityId: 'new-york', cityName: 'Нью-Йорк', country: 'США', timezone: 'America/New_York', flag: '🇺🇸' }
];

const DEFAULT_ALARMS: AlarmItem[] = [
  { id: '1', time: '08:00', label: 'Утренний подъем', enabled: false, days: [1, 2, 3, 4, 5], sound: 'chime' }
];

export default function App() {
  // Main window visibility (true = open, false = minimized to tray)
  const [isMainWindowOpen, setIsMainWindowOpen] = useState(true);

  // Configuration
  const [config, setConfig] = useState<ClockConfig>(() => {
    try {
      const saved = localStorage.getItem('win11_clock_config_v2');
      if (saved) {
        const parsed = JSON.parse(saved);
        return {
          ...DEFAULT_CONFIG,
          ...parsed,
          floatingScreen: { ...DEFAULT_FLOATING_SCREEN, ...(parsed.floatingScreen || {}) }
        };
      }
    } catch {
      // fallback
    }
    return DEFAULT_CONFIG;
  });

  // World Clocks list
  const [worldClocks, setWorldClocks] = useState<WorldClockItem[]>(() => {
    try {
      const saved = localStorage.getItem('win11_world_clocks');
      if (saved) return JSON.parse(saved);
    } catch {
      // fallback
    }
    return DEFAULT_WORLD_CLOCKS;
  });

  // Alarms list
  const [alarms, setAlarms] = useState<AlarmItem[]>(() => {
    try {
      const saved = localStorage.getItem('win11_alarms');
      if (saved) return JSON.parse(saved);
    } catch {
      // fallback
    }
    return DEFAULT_ALARMS;
  });

  // Shutdown Task
  const [shutdownTask, setShutdownTask] = useState<ShutdownTask>({
    active: false,
    action: 'shutdown',
    targetTimestamp: 0,
    initialSeconds: 0,
    warningPromptShown: false
  });
  const [remainingShutdownSeconds, setRemainingShutdownSeconds] = useState(0);

  // NTP Sync State
  const [ntpState, setNtpState] = useState<NtpSyncState>({
    isSyncing: false,
    lastSyncTimestamp: null,
    driftMs: 0,
    latencyMs: 14,
    status: 'synced',
    serverName: 'NTP Atomic Pool'
  });

  // Live Time
  const [currentDate, setCurrentDate] = useState<Date>(() => new Date(Date.now() + ntpState.driftMs));
  const [ringingAlarm, setRingingAlarm] = useState<AlarmItem | null>(null);
  const [isSimulatedShutdownTriggered, setIsSimulatedShutdownTriggered] = useState(false);

  const lastTriggeredMinuteRef = useRef<string>('');

  // Persist config
  const updateConfig = (newCfg: Partial<ClockConfig>) => {
    setConfig(prev => {
      const updated = { ...prev, ...newCfg };
      try {
        localStorage.setItem('win11_clock_config_v2', JSON.stringify(updated));
      } catch {
        // ignore
      }
      return updated;
    });
  };

  // Persist floating screen config
  const updateScreenConfig = (newScreenCfg: Partial<FloatingScreenConfig>) => {
    setConfig(prev => {
      const updatedScreen = { ...prev.floatingScreen, ...newScreenCfg };
      const updated = { ...prev, floatingScreen: updatedScreen };
      try {
        localStorage.setItem('win11_clock_config_v2', JSON.stringify(updated));
      } catch {
        // ignore
      }
      return updated;
    });
  };

  // Persist world clocks
  useEffect(() => {
    try {
      localStorage.setItem('win11_world_clocks', JSON.stringify(worldClocks));
    } catch {
      // ignore
    }
  }, [worldClocks]);

  // Persist alarms
  useEffect(() => {
    try {
      localStorage.setItem('win11_alarms', JSON.stringify(alarms));
    } catch {
      // ignore
    }
  }, [alarms]);

  // NTP Routine
  const handleSyncNtp = useCallback(async () => {
    setNtpState(prev => ({ ...prev, isSyncing: true }));
    try {
      const res = await syncInternetTime();
      setNtpState({
        isSyncing: false,
        lastSyncTimestamp: Date.now(),
        driftMs: res.driftMs,
        latencyMs: res.latencyMs,
        status: 'synced',
        serverName: res.server
      });
      playSynthesizedSound('chime', config.soundVolume * 0.4);
    } catch {
      setNtpState(prev => ({ ...prev, isSyncing: false, status: 'error' }));
    }
  }, [config.soundVolume]);

  useEffect(() => {
    handleSyncNtp();
  }, [handleSyncNtp]);

  // Clock Ticking Loop
  useEffect(() => {
    const timer = setInterval(() => {
      const adjustedNow = new Date(Date.now() + ntpState.driftMs);
      setCurrentDate(adjustedNow);

      // Check alarms trigger
      const currentMinuteKey = `${adjustedNow.getHours()}:${adjustedNow.getMinutes()}`;
      if (currentMinuteKey !== lastTriggeredMinuteRef.current) {
        lastTriggeredMinuteRef.current = currentMinuteKey;
        for (const alarm of alarms) {
          if (checkAlarmTrigger(alarm, adjustedNow)) {
            setRingingAlarm(alarm);
            break;
          }
        }
      }

      // Check shutdown countdown
      if (shutdownTask.active) {
        const remaining = calculateRemainingSeconds(shutdownTask.targetTimestamp, adjustedNow.getTime());
        setRemainingShutdownSeconds(remaining);

        if (remaining <= 120 && remaining > 115 && !shutdownTask.warningPromptShown) {
          setShutdownTask(prev => ({ ...prev, warningPromptShown: true }));
          playSynthesizedSound('bell', config.soundVolume);
        }

        if (remaining === 0) {
          setShutdownTask(prev => ({ ...prev, active: false }));
          setIsSimulatedShutdownTriggered(true);
          playSynthesizedSound('radar', config.soundVolume);
        }
      }
    }, 50);

    return () => clearInterval(timer);
  }, [ntpState.driftMs, alarms, shutdownTask, config.soundVolume]);

  // Alarms handlers
  const handleAddAlarm = (newAlarm: Omit<AlarmItem, 'id'>) => {
    setAlarms(prev => [...prev, { ...newAlarm, id: String(Date.now()) }]);
  };

  const handleToggleAlarm = (id: string) => {
    setAlarms(prev => prev.map(a => (a.id === id ? { ...a, enabled: !a.enabled } : a)));
  };

  const handleDeleteAlarm = (id: string) => {
    setAlarms(prev => prev.filter(a => a.id !== id));
  };

  // Shutdown handlers
  const handleStartShutdown = (action: ShutdownAction, seconds: number) => {
    const target = Date.now() + seconds * 1000;
    setShutdownTask({
      active: true,
      action,
      targetTimestamp: target,
      initialSeconds: seconds,
      warningPromptShown: false
    });
    setRemainingShutdownSeconds(seconds);
  };

  const handleCancelShutdown = () => {
    setShutdownTask(prev => ({ ...prev, active: false }));
    setRemainingShutdownSeconds(0);
  };

  // World Clocks handlers
  const handleAddWorldClock = (city: WorldCity) => {
    if (worldClocks.some(c => c.cityId === city.id)) return;
    setWorldClocks(prev => [
      ...prev,
      {
        id: String(Date.now()),
        cityId: city.id,
        cityName: city.name,
        country: city.country,
        timezone: city.timezone,
        flag: city.flag
      }
    ]);
  };

  const handleRemoveWorldClock = (id: string) => {
    setWorldClocks(prev => prev.filter(c => c.id !== id));
  };

  // Desktop Wallpaper
  const getWallpaperClass = () => {
    switch (config.desktopWallpaper) {
      case 'bloom-dark':
        return 'bg-gradient-to-br from-[#0c1427] via-[#09101f] to-[#040814]';
      case 'bloom-light':
        return 'bg-gradient-to-br from-[#d9e8fb] via-[#e8eff8] to-[#c7daf1] text-slate-800';
      case 'sunrise':
        return 'bg-gradient-to-br from-[#2a131b] via-[#1a0f1e] to-[#0d0914]';
      case 'flow':
        return 'bg-gradient-to-br from-[#07192f] via-[#0b2447] to-[#19376d]';
      case 'minimal-slate':
        return 'bg-[#0f172a]';
      default:
        return 'bg-[#09101f]';
    }
  };

  return (
    <div className={`relative w-screen h-screen overflow-hidden text-slate-100 select-none ${getWallpaperClass()}`}>
      {/* Windows 11 Desktop Ambient Light */}
      <div className="absolute top-1/4 left-1/3 w-[600px] h-[600px] bg-sky-500/10 rounded-full blur-[140px] pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-[500px] h-[500px] bg-indigo-500/10 rounded-full blur-[140px] pointer-events-none" />

      {/* Desktop Quick Shortcuts (left side) */}
      <div className="absolute top-6 left-6 flex flex-col gap-4 z-10">
        <button
          onClick={() => setIsMainWindowOpen(true)}
          className="flex flex-col items-center gap-1 w-20 p-2 rounded-xl hover:bg-white/10 active:bg-white/20 transition-all text-center group"
          title="Открыть окно настроек"
        >
          <div className="p-3 rounded-2xl bg-white/5 border border-white/10 shadow-lg group-hover:scale-105 transition-transform">
            <Sliders className="w-6 h-6 text-sky-400" />
          </div>
          <span className="text-[11px] font-medium text-white/90 drop-shadow-md">
            Центр часов
          </span>
        </button>

        <button
          onClick={() => updateScreenConfig({ visible: !config.floatingScreen.visible })}
          className="flex flex-col items-center gap-1 w-20 p-2 rounded-xl hover:bg-white/10 active:bg-white/20 transition-all text-center group"
          title="Включить / скрыть экран поверх окон"
        >
          <div className="p-3 rounded-2xl bg-white/5 border border-white/10 shadow-lg group-hover:scale-105 transition-transform">
            <Monitor className="w-6 h-6 text-emerald-400" />
          </div>
          <span className="text-[11px] font-medium text-white/90 drop-shadow-md">
            {config.floatingScreen.visible ? 'Скрыть экран' : 'Экран поверх'}
          </span>
        </button>
      </div>

      {/* 1. Floating Screen Widget (Always On Top, ONLY time & date, customizable transparency & color) */}
      <FloatingScreenWidget
        currentDate={currentDate}
        is24Hour={config.is24Hour}
        screenConfig={config.floatingScreen}
        onChangeScreenConfig={updateScreenConfig}
      />

      {/* 2. Main Window with all controls (can be minimized to tray) */}
      {isMainWindowOpen && (
        <MainWindow
          currentDate={currentDate}
          config={config}
          onChangeConfig={updateConfig}
          screenConfig={config.floatingScreen}
          onChangeScreenConfig={updateScreenConfig}
          onMinimizeToTray={() => setIsMainWindowOpen(false)}
          alarms={alarms}
          onAddAlarm={handleAddAlarm}
          onToggleAlarm={handleToggleAlarm}
          onDeleteAlarm={handleDeleteAlarm}
          shutdownTask={shutdownTask}
          remainingShutdownSeconds={remainingShutdownSeconds}
          onStartShutdown={handleStartShutdown}
          onCancelShutdown={handleCancelShutdown}
          worldClocks={worldClocks}
          onAddWorldClock={handleAddWorldClock}
          onRemoveWorldClock={handleRemoveWorldClock}
          ntpState={ntpState}
          onSyncNtp={handleSyncNtp}
        />
      )}

      {/* 3. Windows 11 Taskbar & System Tray */}
      <TrayBar
        currentDate={currentDate}
        isMainWindowOpen={isMainWindowOpen}
        onToggleMainWindow={() => setIsMainWindowOpen(prev => !prev)}
        isScreenVisible={config.floatingScreen.visible}
        onToggleScreen={() => updateScreenConfig({ visible: !config.floatingScreen.visible })}
        onOpenShutdown={() => setIsMainWindowOpen(true)}
        onOpenAlarms={() => setIsMainWindowOpen(true)}
        onOpenWorldClocks={() => setIsMainWindowOpen(true)}
        ntpState={ntpState}
        onSyncNtp={handleSyncNtp}
        volume={config.soundVolume}
        onChangeVolume={(v) => updateConfig({ soundVolume: v })}
      />

      {/* Critical Shutdown Notification Toast (when <= 120s) */}
      <ActiveShutdownToast
        task={shutdownTask}
        remainingSeconds={remainingShutdownSeconds}
        onCancel={handleCancelShutdown}
      />

      {/* Active Alarm Ringing Modal */}
      <AlarmRingingModal
        alarm={ringingAlarm}
        onDismiss={() => setRingingAlarm(null)}
        onSnooze={(minutes) => {
          setRingingAlarm(null);
          const snoozeTime = new Date(Date.now() + minutes * 60000);
          const hh = String(snoozeTime.getHours()).padStart(2, '0');
          const mm = String(snoozeTime.getMinutes()).padStart(2, '0');
          handleAddAlarm({
            time: `${hh}:${mm}`,
            label: `Отложенный: ${ringingAlarm?.label || 'Будильник'}`,
            enabled: true,
            days: [],
            sound: ringingAlarm?.sound || 'chime'
          });
        }}
        volume={config.soundVolume}
      />

      {/* Simulated Shutdown Screen */}
      {isSimulatedShutdownTriggered && (
        <div className="fixed inset-0 z-[200] bg-black flex flex-col items-center justify-center text-white p-6 animate-in fade-in duration-500">
          <div className="w-16 h-16 rounded-full border-4 border-sky-400 border-t-transparent animate-spin mb-6" />
          <h2 className="text-2xl font-light mb-2">Завершение работы Windows 11...</h2>
          <p className="text-sm text-white/60 mb-8">
            Таймер автовыключения сработал. Все процессы сохранены.
          </p>
          <button
            onClick={() => setIsSimulatedShutdownTriggered(false)}
            className="px-6 py-2.5 rounded-xl bg-white/20 hover:bg-white/30 text-white font-medium text-xs transition-colors"
          >
            Включить систему снова
          </button>
        </div>
      )}
    </div>
  );
}
