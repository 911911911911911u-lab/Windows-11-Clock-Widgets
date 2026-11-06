import React from 'react';
import { Power, AlertTriangle, X } from 'lucide-react';
import { ShutdownTask } from '../types/clock';
import { formatCountdown } from '../utils/clockUtils';

interface ActiveShutdownToastProps {
  task: ShutdownTask;
  remainingSeconds: number;
  onCancel: () => void;
}

export const ActiveShutdownToast: React.FC<ActiveShutdownToastProps> = ({
  task,
  remainingSeconds,
  onCancel
}) => {
  // Only show warning when less than 120 seconds remain
  if (!task.active || remainingSeconds > 120) return null;

  return (
    <div className="fixed top-6 right-6 z-[90] w-96 bg-neutral-900/95 border-2 border-rose-500/80 rounded-2xl shadow-2xl p-4 text-white backdrop-blur-xl animate-in slide-in-from-top-4 duration-300">
      <div className="flex items-start gap-3">
        <div className="p-2 rounded-xl bg-rose-500/20 text-rose-400 shrink-0">
          <AlertTriangle className="w-6 h-6 animate-pulse" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-white">Внимание: автовыключение ПК</h4>
            <span className="font-mono text-xs font-bold text-rose-400 tabular-nums">
              {formatCountdown(remainingSeconds)}
            </span>
          </div>
          <p className="text-xs text-white/70 mt-1 leading-relaxed">
            Компьютер будет выключен через {remainingSeconds} сек. Сохраните всю несохраненную работу.
          </p>
          <div className="mt-3 flex items-center justify-end gap-2">
            <button
              onClick={onCancel}
              className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-semibold text-xs shadow-md transition-colors"
            >
              Отменить выключение
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
