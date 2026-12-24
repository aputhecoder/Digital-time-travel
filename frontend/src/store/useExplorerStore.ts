import { create } from "zustand";
import type { Landmark, ResearchResponse } from "@/types/research";

export type Language = "en" | "bn";
export type ExplorerTab = "overview" | "photos" | "guide" | "reconstruction" | "sources";

interface ResearchProgress {
  stage: string;
  message: string;
}

interface ExplorerState {
  language: Language;
  currentQuery: string;
  selectedYear: number;
  isPlayingTimeline: boolean;
  exhibitionMode: boolean;
  activeTab: ExplorerTab;
  selectedLandmark: Landmark | null;
  researchData: ResearchResponse | null;
  researchProgress: ResearchProgress | null;
  researchError: string | null;
  isLoading: boolean;

  setLanguage: (lang: Language) => void;
  setQuery: (q: string) => void;
  setSelectedYear: (year: number) => void;
  setIsPlayingTimeline: (playing: boolean) => void;
  setExhibitionMode: (enabled: boolean) => void;
  setActiveTab: (tab: ExplorerTab) => void;
  setSelectedLandmark: (lm: Landmark | null) => void;
  setResearchData: (data: ResearchResponse | null) => void;
  setResearchProgress: (progress: ResearchProgress | null) => void;
  setResearchError: (err: string | null) => void;
  setIsLoading: (loading: boolean) => void;
  resetJourney: () => void;
}

export const useExplorerStore = create<ExplorerState>((set) => ({
  language: "en",
  currentQuery: "",
  selectedYear: 1857,
  isPlayingTimeline: false,
  exhibitionMode: false,
  activeTab: "overview",
  selectedLandmark: null,
  researchData: null,
  researchProgress: null,
  researchError: null,
  isLoading: false,

  setLanguage: (language) => set({ language }),
  setQuery: (currentQuery) => set({ currentQuery, selectedLandmark: null }),
  setSelectedYear: (selectedYear) =>
    set({ selectedYear: Math.max(1757, Math.min(2026, selectedYear)) }),
  setIsPlayingTimeline: (isPlayingTimeline) => set({ isPlayingTimeline }),
  setExhibitionMode: (exhibitionMode) => set({ exhibitionMode }),
  setActiveTab: (activeTab) => set({ activeTab }),
  setSelectedLandmark: (selectedLandmark) => set({ selectedLandmark }),
  setResearchData: (researchData) => set({ researchData }),
  setResearchProgress: (researchProgress) => set({ researchProgress }),
  setResearchError: (researchError) => set({ researchError }),
  setIsLoading: (isLoading) => set({ isLoading }),
  resetJourney: () =>
    set({
      currentQuery: "",
      selectedYear: 1857,
      isPlayingTimeline: false,
      activeTab: "overview",
      selectedLandmark: null,
      researchData: null,
      researchProgress: null,
      researchError: null,
      isLoading: false,
    }),
}));
