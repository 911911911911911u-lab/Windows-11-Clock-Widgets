import React, { useState, useRef } from 'react';
import { GripHorizontal, Lock, Unlock } from 'lucide-react';
import { FloatingScreenConfig, ClockPosition } from '../types/clock';
import { formatTime, formatDateRu, getClockFontFamily } from '../utils/clockUtils';

interface FloatingScreenWidgetProps {
  currentDate: Date;
  is24Hour: boolean;
  screenConfig: FloatingScreenConfig;
  onChangeScreenConfig: (newCfg: Partial<FloatingScreenConfig>) => void;
}

export const FloatingScreenWidget: React.FC<FloatingScreenWidgetProps> = ({
  currentDate,
  is24Hour,
  screenConfig,
  onChangeScreenConfig
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState<ClockPosition>({ x: 0, y: 0 });
  const [isHovered, setIsHovered] = useState(false);
  const widgetRef = useRef<HTMLDivElement | null>(null);

  if (!screenConfig.visible) return null;

  const { hours, minutes, seconds, periodStr } = formatTime(
    currentDate,
    is24Hour,
    screenConfig.showSeconds,
    false
  );

  const handlePointerDown = (e: React.PointerEvent) => {
    if (screenConfig.isLocked) return;
    const target = e.target as HTMLElement;
    if (target.closest('button')) return;

    if (!widgetRef.current) return;
    const rect = widgetRef.current.getBoundingClientRect();
    setDragOffset({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top
    });
    setIsDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging) return;

    const newX = Math.max(10, Math.min(window.innerWidth - 180, e.clientX - dragOffset.x));
    const newY = Math.max(10, Math.min(window.innerHeight - 100, e.clientY - dragOffset.y));

    onChangeScreenConfig({
      position: { x: newX, y: newY }
    });
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (isDragging) {
      setIsDragging(false);
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }
  };

  // Convert hex color + opacity into RGBA for background
  const hexToRgba = (hex: string, alpha: number) => {
    const clean = hex.replace('#', '');
    const bigint = parseInt(clean.length === 3 ? clean.split('').map(c => c + c).join('') : clean, 16);
    const r = (bigint >> 16) & 255;
    const g = (bigint >> 8) & 255;
    const b = bigint & 255;
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  };

  const bgStyle = hexToRgba(screenConfig.bgColor || '#000000', screenConfig.bgOpacity);

  return (
    <div
      ref={widgetRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      style={{
        left: `${screenConfig.position.x}px`,
        top: `${screenConfig.position.y}px`,
        zIndex: 50,
        transform: `scale(${screenConfig.scale})`,
        transformOrigin: 'top left'
      }}
      className={`fixed select-none touch-none transition-shadow ${
        isDragging ? 'cursor-grabbing' : screenConfig.isLocked ? 'cursor-default' : 'cursor-grab'
      }`}
    >
      <div
        style={{
          backgroundColor: bgStyle,
          backdropFilter: screenConfig.bgOpacity > 0 ? 'blur(12px)' : 'none',
          WebkitBackdropFilter: screenConfig.bgOpacity > 0 ? 'blur(12px)' : 'none'
        }}
        className={`relative px-6 py-4 rounded-3xl transition-all duration-150 flex flex-col items-center justify-center ${
          screenConfig.bgOpacity > 0.05
            ? 'border border-white/10 shadow-2xl'
            : isHovered
            ? 'border border-white/20'
            : 'border-transparent'
        }`}
      >
        {/* Discreet Drag & Lock icons on hover */}
        {isHovered && (
          <div className="absolute top-2 right-2 flex items-center gap-1 bg-black/60 backdrop-blur-md px-1.5 py-0.5 rounded-lg border border-white/15 animate-in fade-in duration-150">
            <button
              onClick={() => onChangeScreenConfig({ isLocked: !screenConfig.isLocked })}
              className="p-1 text-white/70 hover:text-white transition-colors"
              title={screenConfig.isLocked ? 'Разблокировать перемещение' : 'Заблокировать позицию'}
            >
              {screenConfig.isLocked ? (
                <Lock className="w-3 h-3 text-amber-400" />
              ) : (
                <Unlock className="w-3 h-3 text-sky-400" />
              )}
            </button>
            {!screenConfig.isLocked && (
              <div className="p-1 text-white/50 cursor-grab" title="Перетащить">
                <GripHorizontal className="w-3 h-3" />
              </div>
            )}
          </div>
        )}

        {/* Clean Clock Display (Hours, Minutes, Seconds) - NO EXTRA LABELS */}
        <div
          style={{
            color: screenConfig.textColor || '#ffffff',
            textShadow: '0 2px 10px rgba(0, 0, 0, 0.75), 0 0 20px rgba(0, 0, 0, 0.4)',
            fontFamily: getClockFontFamily(screenConfig.fontId)
          }}
          className="flex items-baseline justify-center font-bold tracking-tight select-none tabular-nums"
        >
          {/* Main Hours & Minutes */}
          <span className="text-6xl sm:text-7xl font-extrabold tracking-tight">
            {hours}:{minutes}
          </span>

          {/* Seconds */}
          {screenConfig.showSeconds && (
            <span
              style={{ color: screenConfig.accentColor || screenConfig.textColor || '#38bdf8' }}
              className="text-3xl sm:text-4xl ml-1 font-semibold"
            >
              :{seconds}
            </span>
          )}

          {periodStr && (
            <span className="text-sm font-semibold ml-2 opacity-80 uppercase">
              {periodStr}
            </span>
          )}
        </div>

        {/* Clean Date Display */}
        {screenConfig.showDate && (
          <div
            style={{
              color: screenConfig.textColor || '#ffffff',
              textShadow: '0 1px 6px rgba(0, 0, 0, 0.8)',
              fontFamily: getClockFontFamily(screenConfig.fontId)
            }}
            className="mt-1 text-sm font-medium opacity-90 tracking-wide text-center"
          >
            {formatDateRu(currentDate)}
          </div>
        )}
      </div>
    </div>
  );
};
