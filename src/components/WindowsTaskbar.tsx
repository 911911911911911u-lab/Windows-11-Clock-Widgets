import React, { useState } from 'react';
import {
  Clock,
  Bell,
  Power,
  Globe,
  Sliders,
  Volume2,
  VolumeX,
  Wifi,
  RefreshCw,
  Search,
  LayoutGrid,
  Check,
  RotateCcw,
  Moon,
  Lock,
  Monitor
} from 'lucide-react';
import { NtpSyncState, ShutdownAction } from '../types/clock';
import { formatTime, formatDateShortRu } from '../utils/clockUtils';

interface WindowsTaskbarProps {
  currentDate: Date;
  onOpenClock: () => void;
  onOpenAlarms: () => void;
  onOpenShutdown: () => void;
  onOpenWorldClocks: () => void;
  onOpenSettings: () => void;
  ntpState: NtpSyncState;
  onSyncNtp: () => void;
  volume: number;
  onChangeVolume: (v: number) => void;
  onQuickPowerAction: (action: ShutdownAction) => void;
}

export const WindowsTaskbar: React.FC<WindowsTaskbarProps> = ({
  currentDate,
  onOpenClock,
  onOpenAlarms,
  onOpenShutdown,
  onOpenWorldClocks,
  onOpenSettings,
  ntpState,
  onSyncNtp,
  volume,
  onChangeVolume,
  onQuickPowerAction
}) => {
  const [startMenuOpen, setStartMenuOpen] = useState(false);
  const [volumeFlyoutOpen, setVolumeFlyoutOpen] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);

  const { timeStr } = formatTime(currentDate, true, false, false);
  const dateStr = formatDateShortRu(currentDate);

  return (
    <>
      {/* Start Menu Flyout */}
      {startMenuOpen && (
        <div
          className="fixed bottom-14 left-1/2 -translate-x-1/2 w-[520px] bg-neutral-900/90 backdrop-blur-2xl border border-white/20 rounded-3xl shadow-2xl p-6 text-white z-50 animate-in fade-in slide-in-from-bottom-4 duration-200"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Search bar inside Start */}
          <div className="relative mb-5">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
            <input
              type="text"
              placeholder="Поиск приложений, виджетов и настроек..."
              className="w-full pl-10 pr-4 py-2.5 bg-black/40 border border-white/10 rounded-2xl text-xs text-white placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          {/* Pinned Section */}
          <div className="mb-6">
            <div className="flex items-center justify-between mb-3 px-1">
              <span className="text-xs font-semibold text-white/80">Закрепленные виджеты</span>
              <span className="text-[11px] text-sky-400">Все приложения</span>
            </div>

            <div className="grid grid-cols-4 gap-3 text-center">
              {[
                { label: 'Часы', icon: <Clock className="w-6 h-6 text-sky-400" />, onClick: onOpenClock },
                { label: 'Будильник', icon: <Bell className="w-6 h-6 text-amber-400" />, onClick: onOpenAlarms },
                { label: 'Автовыключение', icon: <Power className="w-6 h-6 text-rose-400" />, onClick: onOpenShutdown },
                { label: 'Мировое время', icon: <Globe className="w-6 h-6 text-emerald-400" />, onClick: onOpenWorldClocks },
                { label: 'Настройки', icon: <Sliders className="w-6 h-6 text-purple-400" />, onClick: onOpenSettings },
                { label: 'Синхронизация', icon: <RefreshCw className="w-6 h-6 text-cyan-400" />, onClick: onSyncNtp },
                { label: 'Монитор питания', icon: <Monitor className="w-6 h-6 text-indigo-400" />, onClick: onOpenShutdown }
              ].map((item, idx) => (
                <button
                  key={idx}
                  onClick={() => {
                    item.onClick();
                    setStartMenuOpen(false);
                  }}
                  className="p-3 rounded-2xl hover:bg-white/10 flex flex-col items-center justify-center gap-1.5 transition-colors group"
                >
                  <div className="p-2.5 rounded-xl bg-white/5 group-hover:bg-white/15 transition-colors">
                    {item.icon}
                  </div>
                  <span className="text-[11px] font-medium text-white/90 truncate w-full">
                    {item.label}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Bottom user profile & Power options */}
          <div className="pt-4 border-t border-white/10 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-sky-500 to-indigo-600 flex items-center justify-center text-xs font-bold text-white shadow-md">
                W11
              </div>
              <div>
                <div className="text-xs font-semibold text-white">Пользователь Windows</div>
                <div className="text-[10px] text-white/40">Администратор</div>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                onClick={() => {
                  onQuickPowerAction('lock');
                  setStartMenuOpen(false);
                }}
                className="p-2 rounded-xl text-white/60 hover:text-white hover:bg-white/10"
                title="Блокировка экрана"
              >
                <Lock className="w-4 h-4" />
              </button>
              <button
                onClick={() => {
                  onQuickPowerAction('sleep');
                  setStartMenuOpen(false);
                }}
                className="p-2 rounded-xl text-white/60 hover:text-white hover:bg-white/10"
                title="Спящий режим"
              >
                <Moon className="w-4 h-4" />
              </button>
              <button
                onClick={() => {
                  onQuickPowerAction('restart');
                  setStartMenuOpen(false);
                }}
                className="p-2 rounded-xl text-white/60 hover:text-white hover:bg-white/10"
                title="Перезагрузка"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                onClick={() => {
                  onQuickPowerAction('shutdown');
                  setStartMenuOpen(false);
                }}
                className="p-2 rounded-xl text-rose-400 hover:text-white hover:bg-rose-600 transition-colors"
                title="Выключение ПК"
              >
                <Power className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Volume Flyout */}
      {volumeFlyoutOpen && (
        <div
          className="fixed bottom-14 right-20 w-72 bg-neutral-900/90 backdrop-blur-2xl border border-white/20 rounded-2xl shadow-2xl p-4 text-white z-50 animate-in fade-in slide-in-from-bottom-2 duration-150"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between text-xs font-semibold text-white/70 mb-3">
            <span>Звуки будильника и уведомлений</span>
            <span className="font-mono text-sky-400">{Math.round(volume * 100)}%</span>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => onChangeVolume(volume > 0 ? 0 : 0.8)}
              className="p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10"
            >
              {volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-sky-400" />}
            </button>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={volume}
              onChange={(e) => onChangeVolume(parseFloat(e.target.value))}
              className="flex-1 accent-sky-500 cursor-pointer"
            />
          </div>
        </div>
      )}

      {/* Mini Calendar Flyout */}
      {calendarOpen && (
        <div
          className="fixed bottom-14 right-3 w-80 bg-neutral-900/90 backdrop-blur-2xl border border-white/20 rounded-2xl shadow-2xl p-4 text-white z-50 animate-in fade-in slide-in-from-bottom-2 duration-150"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between pb-3 border-b border-white/10 mb-3">
            <div className="font-semibold text-sm">
              {currentDate.toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' })}
            </div>
            <div className="text-xs font-mono text-sky-300">
              {formatTime(currentDate, true, true, false).timeStr}
            </div>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-xs">
            {['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map((d, i) => (
              <span key={i} className="text-[10px] text-white/40 font-medium py-1">
                {d}
              </span>
            ))}
            {Array.from({ length: 31 }, (_, i) => {
              const day = i + 1;
              const isToday = day === currentDate.getDate();
              return (
                <div
                  key={i}
                  className={`py-1.5 rounded-lg text-xs font-medium ${
                    isToday ? 'bg-sky-500 text-white font-bold shadow-sm' : 'hover:bg-white/10 text-white/80'
                  }`}
                >
                  {day}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* The Taskbar itself */}
      <footer className="fixed bottom-0 inset-x-0 h-12 bg-neutral-950/75 backdrop-blur-2xl border-t border-white/10 z-40 flex items-center justify-between px-3 select-none">
        {/* Left: Weather/Widget indicator */}
        <div className="flex items-center gap-2 text-white/70 hover:text-white px-2 py-1 rounded-lg hover:bg-white/10 cursor-pointer text-xs">
          <Globe className="w-4 h-4 text-sky-400" />
          <span className="hidden sm:inline font-medium">Виджеты Windows 11</span>
        </div>

        {/* Center: Windows 11 Taskbar Icons */}
        <div className="absolute left-1/2 -translate-x-1/2 flex items-center gap-1">
          {/* Start Button with Windows 11 4-tile logo */}
          <button
            onClick={() => {
              setStartMenuOpen(!startMenuOpen);
              setVolumeFlyoutOpen(false);
              setCalendarOpen(false);
            }}
            className={`p-2 rounded-xl transition-all ${
              startMenuOpen ? 'bg-white/20' : 'hover:bg-white/10'
            }`}
            title="Пуск Windows 11"
          >
            <div className="grid grid-cols-2 gap-0.5 w-4 h-4">
              <div className="bg-sky-400 rounded-[1px]" />
              <div className="bg-sky-400 rounded-[1px]" />
              <div className="bg-sky-400 rounded-[1px]" />
              <div className="bg-sky-400 rounded-[1px]" />
            </div>
          </button>

          {/* Quick taskbar pinned apps */}
          <button
            onClick={onOpenClock}
            className="p-2 rounded-xl text-sky-400 hover:bg-white/10 transition-colors relative"
            title="Часы на рабочем столе"
          >
            <Clock className="w-5 h-5" />
            <div className="absolute bottom-0.5 left-1/2 -translate-x-1/2 w-3 h-0.5 rounded-full bg-sky-400" />
          </button>

          <button
            onClick={onOpenWorldClocks}
            className="p-2 rounded-xl text-emerald-400 hover:bg-white/10 transition-colors"
            title="Мировое время столиц"
          >
            <Globe className="w-5 h-5" />
          </button>

          <button
            onClick={onOpenAlarms}
            className="p-2 rounded-xl text-amber-400 hover:bg-white/10 transition-colors"
            title="Будильник"
          >
            <Bell className="w-5 h-5" />
          </button>

          <button
            onClick={onOpenShutdown}
            className="p-2 rounded-xl text-rose-400 hover:bg-white/10 transition-colors"
            title="Автовыключение ПК"
          >
            <Power className="w-5 h-5" />
          </button>

          <button
            onClick={onOpenSettings}
            className="p-2 rounded-xl text-purple-400 hover:bg-white/10 transition-colors"
            title="Настройки часов"
          >
            <Sliders className="w-5 h-5" />
          </button>
        </div>

        {/* Right: System Tray */}
        <div className="flex items-center gap-1.5 text-xs text-white/80">
          {/* NTP Sync indicator */}
          <button
            onClick={onSyncNtp}
            className="p-1.5 rounded-lg hover:bg-white/10 text-sky-400 flex items-center gap-1"
            title={`NTP синхронизация: ${ntpState.status}. Смещение: ${ntpState.driftMs}мс`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${ntpState.isSyncing ? 'animate-spin' : ''}`} />
          </button>

          {/* Wi-Fi indicator */}
          <div className="p-1.5 text-white/60" title="Подключение к интернету: активно">
            <Wifi className="w-3.5 h-3.5" />
          </div>

          {/* Volume control */}
          <button
            onClick={() => {
              setVolumeFlyoutOpen(!volumeFlyoutOpen);
              setCalendarOpen(false);
              setStartMenuOpen(false);
            }}
            className="p-1.5 rounded-lg hover:bg-white/10"
            title="Громкость уведомлений"
          >
            {volume === 0 ? <VolumeX className="w-3.5 h-3.5 text-white/50" /> : <Volume2 className="w-3.5 h-3.5 text-white/80" />}
          </button>

          {/* System tray Clock & Date */}
          <button
            onClick={() => {
              setCalendarOpen(!calendarOpen);
              setVolumeFlyoutOpen(false);
              setStartMenuOpen(false);
            }}
            className="flex flex-col items-end px-2 py-0.5 rounded-lg hover:bg-white/10 transition-colors"
          >
            <span className="font-mono text-xs font-semibold leading-tight text-white tabular-nums">
              {timeStr}
            </span>
            <span className="text-[10px] text-white/60 leading-tight">
              {dateStr}
            </span>
          </button>
        </div>
      </footer>
    </>
  );
};
