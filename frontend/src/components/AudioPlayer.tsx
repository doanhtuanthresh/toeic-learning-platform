import React, { useEffect, useRef, useState } from 'react';
import { Play, Pause, RotateCcw, Volume2 } from 'lucide-react';

interface AudioPlayerProps {
  audioUrl?: string | null;
  speechText?: string | null;
  label?: string;
  lockReplay?: boolean;
}

function speakSequentially(
  text: string,
  rate: number,
  onDone: () => void
) {
  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    onDone();
    return;
  }

  let idx = 0;
  const speakNext = () => {
    if (idx >= lines.length) {
      onDone();
      return;
    }
    const rawLine = lines[idx++];
    const isWoman = rawLine.startsWith('Woman:');
    const isMan = rawLine.startsWith('Man:');
    const cleanLine = rawLine.replace(/^(Woman|Man|Q):\s*/i, '');

    const utterance = new SpeechSynthesisUtterance(cleanLine);
    utterance.lang = 'en-US';
    utterance.rate = rate;
    if (isWoman) utterance.pitch = 1.15;
    else if (isMan) utterance.pitch = 0.88;

    utterance.onend = () => speakNext();
    utterance.onerror = () => onDone();
    window.speechSynthesis.speak(utterance);
  };

  speakNext();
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
        setIsPlaying(true);
        setHasPlayed(true);
        speakSequentially(speechText, rate, () => setIsPlaying(false));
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
      setIsPlaying(true);
      setHasPlayed(true);
      speakSequentially(speechText, rate, () => setIsPlaying(false));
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
          className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-600 text-white shadow-sm transition-colors hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:cursor-not-allowed disabled:bg-slate-300"
          aria-label={isPlaying ? 'Pause audio' : 'Play audio'}
        >
          {isPlaying ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="h-4 w-4 ml-0.5" aria-hidden="true" />}
        </button>
        <div>
          <div className="flex items-center gap-1.5 text-sm font-medium text-slate-800">
            <Volume2 className="h-4 w-4 text-blue-600" aria-hidden="true" />
            <span>{label}</span>
          </div>
          <p className="text-xs text-slate-500">
            {isPlaying
              ? 'Playing audio…'
              : lockReplay && hasPlayed
                ? 'Audio played (exam mode: single playback)'
                : audioUrl
                  ? 'Click play to listen'
                  : 'Click play to listen to spoken recording'}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        {!lockReplay && (
          <button
            type="button"
            onClick={handleReplay}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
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
