export function isSpeechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

function cleanSpeechWord(raw: string): string {
  const trimmed = raw.trim();
  // For dictionary entries like "acknowledge(ment)" or "bridegroom/groom", speak the primary form naturally
  if (!trimmed.includes(' ')) {
    const primary = trimmed.split('/')[0];
    return primary.replace(/\([^)]*\)/g, '').trim() || trimmed;
  }
  return trimmed;
}

export function speakText(text: string, accent: 'en-US' | 'en-GB' = 'en-US', rate = 0.94): void {
  if (!isSpeechSupported() || !text.trim()) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(cleanSpeechWord(text));
    utterance.lang = accent;
    utterance.rate = rate;

    const voices = window.speechSynthesis.getVoices();
    const exactMatch = voices.find((v) => v.lang.toLowerCase() === accent.toLowerCase());
    const prefixMatch = voices.find((v) =>
      v.lang.toLowerCase().startsWith(accent.toLowerCase().slice(0, 2))
    );
    if (exactMatch) {
      utterance.voice = exactMatch;
    } else if (prefixMatch) {
      utterance.voice = prefixMatch;
    }

    window.speechSynthesis.speak(utterance);
  } catch (err) {
    console.warn('[Speech] 語音朗讀失敗:', err);
  }
}

export function stopSpeaking(): void {
  if (!isSpeechSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore
  }
}
