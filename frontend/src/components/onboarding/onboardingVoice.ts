import type { AppLanguage } from '../../types/gsc';

export interface SpeakLineOptions {
  text: string;
  language: AppLanguage;
  muted?: boolean;
  onStart?: () => void;
  onEnd?: () => void;
}

let activeFallbackTimer: number | null = null;
let activeAudio: HTMLAudioElement | null = null;

export function stopCompanionSpeech(): void {
  if (activeFallbackTimer !== null) {
    window.clearTimeout(activeFallbackTimer);
    activeFallbackTimer = null;
  }
  if (activeAudio) {
    activeAudio.pause();
    activeAudio.currentTime = 0;
    activeAudio = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore speech cancellation failures in restricted environments
    }
  }
}

/**
 * Plays companion voice lines cleanly:
 * 1. If a server-side Fish Audio proxy endpoint is configured (`VITE_FISH_AUDIO_PROXY`), streams synthesized audio.
 * 2. Otherwise falls back seamlessly to native browser Web Speech API + deterministic speaking pulse timing.
 */
export async function speakCompanionLine({
  text,
  language,
  muted = false,
  onStart,
  onEnd,
}: SpeakLineOptions): Promise<void> {
  stopCompanionSpeech();
  const cleanText = text.trim();
  if (!cleanText || muted || typeof window === 'undefined') {
    onEnd?.();
    return;
  }

  const fishProxyUrl = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env
    ?.VITE_FISH_AUDIO_PROXY;

  if (fishProxyUrl) {
    try {
      onStart?.();
      const response = await fetch(fishProxyUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: cleanText, language }),
      });
      if (response.ok) {
        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        activeAudio = audio;
        audio.onended = () => {
          URL.revokeObjectURL(url);
          activeAudio = null;
          onEnd?.();
        };
        audio.onerror = () => {
          URL.revokeObjectURL(url);
          activeAudio = null;
          onEnd?.();
        };
        await audio.play();
        return;
      }
    } catch {
      // Fall through cleanly to browser Web Speech synthesis
    }
  }

  const estimatedDurationMs = Math.min(5400, Math.max(1600, cleanText.length * 105));

  if ('speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined') {
    try {
      const utterance = new SpeechSynthesisUtterance(cleanText);
      utterance.lang =
        language === 'en-US' ? 'en-US' : language === 'zh-TW' ? 'zh-TW' : 'zh-CN';
      utterance.rate = language === 'en-US' ? 1.03 : 1.06;
      utterance.pitch = 1.08;
      utterance.volume = 0.92;

      const voices = window.speechSynthesis.getVoices();
      const preferredPrefix =
        language === 'en-US' ? 'en' : language === 'zh-TW' ? 'zh-TW' : 'zh';
      const matchedVoice =
        voices.find((v) => v.lang.toLowerCase().startsWith(preferredPrefix.toLowerCase())) ??
        voices.find((v) => v.lang.toLowerCase().includes(preferredPrefix.toLowerCase()));
      if (matchedVoice) {
        utterance.voice = matchedVoice;
      }

      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        if (activeFallbackTimer !== null) {
          window.clearTimeout(activeFallbackTimer);
          activeFallbackTimer = null;
        }
        onEnd?.();
      };

      utterance.onend = finish;
      utterance.onerror = finish;

      onStart?.();
      window.speechSynthesis.speak(utterance);

      // Safety clamp so speaking waveform never hangs if browser blocks autoplay speech
      activeFallbackTimer = window.setTimeout(finish, estimatedDurationMs + 900);
      return;
    } catch {
      // Fall through to timed silent speaking indicator
    }
  }

  onStart?.();
  activeFallbackTimer = window.setTimeout(() => {
    activeFallbackTimer = null;
    onEnd?.();
  }, estimatedDurationMs);
}
