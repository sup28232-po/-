import React from 'react';
import { Volume2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { isSpeechSupported, speakText } from '../../utils/speech';

interface SpeakButtonProps {
  text: string;
  label?: string;
  size?: 'sm' | 'md';
  className?: string;
}

export const SpeakButton: React.FC<SpeakButtonProps> = ({
  text,
  label,
  size = 'sm',
  className = '',
}) => {
  const { data } = useApp();
  if (!isSpeechSupported() || !text.trim()) return null;

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    speakText(text, data.settings.accent);
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      title={`朗讀 (${data.settings.accent === 'en-US' ? '美式' : '英式'})`}
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:border-sky-500/50 dark:hover:bg-sky-950/60 dark:hover:text-sky-300 ${
        size === 'sm' ? 'px-2 py-1 text-xs' : 'px-3 py-1.5 text-sm'
      } ${className}`}
    >
      <Volume2 className={size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4'} />
      {label && <span>{label}</span>}
    </button>
  );
};
