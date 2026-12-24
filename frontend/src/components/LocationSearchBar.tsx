"use client";

import { useEffect, useRef, useState } from "react";
import { MapPin, Search, Loader2 } from "lucide-react";
import { fetchLocationSuggestions } from "@/lib/api";
import { t } from "@/lib/i18n";
import { useExplorerStore } from "@/store/useExplorerStore";
import type { LocationSuggestion } from "@/types/research";

interface LocationSearchBarProps {
  onSelectLocation: (query: string) => void;
  initialValue?: string;
  large?: boolean;
}

export function LocationSearchBar({
  onSelectLocation,
  initialValue = "",
  large = false,
}: LocationSearchBarProps) {
  const language = useExplorerStore((s) => s.language);
  const [input, setInput] = useState(initialValue);
  const [suggestions, setSuggestions] = useState<LocationSuggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setInput(initialValue);
  }, [initialValue]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    const trimmed = input.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetchLocationSuggestions(trimmed, controller.signal);
        setSuggestions(res);
        setOpen(res.length > 0);
      } catch {
        // Ignore abort errors
      } finally {
        setLoading(false);
      }
    }, 320);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [input]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed) return;
    setOpen(false);
    onSelectLocation(trimmed);
  };

  return (
    <div ref={containerRef} className="relative w-full">
      <form onSubmit={handleSubmit} className="relative flex items-center">
        <Search
          className={`pointer-events-none absolute left-4 text-[#9C7A3C] ${
            large ? "h-5 w-5" : "h-4 w-4"
          }`}
        />
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onFocus={() => suggestions.length > 0 && setOpen(true)}
          placeholder={t(language).searchPlaceholder}
          aria-label="Search historical location in Bengal"
          className={`w-full rounded-md border border-[#D8CEBA] bg-[#FAF7F0] text-[#1E1D1A] placeholder-[#7A7367] shadow-sm transition focus:border-[#9C7A3C] focus:outline-none focus:ring-2 focus:ring-[#9C7A3C]/25 ${
            large ? "py-4 pl-12 pr-28 text-base" : "py-2.5 pl-10 pr-24 text-sm"
          }`}
        />
        <div className="absolute right-2 flex items-center gap-2">
          {loading && <Loader2 className="h-4 w-4 animate-spin text-[#9C7A3C]" />}
          <button
            type="submit"
            className={`rounded bg-[#A44A3F] font-medium text-[#FAF7F0] transition hover:bg-[#8C3D33] ${
              large ? "px-4 py-2 text-sm" : "px-3 py-1.5 text-xs"
            }`}
          >
            {language === "bn" ? "খুঁজুন" : "Explore"}
          </button>
        </div>
      </form>

      {open && suggestions.length > 0 && (
        <ul className="absolute z-50 mt-1.5 max-h-72 w-full overflow-auto rounded-md border border-[#D8CEBA] bg-[#FAF7F0] shadow-lg">
          {suggestions.map((item, idx) => (
            <li key={`${item.name}-${idx}`}>
              <button
                type="button"
                onClick={() => {
                  setInput(item.name);
                  setOpen(false);
                  onSelectLocation(item.name);
                }}
                className="flex w-full items-start gap-2.5 border-b border-[#E6DDCB] px-4 py-2.5 text-left transition last:border-b-0 hover:bg-[#F2ECE0]"
              >
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#A44A3F]" />
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium text-[#1E1D1A]">
                    {item.name}
                  </div>
                  <div className="truncate text-xs text-[#575249]">
                    {item.display_name}
                  </div>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
