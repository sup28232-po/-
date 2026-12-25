export function isSpeechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

function cleanSpeechWord(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed.includes(' ')) {
    const primary = trimmed.split('/')[0];
    return primary.replace(/\([^)]*\)/g, '').trim() || trimmed;
  }
  return trimmed;
}

function pickVoice(lang: string): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices();
  const target = lang.toLowerCase();
  const exact = voices.find((v) => v.lang.toLowerCase() === target);
  if (exact) return exact;
  if (target.startsWith('zh')) {
    const zhTw = voices.find(
      (v) => v.lang.toLowerCase().includes('tw') || v.lang.toLowerCase().includes('hant')
    );
    if (zhTw) return zhTw;
  }
  return voices.find((v) => v.lang.toLowerCase().startsWith(target.slice(0, 2)));
}

export function speakText(
  text: string,
  accent: 'en-US' | 'en-GB' | 'zh-TW' = 'en-US',
  rate = 0.94
): void {
  if (!isSpeechSupported() || !text.trim()) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(
      accent === 'zh-TW' ? text.trim() : cleanSpeechWord(text)
    );
    utterance.lang = accent;
    utterance.rate = rate;

    const voice = pickVoice(accent);
    if (voice) utterance.voice = voice;

    window.speechSynthesis.speak(utterance);
  } catch (err) {
    console.warn('[Speech] 語音朗讀失敗:', err);
  }
}

/**
 * Promise-based speech playback for Commute Audio Auto-Play Mode.
 * Resolves cleanly when finished or cancelled.
 */
export function speakTextAsync(
  text: string,
  lang: 'en-US' | 'en-GB' | 'zh-TW',
  rate = 0.94,
  signal?: AbortSignal
): Promise<void> {
  return new Promise((resolve) => {
    if (!isSpeechSupported() || !text.trim() || signal?.aborted) {
      resolve();
      return;
    }

    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      if (timeoutId) window.clearTimeout(timeoutId);
      signal?.removeEventListener('abort', onAbort);
      resolve();
    };

    const onAbort = () => {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
      finish();
    };

    // Safety fallback timeout so stuck browser speech engines never hang auto-play
    const estimatedMs = Math.max(4500, Math.min(20000, text.length * 240));
    const timeoutId = window.setTimeout(finish, estimatedMs);

    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(
        lang === 'zh-TW' ? text.trim() : cleanSpeechWord(text)
      );
      utterance.lang = lang;
      utterance.rate = rate;
      const voice = pickVoice(lang);
      if (voice) utterance.voice = voice;

      utterance.onend = finish;
      utterance.onerror = finish;
      signal?.addEventListener('abort', onAbort, { once: true });

      window.speechSynthesis.speak(utterance);
    } catch {
      finish();
    }
  });
}

export function stopSpeaking(): void {
  if (!isSpeechSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore
  }
}
