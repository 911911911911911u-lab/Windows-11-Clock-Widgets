import React, { useEffect } from 'react';
import { Bell, Clock, Volume2 } from 'lucide-react';
import { AlarmItem } from '../types/clock';
import { playSynthesizedSound } from '../utils/clockUtils';

interface AlarmRingingModalProps {
  alarm: AlarmItem | null;
  onDismiss: () => void;
  onSnooze: (minutes: number) => void;
  volume: number;
}

export const AlarmRingingModal: React.FC<AlarmRingingModalProps> = ({
  alarm,
  onDismiss,
  onSnooze,
  volume
}) => {
  useEffect(() => {
    if (!alarm) return;

    // Immediately play sound
    playSynthesizedSound(alarm.sound, volume);

    // Loop sound every 2.5s while ringing
    const interval = setInterval(() => {
      playSynthesizedSound(alarm.sound, volume);
    }, 2500);

    return () => clearInterval(interval);
  }, [alarm, volume]);

  if (!alarm) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-xl animate-in fade-in duration-300">
      <div className="w-full max-w-md bg-neutral-900 border-2 border-amber-500/40 rounded-3xl shadow-2xl p-6 text-center text-white flex flex-col items-center relative overflow-hidden">
        {/* Glowing pulse aura */}
        <div className="absolute inset-0 bg-gradient-to-t from-amber-500/10 to-transparent pointer-events-none" />

        {/* Ringing bell animated icon */}
        <div className="w-20 h-20 rounded-full bg-amber-500/20 border border-amber-500/40 flex items-center justify-center mb-4 animate-bounce">
          <Bell className="w-10 h-10 text-amber-400 animate-[wiggle_1s_ease-in-out_infinite]" />
        </div>

        <span className="text-xs font-semibold uppercase tracking-widest text-amber-400 mb-1">
          Будильник Windows 11
        </span>
        <h2 className="text-4xl font-mono font-bold tracking-tight mb-2 tabular-nums">
          {alarm.time}
        </h2>
        <p className="text-lg font-medium text-white/90 mb-6">
          {alarm.label}
        </p>

        {/* Action buttons */}
        <div className="w-full grid grid-cols-2 gap-3 pt-2">
          <button
            onClick={() => onSnooze(5)}
            className="py-3 px-4 rounded-xl bg-white/10 hover:bg-white/20 text-white font-medium text-sm transition-colors flex items-center justify-center gap-2"
          >
            <Clock className="w-4 h-4 text-white/70" />
            Отложить на 5 мин
          </button>
          <button
            onClick={onDismiss}
            className="py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-600 text-neutral-950 font-bold text-sm transition-colors shadow-lg shadow-amber-500/25 flex items-center justify-center gap-2"
          >
            <Volume2 className="w-4 h-4" />
            Остановить
          </button>
        </div>
      </div>
    </div>
  );
};
