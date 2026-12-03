import React, { useEffect, useRef, useState } from 'react';
import { Play, Pause, RotateCcw, Volume2 } from 'lucide-react';

interface AudioPlayerProps {
  audioUrl?: string | null;
  speechText?: string | null;
  label?: string;
  lockReplay?: boolean;
}

export const AudioPlayer: React.FC<AudioPlayerProps> = ({
  audioUrl,
  speechText,
  label = 'Audio Track',
  lockReplay = false,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [hasPlayed, setHasPlayed] = useState(false);
  const [rate, setRate] = useState(1);

  useEffect(() => {
    setIsPlaying(false);
    setHasPlayed(false);
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    return () => {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [audioUrl, speechText]);

  const handleToggle = () => {
    if (lockReplay && hasPlayed && !isPlaying) return;

    if (audioUrl && audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
        setIsPlaying(false);
      } else {
        audioRef.current.playbackRate = rate;
        audioRef.current.play();
        setIsPlaying(true);
        setHasPlayed(true);
      }
      return;
    }

    if (speechText && 'speechSynthesis' in window) {
      if (isPlaying) {
        window.speechSynthesis.cancel();
        setIsPlaying(false);
      } else {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(speechText);
        utterance.lang = 'en-US';
        utterance.rate = rate;
        utterance.onend = () => setIsPlaying(false);
        utterance.onerror = () => setIsPlaying(false);
        window.speechSynthesis.speak(utterance);
        setIsPlaying(true);
        setHasPlayed(true);
      }
    }
  };

  const handleReplay = () => {
    if (lockReplay && hasPlayed) return;
    if (audioUrl && audioRef.current) {
      audioRef.current.currentTime = 0;
      audioRef.current.playbackRate = rate;
      audioRef.current.play();
      setIsPlaying(true);
      setHasPlayed(true);
    } else if (speechText && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(speechText);
      utterance.lang = 'en-US';
      utterance.rate = rate;
      utterance.onend = () => setIsPlaying(false);
      window.speechSynthesis.speak(utterance);
      setIsPlaying(true);
      setHasPlayed(true);
    }
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-100 bg-blue-50/70 px-4 py-3">
      {audioUrl && (
        <audio
          ref={audioRef}
          src={audioUrl}
          onEnded={() => setIsPlaying(false)}
          onError={() => setIsPlaying(false)}
        />
      )}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={handleToggle}
          disabled={lockReplay && hasPlayed && !isPlaying}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-600 text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300"
          aria-label={isPlaying ? 'Pause audio' : 'Play audio'}
        >
          {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 ml-0.5" />}
        </button>
        <div>
          <div className="flex items-center gap-1.5 text-sm font-medium text-slate-800">
            <Volume2 className="h-4 w-4 text-blue-600" />
            <span>{label}</span>
          </div>
          <p className="text-xs text-slate-500">
            {isPlaying
              ? 'Playing audio...'
              : lockReplay && hasPlayed
                ? 'Audio played (exam mode: single playback)'
                : audioUrl
                  ? 'Click play to listen'
                  : 'Browser speech synthesis ready'}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        {!lockReplay && (
          <button
            type="button"
            onClick={handleReplay}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Replay
          </button>
        )}
        <select
          value={rate}
          onChange={(e) => setRate(Number(e.target.value))}
          className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-700"
          aria-label="Playback speed"
        >
          <option value={0.85}>0.85x</option>
          <option value={1}>1.0x</option>
          <option value={1.15}>1.15x</option>
        </select>
      </div>
    </div>
  );
};
