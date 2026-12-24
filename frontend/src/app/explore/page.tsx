"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Archive,
  Globe,
  Loader2,
  Maximize,
  MonitorPlay,
  RefreshCw,
  RotateCcw,
} from "lucide-react";
import { LocationSearchBar } from "@/components/LocationSearchBar";
import { AudioNarrationBar } from "@/components/explorer/AudioNarrationBar";
import { BengalMap } from "@/components/explorer/BengalMap";
import { HistoricalGuidePanel } from "@/components/explorer/HistoricalGuidePanel";
import { HistoricalInfoPanel } from "@/components/explorer/HistoricalInfoPanel";
import { HistoricalTimeline } from "@/components/explorer/HistoricalTimeline";
import { PhotoComparisonGallery } from "@/components/explorer/PhotoComparisonGallery";
import { SourcesPanel } from "@/components/explorer/SourcesPanel";
import { VirtualReconstruction3D } from "@/components/explorer/VirtualReconstruction3D";
import { fetchCachedJourneys, streamResearch } from "@/lib/api";
import { t } from "@/lib/i18n";
import { useExplorerStore, type ExplorerTab } from "@/store/useExplorerStore";

interface CachedJourney {
  cache_key: string;
  location_name: string;
  bengali_name: string;
  requested_year: number;
  period_start: number;
  period_end: number;
  language: "en" | "bn";
}

function getEraBucketKey(year: number): string {
  if (year <= 1793) return "early_company_rule";
  if (year <= 1857) return "company_consolidation";
  if (year <= 1905) return "crown_renaissance";
  if (year <= 1947) return "nationalist_era";
  if (year <= 1971) return "divided_bengal";
  return "contemporary_era";
}

function ExplorerWorkspace() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const abortRef = useRef<AbortController | null>(null);
  const lastEraRef = useRef<string>("");

  const {
    language,
    setLanguage,
    currentQuery,
    setQuery,
    selectedYear,
    setSelectedYear,
    exhibitionMode,
    setExhibitionMode,
    activeTab,
    setActiveTab,
    researchData,
    setResearchData,
    researchProgress,
    setResearchProgress,
    researchError,
    setResearchError,
    isLoading,
    setIsLoading,
    resetJourney,
  } = useExplorerStore();

  const text = t(language);
  const [cachedOpen, setCachedOpen] = useState(false);
  const [cachedList, setCachedList] = useState<CachedJourney[]>([]);

  // Initialize from URL query params on mount
  useEffect(() => {
    const qParam = searchParams.get("q");
    const yearParam = searchParams.get("year");
    const langParam = searchParams.get("lang");
    if (langParam === "bn" || langParam === "en") {
      setLanguage(langParam);
    }
    if (yearParam) {
      const parsed = parseInt(yearParam, 10);
      if (!Number.isNaN(parsed)) setSelectedYear(parsed);
    }
    if (qParam) {
      setQuery(qParam);
    } else if (!currentQuery) {
      setQuery("Bardhaman");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const executeResearch = useCallback(
    async (query: string, year: number, lang: "en" | "bn", refresh = false) => {
      if (!query.trim()) return;
      if (abortRef.current) {
        abortRef.current.abort();
      }
      const controller = new AbortController();
      abortRef.current = controller;

      setIsLoading(true);
      setResearchError(null);
      setResearchProgress({
        stage: "locating",
        message:
          lang === "bn"
            ? `${query}-এর তথ্য অনুসন্ধান শুরু হচ্ছে...`
            : `Initiating historical research for ${query}...`,
      });

      try {
        const result = await streamResearch(
          { query, year, language: lang, refresh },
          (stage, message) => setResearchProgress({ stage, message }),
          controller.signal
        );
        setResearchData(result);
        setResearchProgress(null);
        // Hide 3D tab if current location has no 3D-eligible landmarks
        const has3D = result.landmarks.some((lm) => lm.supports_3d);
        if (!has3D && useExplorerStore.getState().activeTab === "reconstruction") {
          setActiveTab("overview");
        }
      } catch (err: unknown) {
        if ((err as Error)?.name === "AbortError") return;
        setResearchError(
          err instanceof Error
            ? err.message
            : "Unable to retrieve historical research."
        );
        setResearchProgress(null);
      } finally {
        setIsLoading(false);
      }
    },
    [setActiveTab, setIsLoading, setResearchData, setResearchError, setResearchProgress]
  );

  // Debounced research trigger when query, era bucket, or language changes
  useEffect(() => {
    if (!currentQuery.trim()) return;
    const eraKey = getEraBucketKey(selectedYear);
    const delay = lastEraRef.current === `${currentQuery}:${eraKey}:${language}` ? 0 : 420;

    const timer = setTimeout(() => {
      lastEraRef.current = `${currentQuery}:${eraKey}:${language}`;
      executeResearch(currentQuery, selectedYear, language, false);
    }, delay);

    return () => clearTimeout(timer);
  }, [currentQuery, selectedYear, language, executeResearch]);

  // Exhibition Mode inactivity auto-reset
  useEffect(() => {
    if (!exhibitionMode) return;
    const timeoutSec = Number(
      process.env.NEXT_PUBLIC_EXHIBITION_IDLE_TIMEOUT_SECONDS || 180
    );
    let timer = setTimeout(() => {
      resetJourney();
      setExhibitionMode(false);
      router.push("/");
    }, timeoutSec * 1000);

    const resetIdle = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        resetJourney();
        setExhibitionMode(false);
        router.push("/");
      }, timeoutSec * 1000);
    };

    window.addEventListener("pointerdown", resetIdle);
    window.addEventListener("keydown", resetIdle);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pointerdown", resetIdle);
      window.removeEventListener("keydown", resetIdle);
    };
  }, [exhibitionMode, resetJourney, router, setExhibitionMode]);

  const toggleFullscreen = async () => {
    if (typeof document === "undefined") return;
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      await document.exitFullscreen?.().catch(() => {});
    }
  };

  const openCachedDrawer = async () => {
    setCachedOpen((v) => !v);
    if (!cachedOpen) {
      const list = await fetchCachedJourneys().catch(() => []);
      setCachedList(list);
    }
  };

  const has3D = Boolean(researchData?.landmarks.some((lm) => lm.supports_3d));
  const tabs: { id: ExplorerTab; label: string }[] = [
    { id: "overview", label: text.tabs.overview },
    { id: "photos", label: text.tabs.photos },
    { id: "guide", label: text.tabs.guide },
    ...(has3D ? [{ id: "reconstruction" as ExplorerTab, label: text.tabs.reconstruction }] : []),
    { id: "sources", label: text.tabs.sources },
  ];

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#FAF7F0] text-[#1E1D1A]">
      {/* Top Explorer Header */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D8CEBA] bg-[#F2ECE0] px-4 py-2.5 sm:px-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              resetJourney();
              router.push("/");
            }}
            className="font-serif text-base font-semibold text-[#1E1D1A] hover:text-[#A44A3F] sm:text-lg"
          >
            {text.brandTitle}
          </button>
        </div>

        <div className="order-3 w-full sm:order-2 sm:max-w-md sm:flex-1">
          <LocationSearchBar
            initialValue={currentQuery}
            onSelectLocation={(q) => {
              setQuery(q);
              router.replace(
                `/explore?q=${encodeURIComponent(q)}&year=${selectedYear}&lang=${language}`
              );
            }}
          />
        </div>

        <div className="order-2 flex flex-wrap items-center gap-2 sm:order-3">
          {/* Language Switcher */}
          <div className="flex items-center rounded border border-[#D8CEBA] bg-[#FAF7F0] p-0.5 text-xs">
            <Globe className="ml-1.5 mr-1 h-3.5 w-3.5 text-[#9C7A3C]" />
            <button
              type="button"
              onClick={() => setLanguage("en")}
              className={`rounded px-2 py-1 ${
                language === "en" ? "bg-[#1E1D1A] text-[#FAF7F0]" : "text-[#575249]"
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLanguage("bn")}
              className={`rounded px-2 py-1 ${
                language === "bn" ? "bg-[#1E1D1A] text-[#FAF7F0]" : "text-[#575249]"
              }`}
            >
              বাং
            </button>
          </div>

          {/* Cached Journeys (Offline / Exhibition Resilience) */}
          <button
            type="button"
            onClick={openCachedDrawer}
            title="Cached Journeys"
            className="inline-flex items-center gap-1 rounded border border-[#D8CEBA] bg-[#FAF7F0] px-2.5 py-1.5 text-xs text-[#1E1D1A] hover:bg-[#E6DDCB]"
          >
            <Archive className="h-3.5 w-3.5 text-[#9C7A3C]" />
            <span className="hidden md:inline">Archive Cache</span>
          </button>

          {/* Refresh */}
          <button
            type="button"
            onClick={() =>
              currentQuery && executeResearch(currentQuery, selectedYear, language, true)
            }
            title={text.refreshResearch}
            className="rounded border border-[#D8CEBA] bg-[#FAF7F0] p-1.5 text-[#1E1D1A] hover:bg-[#E6DDCB]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`} />
          </button>

          {/* Exhibition Mode */}
          <button
            type="button"
            onClick={() => {
              const next = !exhibitionMode;
              setExhibitionMode(next);
              if (next) toggleFullscreen();
            }}
            className={`inline-flex items-center gap-1 rounded border px-2.5 py-1.5 text-xs font-medium ${
              exhibitionMode
                ? "border-[#A44A3F] bg-[#A44A3F] text-[#FAF7F0]"
                : "border-[#9C7A3C] bg-[#FAF7F0] text-[#1E1D1A]"
            }`}
          >
            <MonitorPlay className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">
              {exhibitionMode ? text.exitExhibition : text.exhibitionMode}
            </span>
          </button>

          {exhibitionMode && (
            <>
              <button
                type="button"
                onClick={toggleFullscreen}
                className="rounded border border-[#D8CEBA] bg-[#FAF7F0] p-1.5 text-[#1E1D1A]"
                title="Toggle Fullscreen"
              >
                <Maximize className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  resetJourney();
                  setQuery("Bardhaman");
                  setSelectedYear(1857);
                }}
                className="inline-flex items-center gap-1 rounded bg-[#2F4F3E] px-2.5 py-1.5 text-xs text-[#FAF7F0]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {text.resetJourney}
              </button>
            </>
          )}
        </div>
      </header>

      {/* Cached Journeys Dropdown */}
      {cachedOpen && (
        <div className="border-b border-[#D8CEBA] bg-[#FAF7F0] px-6 py-3 text-xs">
          <div className="mb-1.5 font-semibold text-[#1E1D1A]">
            Previously Researched Journeys (Offline-Resilient Cache):
          </div>
          {cachedList.length === 0 ? (
            <p className="text-[#575249]">No cached journeys yet.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {cachedList.map((item) => (
                <button
                  key={item.cache_key}
                  type="button"
                  onClick={() => {
                    setLanguage(item.language);
                    setSelectedYear(item.requested_year);
                    setQuery(item.location_name);
                    setCachedOpen(false);
                  }}
                  className="rounded border border-[#D8CEBA] bg-[#F2ECE0] px-2.5 py-1 hover:border-[#9C7A3C]"
                >
                  {item.location_name} ({item.period_start}–{item.period_end}, {item.language.toUpperCase()})
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Main Split Workspace: Interactive Map + Historical Information Panel */}
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 p-3 lg:grid-cols-12 lg:p-4">
        {/* Interactive Map */}
        <div className="h-64 lg:col-span-5 lg:h-full">
          <BengalMap />
        </div>

        {/* Historical Information & Interactive Tools Panel */}
        <div className="flex min-h-0 flex-col overflow-hidden rounded-md border border-[#D8CEBA] bg-[#FAF7F0] lg:col-span-7">
          {/* Sub-navigation Tabs */}
          <div className="flex items-center justify-between border-b border-[#D8CEBA] bg-[#F2ECE0] px-3 pt-2">
            <div className="flex gap-1 overflow-x-auto">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`whitespace-nowrap border-b-2 px-3 py-2 text-xs font-medium transition sm:text-sm ${
                    activeTab === tab.id
                      ? "border-[#A44A3F] text-[#A44A3F]"
                      : "border-transparent text-[#575249] hover:text-[#1E1D1A]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Audio Guide Bar */}
          {researchData && (
            <div className="border-b border-[#E6DDCB] p-3">
              <AudioNarrationBar />
            </div>
          )}

          {/* Panel Content */}
          <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
            {/* Real SSE Research Progress */}
            {isLoading && researchProgress && (
              <div className="mb-4 flex items-center gap-3 rounded-md border border-[#9C7A3C] bg-[#F2ECE0] p-3 text-sm text-[#1E1D1A]">
                <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#A44A3F]" />
                <div>
                  <div className="font-medium">{researchProgress.message}</div>
                  <div className="text-xs text-[#575249]">
                    Stage: {researchProgress.stage.replace("_", " ")}
                  </div>
                </div>
              </div>
            )}

            {researchError && (
              <div className="mb-4 rounded-md border border-[#A44A3F] bg-[#A44A3F]/10 p-3 text-sm text-[#A44A3F]">
                {researchError}
              </div>
            )}

            {!researchData && !isLoading && !researchError && (
              <div className="py-12 text-center text-sm text-[#575249]">
                {text.noLocationSelected}
              </div>
            )}

            {researchData && activeTab === "overview" && <HistoricalInfoPanel />}
            {researchData && activeTab === "photos" && <PhotoComparisonGallery />}
            {researchData && activeTab === "guide" && <HistoricalGuidePanel />}
            {researchData && activeTab === "reconstruction" && <VirtualReconstruction3D />}
            {researchData && activeTab === "sources" && <SourcesPanel />}
          </div>
        </div>
      </div>

      {/* Persistent Bottom Historical Timeline (1757 to Present) */}
      <HistoricalTimeline />
    </div>
  );
}

export default function ExplorePage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-screen items-center justify-center bg-[#FAF7F0] text-sm text-[#575249]">
          Loading Digital Time Machine...
        </div>
      }
    >
      <ExplorerWorkspace />
    </Suspense>
  );
}
