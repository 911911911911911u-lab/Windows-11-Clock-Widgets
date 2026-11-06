import React, { useState } from 'react';
import {
  Clock,
  Monitor,
  Power,
  Sliders,
  Volume2,
  VolumeX,
  Wifi,
  RefreshCw,
  Bell,
  Globe,
  ChevronUp,
  Download
} from 'lucide-react';
import { NtpSyncState } from '../types/clock';
import { formatTime, formatDateShortRu } from '../utils/clockUtils';

interface TrayBarProps {
  currentDate: Date;
  isMainWindowOpen: boolean;
  onToggleMainWindow: () => void;
  isScreenVisible: boolean;
  onToggleScreen: () => void;
  onOpenShutdown: () => void;
  onOpenAlarms: () => void;
  onOpenWorldClocks: () => void;
  ntpState: NtpSyncState;
  onSyncNtp: () => void;
  volume: number;
  onChangeVolume: (v: number) => void;
}

export const TrayBar: React.FC<TrayBarProps> = ({
  currentDate,
  isMainWindowOpen,
  onToggleMainWindow,
  isScreenVisible,
  onToggleScreen,
  onOpenShutdown,
  onOpenAlarms,
  onOpenWorldClocks,
  ntpState,
  onSyncNtp,
  volume,
  onChangeVolume
}) => {
  const [trayPopupOpen, setTrayPopupOpen] = useState(false);
  const [volumeFlyoutOpen, setVolumeFlyoutOpen] = useState(false);

  const { timeStr } = formatTime(currentDate, true, false, false);
  const dateStr = formatDateShortRu(currentDate);

  return (
    <>
      {/* Tray Context / Quick Menu Popup */}
      {trayPopupOpen && (
        <div
          className="fixed bottom-14 right-8 w-64 bg-neutral-900/95 backdrop-blur-2xl border border-white/20 rounded-2xl shadow-2xl p-3 text-white z-50 animate-in fade-in slide-in-from-bottom-2 duration-150"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="px-2 py-1 text-[11px] font-semibold text-white/50 uppercase tracking-wider border-b border-white/10 mb-2">
            Системный трей Windows 11
          </div>

          <div className="space-y-1">
            <button
              onClick={() => {
                onToggleMainWindow();
                setTrayPopupOpen(false);
              }}
              className="w-full px-3 py-2 rounded-xl text-left text-xs font-medium hover:bg-white/10 flex items-center justify-between transition-colors"
            >
              <div className="flex items-center gap-2">
                <Sliders className="w-4 h-4 text-sky-400" />
                <span>{isMainWindowOpen ? 'Скрыть окно в трей' : 'Открыть окно настроек'}</span>
              </div>
              <span className="text-[10px] text-white/40">{isMainWindowOpen ? 'Открыто' : 'В трее'}</span>
            </button>

            <button
              onClick={() => {
                onToggleScreen();
                setTrayPopupOpen(false);
              }}
              className="w-full px-3 py-2 rounded-xl text-left text-xs font-medium hover:bg-white/10 flex items-center justify-between transition-colors"
            >
              <div className="flex items-center gap-2">
                <Monitor className="w-4 h-4 text-emerald-400" />
                <span>Экран поверх окон</span>
              </div>
              <span className={`text-[10px] ${isScreenVisible ? 'text-emerald-400 font-semibold' : 'text-white/40'}`}>
                {isScreenVisible ? 'ВКЛ' : 'ВЫКЛ'}
              </span>
            </button>

            <button
              onClick={() => {
                onSyncNtp();
                setTrayPopupOpen(false);
              }}
              className="w-full px-3 py-2 rounded-xl text-left text-xs font-medium hover:bg-white/10 flex items-center gap-2 transition-colors"
            >
              <RefreshCw className="w-4 h-4 text-cyan-400" />
              <span>Синхронизировать время</span>
            </button>

            <button
              onClick={() => {
                onOpenShutdown();
                setTrayPopupOpen(false);
              }}
              className="w-full px-3 py-2 rounded-xl text-left text-xs font-medium hover:bg-white/10 flex items-center gap-2 transition-colors text-rose-300"
            >
              <Power className="w-4 h-4 text-rose-400" />
              <span>Автовыключение ПК</span>
            </button>

            <a
              href="./Windows11Clock.html"
              download="Windows11Clock.html"
              onClick={() => setTrayPopupOpen(false)}
              className="w-full px-3 py-2 rounded-xl text-left text-xs font-semibold hover:bg-emerald-500/20 text-emerald-300 flex items-center gap-2 transition-colors border border-emerald-500/30"
            >
              <Download className="w-4 h-4 text-emerald-400" />
              <span>Скачать Часы (Portable)</span>
            </a>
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
            <span>Громкость сигналов будильника</span>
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

      {/* Windows 11 Taskbar */}
      <footer className="fixed bottom-0 inset-x-0 h-12 bg-neutral-950/80 backdrop-blur-2xl border-t border-white/10 z-40 flex items-center justify-between px-3 select-none">
        {/* Left: Quick Desktop Brand */}
        <div className="flex items-center gap-2 text-white/70 px-2 py-1 rounded-lg text-xs font-medium">
          <Monitor className="w-4 h-4 text-sky-400" />
          <span className="hidden sm:inline">Windows 11 Clock & Widget</span>
        </div>

        {/* Center: Window launch button */}
        <div className="absolute left-1/2 -translate-x-1/2 flex items-center gap-1.5">
          {/* Start button */}
          <button
            onClick={onToggleMainWindow}
            className={`p-2 rounded-xl transition-all ${
              isMainWindowOpen ? 'bg-white/20 shadow-inner' : 'hover:bg-white/10'
            }`}
            title="Открыть/Свернуть окно настроек (Пуск)"
          >
            <div className="grid grid-cols-2 gap-0.5 w-4 h-4">
              <div className="bg-sky-400 rounded-[1px]" />
              <div className="bg-sky-400 rounded-[1px]" />
              <div className="bg-sky-400 rounded-[1px]" />
              <div className="bg-sky-400 rounded-[1px]" />
            </div>
          </button>

          {/* Main App Window Icon in Taskbar */}
          <button
            onClick={onToggleMainWindow}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl transition-all relative ${
              isMainWindowOpen
                ? 'bg-white/15 text-white shadow-sm'
                : 'text-white/60 hover:text-white hover:bg-white/10'
            }`}
            title="Окно программы (нажмите для отображения/скрытия в трей)"
          >
            <Clock className="w-4 h-4 text-sky-400" />
            <span className="text-xs font-medium">Центр часов</span>
            {isMainWindowOpen && (
              <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-4 h-0.5 rounded-full bg-sky-400" />
            )}
          </button>

          {/* Quick Toggle Floating Screen Button */}
          <button
            onClick={onToggleScreen}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs transition-all ${
              isScreenVisible
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                : 'text-white/60 hover:text-white hover:bg-white/10'
            }`}
            title="Включить / отключить экран часов поверх всех окон"
          >
            <Monitor className="w-3.5 h-3.5" />
            <span>Экран поверх окон</span>
          </button>
        </div>

        {/* Right: System Tray */}
        <div className="flex items-center gap-1 text-xs text-white/80">
          {/* Tray chevron menu toggle */}
          <button
            onClick={() => {
              setTrayPopupOpen(!trayPopupOpen);
              setVolumeFlyoutOpen(false);
            }}
            className={`p-1.5 rounded-lg transition-colors ${
              trayPopupOpen ? 'bg-white/20' : 'hover:bg-white/10'
            }`}
            title="Меню системного трея"
          >
            <ChevronUp className="w-3.5 h-3.5 text-white/70" />
          </button>

          {/* Dedicated Tray Clock App Icon */}
          <button
            onClick={onToggleMainWindow}
            className="p-1.5 rounded-lg hover:bg-white/10 relative"
            title={isMainWindowOpen ? 'Свернуть окно в трей' : 'Развернуть окно из трея'}
          >
            <Clock className="w-4 h-4 text-sky-400" />
            {!isMainWindowOpen && (
              <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-sky-400 ring-2 ring-neutral-950" />
            )}
          </button>

          {/* NTP Sync indicator */}
          <button
            onClick={onSyncNtp}
            className="p-1.5 rounded-lg hover:bg-white/10 text-sky-400"
            title={`NTP синхронизация: ${ntpState.status}. Смещение: ${ntpState.driftMs}мс`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${ntpState.isSyncing ? 'animate-spin' : ''}`} />
          </button>

          {/* Wi-Fi */}
          <div className="p-1.5 text-white/60" title="Сеть подключена">
            <Wifi className="w-3.5 h-3.5" />
          </div>

          {/* Volume */}
          <button
            onClick={() => {
              setVolumeFlyoutOpen(!volumeFlyoutOpen);
              setTrayPopupOpen(false);
            }}
            className="p-1.5 rounded-lg hover:bg-white/10"
            title="Громкость"
          >
            {volume === 0 ? <VolumeX className="w-3.5 h-3.5 text-white/50" /> : <Volume2 className="w-3.5 h-3.5 text-white/80" />}
          </button>

          {/* System tray Clock & Date */}
          <button
            onClick={onToggleMainWindow}
            className="flex flex-col items-end px-2 py-0.5 rounded-lg hover:bg-white/10 transition-colors"
            title="Открыть центр управления часами"
          >
            <span className="font-['Outfit'] font-semibold text-xs leading-tight text-white tabular-nums">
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
