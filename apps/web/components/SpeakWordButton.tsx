"use client";

import { useCallback, useState } from "react";

export function SpeakWordButton({
  text,
  speakText,
  onSpoken,
}: {
  /** Visible / dictionary form */
  text: string;
  /** Optional expanded form sent to the speech engine */
  speakText?: string;
  /** Called when speech starts, with the phrase actually spoken */
  onSpoken?: (spoken: string) => void;
}) {
  const [speaking, setSpeaking] = useState(false);
  const phrase = (speakText ?? text).trim() || text;

  const speak = useCallback(() => {
    if (typeof window === "undefined" || !window.speechSynthesis) {
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(phrase);
    utterance.lang = "en-US";
    utterance.rate = 0.9;
    utterance.onstart = () => {
      setSpeaking(true);
      onSpoken?.(phrase);
    };
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(utterance);
  }, [phrase, onSpoken]);

  return (
    <button
      type="button"
      className="secondary"
      onClick={speak}
      aria-label={`Play pronunciation of ${phrase}`}
      title={speakText && speakText !== text ? `Speaks: ${phrase}` : undefined}
      disabled={speaking}
    >
      {speaking ? "Playing…" : "Play"}
    </button>
  );
}
