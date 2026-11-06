import React, { useRef, useEffect, useState } from 'react';
import { ExternalLink, Check } from 'lucide-react';
import { FloatingScreenConfig } from '../types/clock';
import { formatTime, formatDateRu, getClockFontFamily } from '../utils/clockUtils';

interface CleanPipStreamProps {
  currentDate: Date;
  is24Hour: boolean;
  screenConfig: FloatingScreenConfig;
}

export const CleanPipStream: React.FC<CleanPipStreamProps> = ({
  currentDate,
  is24Hour,
  screenConfig
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isPipActive, setIsPipActive] = useState(false);
  const [isSupported, setIsSupported] = useState(false);

  useEffect(() => {
    setIsSupported(Boolean(document.pictureInPictureEnabled || 'documentPictureInPicture' in window));
  }, []);

  // Draw ONLY time and date to canvas with customized colors and clean 0 digits
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = 480;
    const height = 240;
    canvas.width = width;
    canvas.height = height;

    // Clear canvas
    ctx.clearRect(0, 0, width, height);

    // Background color with user opacity
    const hexToRgb = (hex: string) => {
      const clean = hex.replace('#', '');
      const bigint = parseInt(clean.length === 3 ? clean.split('').map(c => c + c).join('') : clean, 16);
      return {
        r: (bigint >> 16) & 255,
        g: (bigint >> 8) & 255,
        b: bigint & 255
      };
    };

    const { r, g, b } = hexToRgb(screenConfig.bgColor || '#000000');
    ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${screenConfig.bgOpacity})`;
    ctx.fillRect(0, 0, width, height);

    const { hours, minutes, seconds } = formatTime(
      currentDate,
      is24Hour,
      screenConfig.showSeconds,
      false
    );

    // Text Shadow for perfect legibility over transparent backgrounds
    ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 2;

    // Clean modern font without dotted zeros
    const fontName = screenConfig.fontId === 'playfair' ? '"Playfair Display"' :
      screenConfig.fontId === 'orbitron' ? '"Orbitron"' :
      screenConfig.fontId === 'rajdhani' ? '"Rajdhani"' :
      screenConfig.fontId === 'russo' ? '"Russo One"' :
      screenConfig.fontId === 'montserrat' ? '"Montserrat"' :
      screenConfig.fontId === 'comfortaa' ? '"Comfortaa"' :
      screenConfig.fontId === 'bebas' ? '"Bebas Neue"' :
      screenConfig.fontId === 'exo' ? '"Exo 2"' :
      screenConfig.fontId === 'jakarta' ? '"Plus Jakarta Sans"' : '"Outfit"';

    ctx.fillStyle = screenConfig.textColor || '#ffffff';
    ctx.font = `700 84px ${fontName}, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const timeString = screenConfig.showSeconds ? `${hours}:${minutes}:${seconds}` : `${hours}:${minutes}`;
    ctx.fillText(timeString, width / 2, height / 2 - 20);

    // Date
    if (screenConfig.showDate) {
      ctx.fillStyle = screenConfig.textColor || '#ffffff';
      ctx.globalAlpha = 0.85;
      ctx.font = `500 20px ${fontName}, sans-serif`;
      ctx.fillText(formatDateRu(currentDate), width / 2, height / 2 + 50);
      ctx.globalAlpha = 1.0;
    }
  }, [currentDate, is24Hour, screenConfig]);

  const togglePip = async () => {
    try {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (!video || !canvas) return;

      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
        setIsPipActive(false);
      } else {
        if (!video.srcObject) {
          const stream = canvas.captureStream(30);
          video.srcObject = stream;
          await video.play();
        }
        await video.requestPictureInPicture();
        setIsPipActive(true);

        video.addEventListener(
          'leavepictureinpicture',
          () => {
            setIsPipActive(false);
          },
          { once: true }
        );
      }
    } catch (err) {
      console.warn('Picture-in-Picture error:', err);
    }
  };

  if (!isSupported) return null;

  return (
    <>
      <canvas ref={canvasRef} className="hidden" />
      <video ref={videoRef} playsInline muted className="hidden" />

      <button
        type="button"
        onClick={togglePip}
        className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all ${
          isPipActive
            ? 'bg-emerald-500 text-neutral-950 shadow-md'
            : 'bg-white/10 hover:bg-white/20 text-white'
        }`}
        title="Закрепить часы поверх любых окон операционной системы (Picture-in-Picture)"
      >
        {isPipActive ? <Check className="w-4 h-4" /> : <ExternalLink className="w-4 h-4" />}
        <span>{isPipActive ? 'Режим поверх всех окон активен (PiP)' : 'Закрепить поверх окон Windows (PiP)'}</span>
      </button>
    </>
  );
};
