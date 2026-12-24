"use client";

import { useEffect } from "react";
import { ChevronLeft, ChevronRight, Pause, Play, Clock } from "lucide-react";
import { t } from "@/lib/i18n";
import { useExplorerStore } from "@/store/useExplorerStore";

const MIN_YEAR = 1757;
const MAX_YEAR = 2026;

export function HistoricalTimeline() {
  const {
    selectedYear,
    setSelectedYear,
    isPlayingTimeline,
    setIsPlayingTimeline,
    researchData,
    language,
    exhibitionMode,
  } = useExplorerStore();

  const text = t(language);
  const events = researchData?.events || [];

  // Automatic playback through time
  useEffect(() => {
    if (!isPlayingTimeline) return;
    const timer = setInterval(() => {
      const current = useExplorerStore.getState().selectedYear;
      if (current >= MAX_YEAR) {
        setIsPlayingTimeline(false);
      } else {
        setSelectedYear(Math.min(MAX_YEAR, current + 12));
      }
    }, 2400);
    return () => clearInterval(timer);
  }, [isPlayingTimeline, setIsPlayingTimeline, setSelectedYear]);

  // Keyboard navigation (Left/Right arrows, Space to play/pause)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        setSelectedYear(selectedYear - 5);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        setSelectedYear(selectedYear + 5);
      } else if (e.key === " ") {
        e.preventDefault();
        setIsPlayingTimeline(!isPlayingTimeline);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedYear, isPlayingTimeline, setSelectedYear, setIsPlayingTimeline]);

  const jumpToAdjacentEvent = (direction: "prev" | "next") => {
    if (events.length === 0) {
      setSelectedYear(direction === "prev" ? selectedYear - 25 : selectedYear + 25);
      return;
    }
    if (direction === "prev") {
      const earlier = [...events].reverse().find((ev) => ev.year < selectedYear);
      setSelectedYear(earlier ? earlier.year : events[0].year);
    } else {
      const later = events.find((ev) => ev.year > selectedYear);
      setSelectedYear(later ? later.year : events[events.length - 1].year);
    }
  };

  return (
    <div className="w-full border-t border-[#D8CEBA] bg-[#F2ECE0] px-4 py-3 sm:px-6">
      <div className="mx-auto flex max-w-7xl flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Year & Period Readout */}
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 rounded bg-[#1E1D1A] px-3 py-1 font-mono text-sm font-semibold text-[#FAF7F0]">
              <Clock className="h-3.5 w-3.5 text-[#D8CEBA]" />
              {selectedYear}
            </span>
            {researchData && (
              <span className="text-xs font-medium text-[#575249] sm:text-sm">
                {researchData.historical_period}
              </span>
            )}
          </div>

          {/* Playback & Event Step Controls */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => jumpToAdjacentEvent("prev")}
              className="inline-flex items-center gap-1 rounded border border-[#D8CEBA] bg-[#FAF7F0] px-2.5 py-1 text-xs font-medium text-[#1E1D1A] hover:bg-[#E6DDCB]"
              title={text.prevEvent}
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{text.prevEvent}</span>
            </button>

            <button
              type="button"
              onClick={() => setIsPlayingTimeline(!isPlayingTimeline)}
              className={`inline-flex items-center gap-1.5 rounded px-3 py-1 text-xs font-medium text-[#FAF7F0] transition ${
                isPlayingTimeline
                  ? "bg-[#A44A3F] hover:bg-[#8C3D33]"
                  : "bg-[#2F4F3E] hover:bg-[#243E30]"
              }`}
            >
              {isPlayingTimeline ? (
                <>
                  <Pause className="h-3.5 w-3.5" />
                  <span>{text.timelinePause}</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" />
                  <span>{text.timelinePlay}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => jumpToAdjacentEvent("next")}
              className="inline-flex items-center gap-1 rounded border border-[#D8CEBA] bg-[#FAF7F0] px-2.5 py-1 text-xs font-medium text-[#1E1D1A] hover:bg-[#E6DDCB]"
              title={text.nextEvent}
            >
              <span className="hidden sm:inline">{text.nextEvent}</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Interactive Slider with Event Markers */}
        <div className="relative flex items-center py-2">
          <input
            type="range"
            min={MIN_YEAR}
            max={MAX_YEAR}
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            aria-label="Historical Timeline Year Slider"
            className={`z-10 w-full cursor-pointer accent-[#A44A3F] ${
              exhibitionMode ? "h-3" : "h-2"
            }`}
          />

          {/* Event Dots */}
          <div className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2">
            {events.map((ev, idx) => {
              const pct = ((ev.year - MIN_YEAR) / (MAX_YEAR - MIN_YEAR)) * 100;
              return (
                <button
                  key={`${ev.year}-${idx}`}
                  type="button"
                  onClick={() => setSelectedYear(ev.year)}
                  style={{ left: `${pct}%` }}
                  title={`${ev.year}: ${ev.summary.slice(0, 80)}`}
                  className="pointer-events-auto absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#FAF7F0] bg-[#9C7A3C] transition hover:scale-150 hover:bg-[#A44A3F]"
                />
              );
            })}
          </div>
        </div>

        <div className="flex justify-between font-mono text-[11px] text-[#575249]">
          <span>1757</span>
          <span>1800</span>
          <span>1857</span>
          <span>1905</span>
          <span>1947</span>
          <span>1971</span>
          <span>{MAX_YEAR}</span>
        </div>
      </div>
    </div>
  );
}
