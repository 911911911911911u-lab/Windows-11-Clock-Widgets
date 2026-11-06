import React, { useState } from 'react';
import {
  Monitor,
  Bell,
  Power,
  Globe,
  RefreshCw,
  Minus,
  X,
  Palette,
  Sliders,
  Type,
  HelpCircle,
  Sun,
  Moon,
  Trash2,
  Plus,
  Volume2,
  Lock,
  RotateCcw,
  Square,
  Play,
  Copy,
  Check,
  Search,
  Eye,
  Clock as ClockIcon,
  Download,
  FolderArchive,
  FileCode,
  ExternalLink,
  Sparkles
} from 'lucide-react';
import {
  ClockConfig,
  FloatingScreenConfig,
  ClockFontId,
  AlarmItem,
  AlarmSound,
  ShutdownAction,
  ShutdownTask,
  WorldClockItem,
  WorldCity,
  NtpSyncState
} from '../types/clock';
import { CleanPipStream } from './CleanPipStream';
import {
  CITIES_DATABASE,
  CLOCK_FONTS,
  getClockFontFamily,
  getTimeForZone,
  playSynthesizedSound,
  formatCountdown,
  getWindowsShutdownCommand,
  formatDateRu
} from '../utils/clockUtils';

interface MainWindowProps {
  currentDate: Date;
  config: ClockConfig;
  onChangeConfig: (newCfg: Partial<ClockConfig>) => void;
  screenConfig: FloatingScreenConfig;
  onChangeScreenConfig: (newCfg: Partial<FloatingScreenConfig>) => void;
  onMinimizeToTray: () => void;
  alarms: AlarmItem[];
  onAddAlarm: (alarm: Omit<AlarmItem, 'id'>) => void;
  onToggleAlarm: (id: string) => void;
  onDeleteAlarm: (id: string) => void;
  shutdownTask: ShutdownTask;
  remainingShutdownSeconds: number;
  onStartShutdown: (action: ShutdownAction, seconds: number) => void;
  onCancelShutdown: () => void;
  worldClocks: WorldClockItem[];
  onAddWorldClock: (city: WorldCity) => void;
  onRemoveWorldClock: (id: string) => void;
  ntpState: NtpSyncState;
  onSyncNtp: () => void;
}

const BG_COLOR_PRESETS = [
  { name: 'Полностью прозрачный', hex: '#000000', opacity: 0 },
  { name: 'Черный глубокий', hex: '#000000', opacity: 0.8 },
  { name: 'Тёмно-синий Windows', hex: '#09101f', opacity: 0.85 },
  { name: 'Slate полупрозрачный', hex: '#0f172a', opacity: 0.5 },
  { name: 'Акриловый серый', hex: '#1e293b', opacity: 0.75 },
  { name: 'Изумрудно-тёмный', hex: '#064e3b', opacity: 0.8 }
];

const TEXT_COLOR_PRESETS = [
  { name: 'Чистый белый', hex: '#ffffff' },
  { name: 'Неоновый голубой', hex: '#38bdf8' },
  { name: 'Мятный зеленый', hex: '#4ade80' },
  { name: 'Солнечный янтарь', hex: '#fbbf24' },
  { name: 'Нежный розовый', hex: '#fb7185' },
  { name: 'Лавандовый фиолетовый', hex: '#c084fc' }
];

const SOUND_LABELS: { id: AlarmSound; name: string }[] = [
  { id: 'chime', name: 'Кристальный перезвон (Win 11)' },
  { id: 'bell', name: 'Классический колокольчик' },
  { id: 'harp', name: 'Нежная арфа' },
  { id: 'radar', name: 'Импульсный радар' },
  { id: 'digital', name: 'Цифровой бипер' }
];

const DAYS_SHORT = [
  { id: 1, label: 'Пн' },
  { id: 2, label: 'Вт' },
  { id: 3, label: 'Ср' },
  { id: 4, label: 'Чт' },
  { id: 5, label: 'Пт' },
  { id: 6, label: 'Сб' },
  { id: 0, label: 'Вс' }
];

export const MainWindow: React.FC<MainWindowProps> = ({
  currentDate,
  config,
  onChangeConfig,
  screenConfig,
  onChangeScreenConfig,
  onMinimizeToTray,
  alarms,
  onAddAlarm,
  onToggleAlarm,
  onDeleteAlarm,
  shutdownTask,
  remainingShutdownSeconds,
  onStartShutdown,
  onCancelShutdown,
  worldClocks,
  onAddWorldClock,
  onRemoveWorldClock,
  ntpState,
  onSyncNtp
}) => {
  const [activeTab, setActiveTab] = useState<'screen' | 'alarms' | 'shutdown' | 'world' | 'settings' | 'portable'>('screen');
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [downloadingFile, setDownloadingFile] = useState<string | null>(null);

  const handleSafeDownload = async (filename: string, directUrl: string) => {
    setDownloadingFile(filename);
    try {
      const res = await fetch(directUrl);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      if (blob.size === 0) throw new Error('Empty file');
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 20000);
    } catch {
      // Fallback: open in new tab
      window.open(directUrl, '_blank');
    } finally {
      setDownloadingFile(null);
    }
  };

  // Alarm form states
  const [isCreatingAlarm, setIsCreatingAlarm] = useState(false);
  const [alarmTime, setAlarmTime] = useState('07:30');
  const [alarmLabel, setAlarmLabel] = useState('Будильник');
  const [alarmSound, setAlarmSound] = useState<AlarmSound>('chime');
  const [alarmDays, setAlarmDays] = useState<number[]>([]);

  // Shutdown states
  const [shutdownAction, setShutdownAction] = useState<ShutdownAction>('shutdown');
  const [shutdownMinutes, setShutdownMinutes] = useState(45);
  const [copiedCmd, setCopiedCmd] = useState(false);

  // World search state
  const [searchCity, setSearchCity] = useState('');

  const currentSeconds = shutdownTask.active ? remainingShutdownSeconds : shutdownMinutes * 60;
  const windowsCmd = getWindowsShutdownCommand(
    shutdownTask.active ? shutdownTask.action : shutdownAction,
    currentSeconds
  );

  const handleCopyCmd = () => {
    navigator.clipboard.writeText(windowsCmd);
    setCopiedCmd(true);
    setTimeout(() => setCopiedCmd(false), 2000);
  };

  const handleCreateAlarmSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onAddAlarm({
      time: alarmTime,
      label: alarmLabel.trim() || 'Будильник',
      enabled: true,
      days: alarmDays,
      sound: alarmSound
    });
    setIsCreatingAlarm(false);
    setAlarmLabel('Будильник');
  };

  const handleStartShutdownSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onStartShutdown(shutdownAction, Math.max(10, shutdownMinutes * 60));
  };

  const filteredCities = CITIES_DATABASE.filter(c =>
    !searchCity ||
    c.name.toLowerCase().includes(searchCity.toLowerCase()) ||
    c.country.toLowerCase().includes(searchCity.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 sm:p-8 pointer-events-none">
      <div
        className="pointer-events-auto w-full max-w-4xl bg-neutral-900/95 border border-white/20 rounded-3xl shadow-[0_20px_60px_rgba(0,0,0,0.6)] backdrop-blur-2xl text-white overflow-hidden flex flex-col max-h-[92vh] animate-in fade-in zoom-in-95 duration-200"
        role="dialog"
        aria-labelledby="main-window-title"
      >
        {/* Windows 11 Title Bar */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-white/5 border-b border-white/10 select-none">
          <div className="flex items-center gap-2.5">
            <div className="w-6 h-6 rounded-lg bg-sky-500/20 border border-sky-400/40 flex items-center justify-center">
              <ClockIcon className="w-3.5 h-3.5 text-sky-400" />
            </div>
            <span id="main-window-title" className="text-xs font-semibold tracking-wide text-white/90">
              Часы Windows 11 · Центр управления виджетом
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {/* Download Safe Button in Title Bar */}
            <button
              onClick={() => handleSafeDownload('Windows11Clock.html', './Windows11Clock.html')}
              className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 hover:text-emerald-200 text-xs flex items-center gap-1.5 transition-colors border border-emerald-400/30 shadow-sm"
              title="Скачать автономный файл Windows 11 Clock (работает в 1 клик без распаковки)"
            >
              <Download className={`w-3.5 h-3.5 ${downloadingFile ? 'animate-bounce' : ''}`} />
              <span className="text-[11px] font-semibold">{downloadingFile ? 'Загрузка...' : 'Скачать Часы'}</span>
            </button>

            {/* Help / How to launch button */}
            <button
              onClick={() => setShowHelpModal(true)}
              className="px-2.5 py-1 rounded-lg text-sky-400 hover:text-sky-300 hover:bg-sky-500/10 text-xs flex items-center gap-1.5 transition-colors border border-sky-400/20"
              title="Инструкция: как запускать часы"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span className="text-[11px] font-medium">Как запускать</span>
            </button>

            {/* Minimize to Tray button */}
            <button
              onClick={onMinimizeToTray}
              className="px-2.5 py-1 rounded-lg text-white/60 hover:text-white hover:bg-white/10 text-xs flex items-center gap-1.5 transition-colors"
              title="Скрыть окно в системный трей (останется плавающий экран)"
            >
              <Minus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline text-[11px]">Свернуть в трей</span>
            </button>

            {/* Close button (also minimizes to tray) */}
            <button
              onClick={onMinimizeToTray}
              className="p-1.5 rounded-lg text-white/60 hover:text-white hover:bg-rose-500/30 transition-colors"
              title="Закрыть окно (свернуть в трей)"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Tab Navigation Strip */}
        <div className="flex items-center gap-1 px-5 pt-3 border-b border-white/10 bg-white/[0.02] overflow-x-auto no-scrollbar">
          {[
            { id: 'screen', label: 'Экран поверх окон', icon: <Monitor className="w-4 h-4" /> },
            { id: 'alarms', label: `Будильники (${alarms.filter(a => a.enabled).length})`, icon: <Bell className="w-4 h-4" /> },
            { id: 'shutdown', label: shutdownTask.active ? 'Автовыключение (Идет!)' : 'Автовыключение ПК', icon: <Power className="w-4 h-4" /> },
            { id: 'world', label: `Столицы мира (${worldClocks.length})`, icon: <Globe className="w-4 h-4" /> },
            { id: 'settings', label: 'NTP и параметры', icon: <Sliders className="w-4 h-4" /> },
            { id: 'portable', label: 'Скачать EXE', icon: <Download className="w-4 h-4 text-emerald-400" /> }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-t-xl text-xs font-semibold whitespace-nowrap transition-colors border-b-2 ${
                activeTab === tab.id
                  ? 'border-sky-400 bg-white/10 text-sky-300'
                  : 'border-transparent text-white/60 hover:text-white hover:bg-white/5'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* TAB 1: Floating Screen Settings (Экран поверх всех окон) */}
          {activeTab === 'screen' && (
            <div className="space-y-6">
              {/* Header and Live Preview Card */}
              <div className="p-6 rounded-3xl bg-black/40 border border-white/10 relative overflow-hidden flex flex-col items-center justify-center">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-white/50 mb-3">
                  Предварительный просмотр экрана поверх окон
                </span>

                {/* Simulated Floating Screen preview */}
                <div
                  style={{
                    backgroundColor: `rgba(0, 0, 0, ${screenConfig.bgOpacity})`,
                    backdropFilter: screenConfig.bgOpacity > 0 ? 'blur(12px)' : 'none'
                  }}
                  className="px-8 py-5 rounded-3xl border border-white/15 flex flex-col items-center justify-center transition-all shadow-xl"
                >
                  <div
                    style={{
                      color: screenConfig.textColor || '#ffffff',
                      textShadow: '0 2px 10px rgba(0, 0, 0, 0.8)',
                      fontFamily: getClockFontFamily(screenConfig.fontId)
                    }}
                    className="flex items-baseline font-extrabold text-5xl tracking-tight tabular-nums"
                  >
                    <span>12:00</span>
                    {screenConfig.showSeconds && (
                      <span
                        style={{ color: screenConfig.accentColor || screenConfig.textColor || '#38bdf8' }}
                        className="text-3xl ml-1 font-semibold"
                      >
                        :00
                      </span>
                    )}
                  </div>
                  {screenConfig.showDate && (
                    <div
                      style={{
                        color: screenConfig.textColor || '#ffffff',
                        fontFamily: getClockFontFamily(screenConfig.fontId)
                      }}
                      className="mt-1 text-xs opacity-90 text-center font-medium"
                    >
                      {formatDateRu(currentDate)}
                    </div>
                  )}
                </div>

                <div className="mt-4 flex items-center gap-3">
                  <CleanPipStream
                    currentDate={currentDate}
                    is24Hour={config.is24Hour}
                    screenConfig={screenConfig}
                  />

                  <button
                    onClick={() => onChangeScreenConfig({ visible: !screenConfig.visible })}
                    className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors ${
                      screenConfig.visible
                        ? 'bg-sky-600 text-white'
                        : 'bg-white/10 text-white/60 hover:text-white'
                    }`}
                  >
                    {screenConfig.visible ? 'Экран включен' : 'Включить экран'}
                  </button>

                  <button
                    onClick={() => onChangeScreenConfig({ position: { x: 80, y: 80 } })}
                    className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white/80 text-xs font-medium transition-colors"
                  >
                    Сбросить позицию
                  </button>
                </div>
              </div>

              {/* Controls Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Background Transparency & Color */}
                <div className="p-5 rounded-2xl bg-white/5 border border-white/10 space-y-4">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-white/60">
                    <Palette className="w-4 h-4 text-sky-400" />
                    Фон экрана (Прозрачность и цвет)
                  </div>

                  {/* Opacity slider: 0% to 100% */}
                  <div>
                    <div className="flex justify-between text-xs text-white/80 mb-1.5">
                      <span>Прозрачность фона экрана</span>
                      <span className="font-mono text-sky-400 font-bold">
                        {Math.round(screenConfig.bgOpacity * 100)}%
                        {screenConfig.bgOpacity === 0 && ' (Полная прозрачность)'}
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.05"
                      value={screenConfig.bgOpacity}
                      onChange={(e) => onChangeScreenConfig({ bgOpacity: parseFloat(e.target.value) })}
                      className="w-full accent-sky-500 cursor-pointer"
                    />
                    <div className="flex justify-between text-[10px] text-white/40 mt-1">
                      <span>0% (Только цифры и дата!)</span>
                      <span>50%</span>
                      <span>100% (Непрозрачный)</span>
                    </div>
                  </div>

                  {/* Background Presets */}
                  <div>
                    <label className="block text-xs text-white/60 mb-2">Шаблоны фона:</label>
                    <div className="grid grid-cols-3 gap-2">
                      {BG_COLOR_PRESETS.map((p, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => onChangeScreenConfig({ bgColor: p.hex, bgOpacity: p.opacity })}
                          className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-left text-[11px] truncate text-white/80 transition-colors"
                        >
                          {p.name}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Custom Background Color Picker */}
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-xs text-white/70">Свой цвет фона:</span>
                    <input
                      type="color"
                      value={screenConfig.bgColor || '#000000'}
                      onChange={(e) => onChangeScreenConfig({ bgColor: e.target.value })}
                      className="w-8 h-8 rounded-lg cursor-pointer bg-transparent border-0"
                    />
                  </div>
                </div>

                {/* Text Color & Size Scale */}
                <div className="p-5 rounded-2xl bg-white/5 border border-white/10 space-y-4">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-white/60">
                    <Sliders className="w-4 h-4 text-emerald-400" />
                    Цвет часов и размер
                  </div>

                  {/* Size Scale slider: 50% to 200% */}
                  <div>
                    <div className="flex justify-between text-xs text-white/80 mb-1.5">
                      <span>Размер / Масштаб часов</span>
                      <span className="font-mono text-emerald-400 font-bold">
                        {Math.round(screenConfig.scale * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0.5"
                      max="2.0"
                      step="0.05"
                      value={screenConfig.scale}
                      onChange={(e) => onChangeScreenConfig({ scale: parseFloat(e.target.value) })}
                      className="w-full accent-emerald-500 cursor-pointer"
                    />
                    <div className="flex justify-between text-[10px] text-white/40 mt-1">
                      <span>Компактный (50%)</span>
                      <span>Стандарт (100%)</span>
                      <span>Крупный (200%)</span>
                    </div>
                  </div>

                  {/* Text Color Presets */}
                  <div>
                    <label className="block text-xs text-white/60 mb-2">Цвет цифр и даты:</label>
                    <div className="grid grid-cols-3 gap-2">
                      {TEXT_COLOR_PRESETS.map((p, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => onChangeScreenConfig({ textColor: p.hex, accentColor: p.hex })}
                          className={`flex items-center gap-2 p-2 rounded-xl border text-left transition-all ${
                            screenConfig.textColor === p.hex
                              ? 'border-white bg-white/15'
                              : 'border-white/10 bg-white/5 hover:bg-white/10'
                          }`}
                        >
                          <span
                            className="w-3.5 h-3.5 rounded-full shrink-0 shadow-sm"
                            style={{ backgroundColor: p.hex }}
                          />
                          <span className="text-[11px] truncate text-white/90">{p.name.split(' ')[0]}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Custom Text Color Picker */}
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-xs text-white/70">Свой цвет цифр:</span>
                    <input
                      type="color"
                      value={screenConfig.textColor || '#ffffff'}
                      onChange={(e) => onChangeScreenConfig({ textColor: e.target.value, accentColor: e.target.value })}
                      className="w-8 h-8 rounded-lg cursor-pointer bg-transparent border-0"
                    />
                  </div>
                </div>
              </div>

              {/* 10 Fonts Selection Section */}
              <div className="p-5 rounded-2xl bg-white/5 border border-white/10 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-white/60">
                    <Type className="w-4 h-4 text-sky-400" />
                    <span>Шрифт часов (10 стилей на выбор, чистый 0 без точки)</span>
                  </div>
                  <span className="text-[11px] text-sky-400 font-medium">
                    Активен: {CLOCK_FONTS.find(f => f.id === screenConfig.fontId)?.name || 'Outfit'}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  {CLOCK_FONTS.map(font => {
                    const isSelected = (screenConfig.fontId || 'outfit') === font.id;
                    return (
                      <button
                        key={font.id}
                        type="button"
                        onClick={() => onChangeScreenConfig({ fontId: font.id })}
                        className={`p-3 rounded-2xl border text-center transition-all flex flex-col items-center justify-center gap-1.5 ${
                          isSelected
                            ? 'border-sky-400 bg-sky-500/20 shadow-md ring-1 ring-sky-400/50'
                            : 'border-white/10 bg-white/5 hover:bg-white/10'
                        }`}
                      >
                        <span
                          style={{ fontFamily: font.cssFamily }}
                          className="text-2xl font-bold tracking-tight text-white tabular-nums drop-shadow-sm"
                        >
                          08:45
                        </span>
                        <div className="text-xs font-semibold text-white/95 leading-tight">{font.name}</div>
                        <span className="text-[10px] text-white/50 leading-tight">{font.category}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Elements Toggles */}
              <div className="p-4 rounded-2xl bg-white/5 border border-white/10 flex flex-wrap gap-6 text-xs text-white/80">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={screenConfig.showSeconds}
                    onChange={(e) => onChangeScreenConfig({ showSeconds: e.target.checked })}
                    className="w-4 h-4 rounded text-sky-500 accent-sky-500"
                  />
                  <span>Показывать секунды</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={screenConfig.showDate}
                    onChange={(e) => onChangeScreenConfig({ showDate: e.target.checked })}
                    className="w-4 h-4 rounded text-sky-500 accent-sky-500"
                  />
                  <span>Показывать дату</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={screenConfig.isLocked}
                    onChange={(e) => onChangeScreenConfig({ isLocked: e.target.checked })}
                    className="w-4 h-4 rounded text-sky-500 accent-sky-500"
                  />
                  <span>Заблокировать позицию (защита от случайного сдвига)</span>
                </label>
              </div>
            </div>
          )}

          {/* TAB 2: Alarms (Будильники) */}
          {activeTab === 'alarms' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">Список будильников</h3>
                {!isCreatingAlarm && (
                  <button
                    onClick={() => setIsCreatingAlarm(true)}
                    className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-medium text-xs flex items-center gap-1.5 transition-colors shadow-sm"
                  >
                    <Plus className="w-4 h-4" />
                    Добавить будильник
                  </button>
                )}
              </div>

              {isCreatingAlarm && (
                <form onSubmit={handleCreateAlarmSubmit} className="p-5 rounded-2xl bg-white/5 border border-white/15 space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-white/60 uppercase">Настройка нового будильника</span>
                    <button type="button" onClick={() => setIsCreatingAlarm(false)} className="text-xs text-white/50 hover:text-white">
                      Отмена
                    </button>
                  </div>

                  <div className="flex justify-center py-2">
                    <input
                      type="time"
                      value={alarmTime}
                      onChange={(e) => setAlarmTime(e.target.value)}
                      className="px-5 py-2 rounded-2xl bg-neutral-950 border border-white/20 text-3xl font-mono font-bold text-center text-white"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs text-white/60 mb-1">Название:</label>
                    <input
                      type="text"
                      value={alarmLabel}
                      onChange={(e) => setAlarmLabel(e.target.value)}
                      className="w-full px-3 py-2 bg-neutral-950 border border-white/15 rounded-xl text-xs text-white"
                      placeholder="Подъем, Важная встреча..."
                    />
                  </div>

                  <div>
                    <label className="block text-xs text-white/60 mb-1.5">Дни повтора:</label>
                    <div className="flex gap-1">
                      {DAYS_SHORT.map(d => (
                        <button
                          type="button"
                          key={d.id}
                          onClick={() =>
                            setAlarmDays(prev =>
                              prev.includes(d.id) ? prev.filter(x => x !== d.id) : [...prev, d.id]
                            )
                          }
                          className={`w-9 h-9 rounded-xl text-xs font-bold transition-all ${
                            alarmDays.includes(d.id)
                              ? 'bg-sky-500 text-white'
                              : 'bg-white/5 text-white/60 hover:bg-white/10'
                          }`}
                        >
                          {d.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs text-white/60 mb-1">Мелодия звонка:</label>
                    <div className="flex items-center gap-2">
                      <select
                        value={alarmSound}
                        onChange={(e) => setAlarmSound(e.target.value as AlarmSound)}
                        className="flex-1 px-3 py-2 bg-neutral-950 border border-white/15 rounded-xl text-xs text-white"
                      >
                        {SOUND_LABELS.map(s => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => playSynthesizedSound(alarmSound, config.soundVolume)}
                        className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white"
                        title="Прослушать звук"
                      >
                        <Volume2 className="w-4 h-4 text-sky-400" />
                      </button>
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setIsCreatingAlarm(false)}
                      className="px-4 py-2 text-xs rounded-xl bg-white/5 text-white/70"
                    >
                      Отмена
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-500 rounded-xl"
                    >
                      Сохранить будильник
                    </button>
                  </div>
                </form>
              )}

              {/* List */}
              <div className="space-y-2">
                {alarms.map(alarm => (
                  <div
                    key={alarm.id}
                    className="flex items-center justify-between p-4 rounded-2xl bg-white/5 border border-white/10"
                  >
                    <div className="flex items-center gap-3">
                      <button
                        onClick={() => onToggleAlarm(alarm.id)}
                        className={`w-11 h-6 rounded-full transition-colors p-0.5 relative ${
                          alarm.enabled ? 'bg-sky-500' : 'bg-white/20'
                        }`}
                        aria-label={`Переключить будильник ${alarm.label}`}
                      >
                        <div
                          className={`w-5 h-5 rounded-full bg-white transition-transform ${
                            alarm.enabled ? 'translate-x-5' : 'translate-x-0'
                          }`}
                        />
                      </button>
                      <div>
                        <div className="flex items-baseline gap-2">
                          <span className="font-mono text-2xl font-bold tabular-nums">{alarm.time}</span>
                          <span className="text-xs text-white/80">{alarm.label}</span>
                        </div>
                        <div className="text-[11px] text-white/40">
                          {alarm.days.length === 0 ? 'Однократно' : 'По дням'} ·{' '}
                          {SOUND_LABELS.find(s => s.id === alarm.sound)?.name.split(' ')[0]}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => playSynthesizedSound(alarm.sound, config.soundVolume)}
                        className="p-2 rounded-xl text-white/50 hover:text-white hover:bg-white/10"
                        title="Прослушать"
                      >
                        <Volume2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => onDeleteAlarm(alarm.id)}
                        className="p-2 rounded-xl text-white/40 hover:text-rose-400 hover:bg-rose-500/10"
                        title="Удалить"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 3: Auto-Shutdown (Автовыключение ПК) */}
          {activeTab === 'shutdown' && (
            <div className="space-y-5">
              {shutdownTask.active ? (
                <div className="p-6 rounded-3xl bg-rose-500/15 border border-rose-500/30 text-center">
                  <div className="flex items-center justify-center gap-2 text-rose-300 text-xs font-semibold uppercase mb-1">
                    <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
                    Запланировано действие
                  </div>
                  <h3 className="text-xl font-bold mb-2">Выключение ПК</h3>
                  <div className="font-mono text-5xl font-bold text-rose-300 my-4 tabular-nums">
                    {formatCountdown(remainingShutdownSeconds)}
                  </div>
                  <button
                    onClick={onCancelShutdown}
                    className="px-6 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-semibold text-xs shadow-lg shadow-rose-600/30"
                  >
                    Отменить выключение
                  </button>
                </div>
              ) : (
                <form onSubmit={handleStartShutdownSubmit} className="space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    {[
                      { id: 'shutdown', title: 'Выключение ПК', icon: <Power className="w-5 h-5 text-rose-400" /> },
                      { id: 'restart', title: 'Перезагрузка', icon: <RotateCcw className="w-5 h-5 text-sky-400" /> },
                      { id: 'sleep', title: 'Спящий режим', icon: <Moon className="w-5 h-5 text-amber-300" /> },
                      { id: 'lock', title: 'Блокировка', icon: <Lock className="w-5 h-5 text-emerald-400" /> }
                    ].map(item => (
                      <button
                        type="button"
                        key={item.id}
                        onClick={() => setShutdownAction(item.id as ShutdownAction)}
                        className={`flex items-center gap-3 p-3.5 rounded-2xl border text-left transition-all ${
                          shutdownAction === item.id
                            ? 'bg-rose-500/20 border-rose-500/50'
                            : 'bg-white/5 border-white/10 hover:bg-white/10'
                        }`}
                      >
                        <div className="p-2 rounded-xl bg-black/40">{item.icon}</div>
                        <span className="text-xs font-semibold">{item.title}</span>
                      </button>
                    ))}
                  </div>

                  <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-3">
                    <label className="block text-xs text-white/60">Время до выключения (минут):</label>
                    <div className="grid grid-cols-4 gap-2">
                      {[15, 30, 45, 60, 90, 120, 180].map(mins => (
                        <button
                          type="button"
                          key={mins}
                          onClick={() => setShutdownMinutes(mins)}
                          className={`py-2 rounded-xl text-xs font-medium transition-colors ${
                            shutdownMinutes === mins
                              ? 'bg-sky-500 text-white'
                              : 'bg-white/5 text-white/70 hover:bg-white/10'
                          }`}
                        >
                          {mins >= 60 ? `${mins / 60} ч.` : `${mins} мин.`}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-3 pt-1">
                      <span className="text-xs text-white/70">Точное количество:</span>
                      <input
                        type="number"
                        min="1"
                        max="1440"
                        value={shutdownMinutes}
                        onChange={(e) => setShutdownMinutes(Math.max(1, parseInt(e.target.value) || 1))}
                        className="w-20 px-2 py-1 bg-neutral-950 border border-white/20 rounded-lg text-center text-sm font-bold text-white"
                      />
                      <span className="text-xs text-white/50">минут</span>
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full py-3 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white font-semibold text-sm transition-colors shadow-lg shadow-rose-600/25 flex items-center justify-center gap-2"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    Запустить автовыключение
                  </button>
                </form>
              )}

              {/* Windows CLI Command box */}
              <div className="p-4 rounded-2xl bg-black/40 border border-white/10 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono text-white/60">Системная команда Windows CLI:</span>
                  <button
                    type="button"
                    onClick={handleCopyCmd}
                    className="flex items-center gap-1 text-sky-400 hover:text-sky-300"
                  >
                    {copiedCmd ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedCmd ? 'Скопировано!' : 'Копировать'}</span>
                  </button>
                </div>
                <code className="block p-2.5 rounded-xl bg-neutral-950 text-xs font-mono text-emerald-400 select-all overflow-x-auto">
                  {windowsCmd}
                </code>
              </div>
            </div>
          )}

          {/* TAB 4: World Capitals (Столицы мира) */}
          {activeTab === 'world' && (
            <div className="space-y-4">
              <div className="relative">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
                <input
                  type="text"
                  value={searchCity}
                  onChange={(e) => setSearchCity(e.target.value)}
                  placeholder="Поиск по столицам (Москва, Лондон, Токио, Париж...), странам..."
                  className="w-full pl-10 pr-4 py-2.5 bg-black/40 border border-white/15 rounded-2xl text-xs text-white placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              {/* Active Clocks */}
              <div>
                <h4 className="text-xs font-semibold uppercase text-white/50 mb-2.5">
                  Закрепленные столицы ({worldClocks.length})
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {worldClocks.map(clock => {
                    const info = getTimeForZone(currentDate, clock.timezone);
                    return (
                      <div
                        key={clock.id}
                        className="flex items-center justify-between p-3 rounded-2xl bg-white/5 border border-white/10"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="text-xl">{clock.flag}</span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1">
                              <span className="font-semibold text-xs truncate">{clock.cityName}</span>
                              {info.isNight ? (
                                <Moon className="w-3 h-3 text-indigo-300" />
                              ) : (
                                <Sun className="w-3 h-3 text-amber-300" />
                              )}
                            </div>
                            <div className="text-[10px] text-white/50 truncate">
                              {clock.country} · {info.diffStr}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5">
                          <span className="font-mono text-xs font-bold text-sky-300 tabular-nums">
                            {info.timeStr.slice(0, 5)}
                          </span>
                          <button
                            onClick={() => onRemoveWorldClock(clock.id)}
                            className="p-1 rounded-lg text-white/40 hover:text-rose-400"
                            title="Удалить"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Catalog to add */}
              <div>
                <h4 className="text-xs font-semibold uppercase text-white/50 mb-2.5">
                  Каталог столиц
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-60 overflow-y-auto pr-1">
                  {filteredCities.slice(0, 24).map(city => {
                    const isAdded = worldClocks.some(c => c.cityId === city.id);
                    const info = getTimeForZone(currentDate, city.timezone);
                    return (
                      <div
                        key={city.id}
                        className="p-2.5 rounded-xl bg-white/[0.03] border border-white/5 flex items-center justify-between"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-sm">{city.flag}</span>
                            <span className="text-xs font-medium truncate">{city.name}</span>
                          </div>
                          <span className="text-[10px] text-white/40 font-mono tabular-nums">
                            {info.timeStr.slice(0, 5)}
                          </span>
                        </div>

                        {isAdded ? (
                          <Check className="w-4 h-4 text-sky-400" />
                        ) : (
                          <button
                            onClick={() => onAddWorldClock(city)}
                            className="p-1 rounded-lg bg-white/10 hover:bg-sky-500 text-white"
                            title="Добавить"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: NTP and General Settings */}
          {activeTab === 'settings' && (
            <div className="space-y-6">
              {/* NTP box */}
              <div className="p-5 rounded-2xl bg-sky-500/10 border border-sky-400/20 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-semibold text-sky-300">
                    <RefreshCw className={`w-4 h-4 ${ntpState.isSyncing ? 'animate-spin' : ''}`} />
                    Синхронизация через интернет (NTP)
                  </div>
                  <button
                    onClick={onSyncNtp}
                    disabled={ntpState.isSyncing}
                    className="px-4 py-1.5 bg-sky-500 hover:bg-sky-400 text-neutral-950 font-bold rounded-xl text-xs transition-colors"
                  >
                    {ntpState.isSyncing ? 'Синхронизация...' : 'Синхронизировать сейчас'}
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center bg-black/40 p-3 rounded-xl text-xs font-mono">
                  <div>
                    <div className="text-[10px] text-white/40 uppercase">Смещение</div>
                    <div className="font-semibold text-emerald-400 tabular-nums">
                      {ntpState.driftMs >= 0 ? `+${ntpState.driftMs}мс` : `${ntpState.driftMs}мс`}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-white/40 uppercase">Пинг</div>
                    <div className="font-semibold text-sky-400 tabular-nums">{ntpState.latencyMs}мс</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-white/40 uppercase">Сервер</div>
                    <div className="font-semibold text-white/80 text-[11px] truncate">{ntpState.serverName}</div>
                  </div>
                </div>
              </div>

              {/* Wallpaper choice */}
              <div>
                <label className="block text-xs font-semibold uppercase text-white/60 mb-2">
                  Обои рабочего стола Windows 11:
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'bloom-dark', name: 'Bloom Dark' },
                    { id: 'bloom-light', name: 'Bloom Light' },
                    { id: 'sunrise', name: 'Sunrise Glow' },
                    { id: 'flow', name: 'Fluid Flow' },
                    { id: 'minimal-slate', name: 'Slate Minimal' }
                  ].map(w => (
                    <button
                      key={w.id}
                      onClick={() => onChangeConfig({ desktopWallpaper: w.id as ClockConfig['desktopWallpaper'] })}
                      className={`p-2.5 rounded-xl border text-xs font-medium text-left transition-colors ${
                        config.desktopWallpaper === w.id
                          ? 'border-sky-400 bg-sky-500/20'
                          : 'border-white/10 bg-white/5 hover:bg-white/10'
                      }`}
                    >
                      {w.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* 24-hour format */}
              <div className="p-4 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-between text-xs">
                <span>Формат отображения 24 часа</span>
                <input
                  type="checkbox"
                  checked={config.is24Hour}
                  onChange={(e) => onChangeConfig({ is24Hour: e.target.checked })}
                  className="w-4 h-4 rounded text-sky-500 accent-sky-500 cursor-pointer"
                />
              </div>
            </div>
          )}

          {/* TAB 6: Portable & Standalone for Windows 11 */}
          {activeTab === 'portable' && (
            <div className="space-y-6">
              {/* Alert / Notice about iframe downloads */}
              <div className="p-4 rounded-2xl bg-sky-500/10 border border-sky-400/30 flex items-start gap-3 text-xs">
                <Sparkles className="w-5 h-5 text-sky-400 shrink-0 mt-0.5" />
                <div className="space-y-1 text-white/80">
                  <div className="font-semibold text-white">Решение для Windows 11 (без ошибок Проводника):</div>
                  <p>
                    Если встроенный Проводник Windows пишет <em>«Сжатая ZIP-папка пуста»</em> или <em>«Чтение невозможно»</em> — браузер скачал 0 байт из-за ограничений предпросмотра. Используйте <strong>Вариант 1 (Windows11Clock.html)</strong>: он скачивается целиком и запускается двойным кликом без архиватора!
                  </p>
                </div>
              </div>

              {/* Main Download Options Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* OPTION 1: True Native Windows Executable (NO BROWSER, like Telegram Portable) */}
                <div className="p-6 rounded-3xl bg-gradient-to-br from-purple-950/80 via-neutral-900 to-black border-2 border-purple-500/60 shadow-2xl space-y-4 relative flex flex-col justify-between">
                  <div className="space-y-2">
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-500/25 text-purple-200 text-[11px] font-bold border border-purple-400/40">
                      ★ Настоящее нативное приложение (C++ / Win32 / GDI+)
                    </div>
                    <h4 className="text-base font-bold text-white flex items-center gap-2">
                      <Monitor className="w-5 h-5 text-purple-400" />
                      Windows11Clock.exe (132 КБ) — БЕЗ БРАУЗЕРА!
                    </h4>
                    <p className="text-xs text-white/80 leading-relaxed">
                      <strong>Полноценный независимый EXE-файл</strong> (как Telegram Portable). Никаких браузеров, Edge и веб-вкладок!
                      <br /><br />
                      • <strong>Плавающие часы поверх всех окон</strong> (<code className="text-purple-300">WS_EX_TOPMOST</code>): свободно летают по всему монитору поверх Word, игр, Telegram и браузеров.
                      <br />
                      • <strong>100% прозрачность фона</strong> (0% непрозрачности оставляет только чистые цифры и дату прямо в воздухе).
                      <br />
                      • <strong>Аккуратное окно настроек</strong> в темном стиле Windows 11.
                      <br />
                      • <strong>Сворачивание в системный трей</strong> (возле часов Windows).
                      <br />
                      • <strong>10 шрифтов с чистым нулём</strong> (без точки в 0).
                    </p>
                  </div>

                  <div className="pt-2 flex flex-col sm:flex-row gap-2">
                    <button
                      onClick={() => handleSafeDownload('Windows11Clock.exe', './Windows11Clock.exe')}
                      disabled={downloadingFile === 'Windows11Clock.exe'}
                      className="flex-1 py-3 px-4 rounded-xl bg-purple-500 hover:bg-purple-400 text-white font-bold text-xs flex items-center justify-center gap-2 transition-all shadow-lg shadow-purple-500/30 active:scale-95"
                    >
                      <Download className="w-4 h-4" />
                      <span>{downloadingFile === 'Windows11Clock.exe' ? 'Загрузка...' : 'Скачать Windows11Clock.exe (132 КБ)'}</span>
                    </button>
                    <a
                      href="./Windows11Clock.exe"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-3 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs flex items-center justify-center gap-1.5 border border-white/10"
                      title="Прямая ссылка на EXE"
                    >
                      <ExternalLink className="w-4 h-4 text-purple-300" />
                    </a>
                  </div>
                </div>

                {/* OPTION 2: Windows Explorer-Compatible ZIP */}
                <div className="p-6 rounded-3xl bg-neutral-900/90 border border-white/15 shadow-xl space-y-4 flex flex-col justify-between">
                  <div className="space-y-2">
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-500/20 text-sky-300 text-[11px] font-semibold border border-sky-500/30">
                      Портативный архив ZIP (Windows FAT)
                    </div>
                    <h4 className="text-base font-bold text-white flex items-center gap-2">
                      <FolderArchive className="w-5 h-5 text-sky-400" />
                      Windows11Clock_Portable.zip (135 КБ)
                    </h4>
                    <p className="text-xs text-white/70 leading-relaxed">
                      Полный архив с нативным <strong>Windows11Clock.exe</strong>, инструкцией на русском языке и скриптом быстрого запуска. Распаковывается стандартным Проводником Windows 11 в 1 клик.
                    </p>
                  </div>

                  <div className="pt-2 flex flex-col sm:flex-row gap-2">
                    <button
                      onClick={() => handleSafeDownload('Windows11Clock_Portable.zip', './Windows11Clock_Portable.zip')}
                      disabled={downloadingFile === 'Windows11Clock_Portable.zip'}
                      className="flex-1 py-3 px-4 rounded-xl bg-sky-500 hover:bg-sky-400 text-neutral-950 font-bold text-xs flex items-center justify-center gap-2 transition-all shadow-md active:scale-95"
                    >
                      <Download className="w-4 h-4" />
                      <span>{downloadingFile === 'Windows11Clock_Portable.zip' ? 'Загрузка...' : 'Скачать ZIP (135 КБ)'}</span>
                    </button>
                    <a
                      href="./Windows11Clock_Portable.zip"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-3 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs flex items-center justify-center gap-1.5 border border-white/10"
                      title="Прямая ссылка на ZIP в новой вкладке"
                    >
                      <ExternalLink className="w-4 h-4 text-sky-400" />
                    </a>
                  </div>
                </div>

                {/* OPTION 3: Standalone Single File HTML */}
                <div className="p-6 rounded-3xl bg-neutral-900/90 border border-white/15 shadow-xl space-y-4 flex flex-col justify-between">
                  <div className="space-y-2">
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-[11px] font-semibold border border-emerald-500/30">
                      Резервный автономный веб-вариант
                    </div>
                    <h4 className="text-base font-bold text-white flex items-center gap-2">
                      <FileCode className="w-5 h-5 text-emerald-400" />
                      Windows11Clock.html (364 КБ)
                    </h4>
                    <p className="text-xs text-white/70 leading-relaxed">
                      Одиночный файл со встроенными стилями и скриптами для открытия в любом браузере (Edge, Chrome, Opera, Firefox).
                    </p>
                  </div>

                  <div className="pt-2 flex flex-col sm:flex-row gap-2">
                    <button
                      onClick={() => handleSafeDownload('Windows11Clock.html', './Windows11Clock.html')}
                      disabled={downloadingFile === 'Windows11Clock.html'}
                      className="flex-1 py-3 px-4 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs flex items-center justify-center gap-2 transition-all border border-white/15"
                    >
                      <Download className="w-4 h-4" />
                      <span>{downloadingFile === 'Windows11Clock.html' ? 'Загрузка...' : 'Скачать .HTML (364 КБ)'}</span>
                    </button>
                    <a
                      href="./Windows11Clock.html"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-3 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs flex items-center justify-center gap-1.5 border border-white/10"
                      title="Открыть файл напрямую в новой вкладке"
                    >
                      <ExternalLink className="w-4 h-4 text-sky-400" />
                    </a>
                  </div>
                </div>

                {/* OPTION 4: Direct Launch Batch Script */}
                <div className="p-6 rounded-3xl bg-neutral-900/90 border border-white/15 shadow-xl space-y-4 flex flex-col justify-between">
                  <div className="space-y-2">
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 text-[11px] font-semibold border border-amber-500/30">
                      Командный файл Windows
                    </div>
                    <h4 className="text-base font-bold text-white flex items-center gap-2">
                      <FileCode className="w-5 h-5 text-amber-400" />
                      LaunchClock.bat (1 КБ)
                    </h4>
                    <p className="text-xs text-white/70 leading-relaxed">
                      Системный скрипт, запускающий нативный бинарник Windows11Clock.exe в один клик.
                    </p>
                  </div>

                  <div className="pt-2 flex gap-2">
                    <button
                      onClick={() => handleSafeDownload('LaunchClock.bat', './LaunchClock.bat')}
                      className="flex-1 py-3 px-4 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs flex items-center justify-center gap-2 transition-all border border-white/15"
                    >
                      <Download className="w-4 h-4" />
                      <span>Скачать LaunchClock.bat</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Step by step advice card */}
              <div className="p-5 rounded-2xl bg-white/5 border border-white/10 space-y-2 text-xs text-white/80">
                <div className="font-semibold text-white">Совет по быстрому запуску:</div>
                <p>
                  Скачайте <strong>Windows11Clock.html</strong> и перетащите его на Рабочий стол Windows. При двойном щелчке часы сразу запустятся в родном браузере со всеми функциями (10 шрифтов, прозрачность экрана 0-100%, будильники и таймер выключения ПК).
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-3 bg-white/5 border-t border-white/10 text-xs text-white/50">
          <span>Окно настроек можно в любой момент свернуть в трей</span>
          <button
            onClick={onMinimizeToTray}
            className="px-5 py-2 bg-sky-600 hover:bg-sky-500 text-white rounded-xl font-medium text-xs transition-colors shadow-sm"
          >
            Свернуть в трей
          </button>
        </div>
      </div>

      {/* How to Launch / Help Dialog */}
      {showHelpModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-in fade-in duration-200 pointer-events-auto"
          onClick={() => setShowHelpModal(false)}
        >
          <div
            className="w-full max-w-lg bg-neutral-900 border border-white/20 rounded-3xl shadow-2xl p-6 text-white space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div className="flex items-center gap-2">
                <HelpCircle className="w-5 h-5 text-sky-400" />
                <h3 className="text-base font-bold">Как запускать и использовать часы</h3>
              </div>
              <button
                onClick={() => setShowHelpModal(false)}
                className="p-1 rounded-lg text-white/60 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3.5 text-xs text-white/80 leading-relaxed max-h-[65vh] overflow-y-auto pr-1">
              <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 space-y-1">
                <div className="font-semibold text-sky-300 text-sm">1. Как закрепить поверх всех окон Windows (PiP)</div>
                <p>
                  Во вкладке <strong>«Экран поверх окон»</strong> нажмите кнопку <strong>«Закрепить поверх окон Windows (PiP)»</strong>. Браузер откроет системное плавающее мини-окно, которое висит поверх любых открытых приложений (игры, Word, браузер, проводник).
                </p>
              </div>

              <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 space-y-1">
                <div className="font-semibold text-emerald-300 text-sm">2. Как свернуть в трей</div>
                <p>
                  Нажмите <strong>«Свернуть в трей»</strong> в правом верхнем углу окна. Окно настроек скроется, а на экране останутся только часы и дата. Чтобы вернуть окно настроек обратно, кликните на значок часов в системном трее внизу справа.
                </p>
              </div>

              <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 space-y-1">
                <div className="font-semibold text-amber-300 text-sm">3. Как сделать фон прозрачным</div>
                <p>
                  Во вкладке <strong>«Экран поверх окон»</strong> сдвиньте ползунок «Прозрачность фона экрана» на <strong>0%</strong>. Фон станет полностью невидимым, а цифры часов и дата останутся на 100% четкими и яркими.
                </p>
              </div>

              <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 space-y-1">
                <div className="font-semibold text-purple-300 text-sm">4. Установка на рабочий стол ПК (PWA)</div>
                <p>
                  В адресной строке Chrome или Edge нажмите на значок <strong>«Установить приложение»</strong> (или Меню браузера ➔ «Установить Windows 11 Clock»). Приложение появится в меню «Пуск» и на рабочем столе как отдельная программа Windows без рамок браузера!
                </p>
              </div>

              <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 space-y-1">
                <div className="font-semibold text-emerald-300 text-sm">5. Портативный EXE для Windows 11</div>
                <p>
                  Вы можете скачать готовый файл <strong>Windows11Clock.exe</strong> (315 КБ) прямо по зеленой кнопке в шапке окна или во вкладке «Скачать EXE». Он работает без установки, запускается двойным кликом на любом ПК с Windows 11 или 10, и содержит все виджеты, будильники, таймеры выключения и шрифты.
                </p>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                onClick={() => setShowHelpModal(false)}
                className="px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-semibold text-xs transition-colors"
              >
                Понятно, закрыть
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
