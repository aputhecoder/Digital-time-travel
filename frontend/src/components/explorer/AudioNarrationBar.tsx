"use client";

import { useEffect, useRef, useState } from "react";
import { Volume2, Pause, Play, Square, Loader2 } from "lucide-react";
import { getMediaBaseUrl, synthesizeNarration } from "@/lib/api";
import { t } from "@/lib/i18n";
import { useExplorerStore } from "@/store/useExplorerStore";
import type { NarrationResponse } from "@/types/research";

export function AudioNarrationBar() {
  const { researchData, language, currentQuery, selectedYear } = useExplorerStore();
  const text = t(language);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [narration, setNarration] = useState<NarrationResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0); // 0..1
  const [speed, setSpeed] = useState(1);
  const [showTranscript, setShowTranscript] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Stop & reset audio whenever location, year bucket, or language changes
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setNarration(null);
    setIsPlaying(false);
    setProgress(0);
    setError(null);
  }, [researchData?.era_key, researchData?.location.canonical_name, language]);

  if (!researchData) return null;

  const handlePlayToggle = async () => {
    setError(null);

    if (isPlaying && audioRef.current) {
      audioRef.current.pause();
      setIsPlaying(false);
      return;
    }

    if (audioRef.current && narration?.audio_url) {
      audioRef.current.playbackRate = speed;
      await audioRef.current.play();
      setIsPlaying(true);
      return;
    }

    setLoading(true);
    try {
      const res = await synthesizeNarration({
        location: currentQuery || researchData.location.canonical_name,
        year: selectedYear,
        language,
      });
      setNarration(res);
      setShowTranscript(true);

      if (res.audio_url) {
        const fullUrl = res.audio_url.startsWith("http")
          ? res.audio_url
          : `${getMediaBaseUrl()}${res.audio_url}`;
        const audio = new Audio(fullUrl);
        audio.playbackRate = speed;
        audio.ontimeupdate = () => {
          if (audio.duration > 0) {
            setProgress(audio.currentTime / audio.duration);
          }
        };
        audio.onended = () => {
          setIsPlaying(false);
          setProgress(1);
        };
        audioRef.current = audio;
        await audio.play();
        setIsPlaying(true);
      } else if (typeof window !== "undefined" && "speechSynthesis" in window) {
        const utter = new SpeechSynthesisUtterance(res.script);
        utter.lang = language === "bn" ? "bn-IN" : "en-IN";
        utter.rate = speed;
        utter.onend = () => setIsPlaying(false);
        window.speechSynthesis.speak(utter);
        setIsPlaying(true);
      }
    } catch {
      setError("Audio narration could not be started.");
    } finally {
      setLoading(false);
    }
  };

  const handleStop = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsPlaying(false);
    setProgress(0);
  };

  const handleSpeedChange = (newSpeed: number) => {
    setSpeed(newSpeed);
    if (audioRef.current) {
      audioRef.current.playbackRate = newSpeed;
    }
  };

  return (
    <div className="rounded-md border border-[#D8CEBA] bg-[#F2ECE0] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handlePlayToggle}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded bg-[#2F4F3E] px-3 py-1.5 text-xs font-medium text-[#FAF7F0] hover:bg-[#243E30] disabled:opacity-60"
          >
            {loading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : isPlaying ? (
              <Pause className="h-3.5 w-3.5" />
            ) : (
              <Play className="h-3.5 w-3.5" />
            )}
            <span>{isPlaying ? text.timelinePause : text.audioListen}</span>
          </button>

          {(isPlaying || progress > 0) && (
            <button
              type="button"
              onClick={handleStop}
              className="rounded border border-[#D8CEBA] bg-[#FAF7F0] p-1.5 text-[#1E1D1A] hover:bg-[#E6DDCB]"
              title={text.audioStop}
            >
              <Square className="h-3 w-3" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 text-xs">
          <Volume2 className="h-3.5 w-3.5 text-[#9C7A3C]" />
          {[0.75, 1, 1.25, 1.5].map((sp) => (
            <button
              key={sp}
              type="button"
              onClick={() => handleSpeedChange(sp)}
              className={`rounded px-1.5 py-0.5 font-mono text-[11px] ${
                speed === sp
                  ? "bg-[#1E1D1A] text-[#FAF7F0]"
                  : "text-[#575249] hover:bg-[#E6DDCB]"
              }`}
            >
              {sp}x
            </button>
          ))}
          {narration && (
            <button
              type="button"
              onClick={() => setShowTranscript((v) => !v)}
              className="ml-1 text-[11px] underline text-[#A44A3F]"
            >
              {showTranscript ? "Hide Transcript" : "Transcript"}
            </button>
          )}
        </div>
      </div>

      {/* Progress bar */}
      {narration && (
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#D8CEBA]">
          <div
            className="h-full bg-[#A44A3F] transition-all duration-200"
            style={{ width: `${Math.round(progress * 100)}%` }}
          />
        </div>
      )}

      {error && <p className="mt-1.5 text-xs text-[#A44A3F]">{error}</p>}

      {/* Read-along transcript */}
      {showTranscript && narration && (
        <div className="mt-2.5 max-h-32 overflow-y-auto rounded border border-[#D8CEBA] bg-[#FAF7F0] p-2.5 text-xs leading-relaxed">
          {narration.transcript.map((seg) => {
            const active =
              progress >= seg.start_ratio && progress <= seg.end_ratio && isPlaying;
            return (
              <span
                key={seg.index}
                className={`mr-1 transition ${
                  active ? "rounded bg-[#9C7A3C]/20 font-medium text-[#1E1D1A]" : "text-[#575249]"
                }`}
              >
                {seg.text}
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}
